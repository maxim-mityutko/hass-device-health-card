import { test, expect, browserExpression, config } from './support.ts';
import type { Page } from '@playwright/test';
import { resolve } from 'node:path';

async function editor(page: Page, cfg: unknown, registry = true) {
    await page.evaluate(
        browserExpression(`({ cfg, registry }) => {
        const ed = document.createElement('device-health-card-editor');
        window.ed = ed;
        window.changes = [];
        ed.addEventListener('config-changed', e => changes.push(e.detail.config));
        ed.setConfig(cfg);
        if (registry) {
            ed.hass = {
                devices: { d: { name: 'Device' } },
                entities: { 'sensor.reading': { device_id: 'd', name: 'Reading' } },
                states: { 'sensor.reading': { state: '42', attributes: {} } }
            };
        }
        document.body.append(ed);
    }`),
        { cfg, registry },
    );
    return page.locator('device-health-card-editor');
}

test('repeated configuration and unchanged edits preserve the editor draft', async ({ page }) => {
    const cfg = { ...config(), title: 'Original' };
    const ed = await editor(page, cfg);
    await ed.getByText('General', { exact: true }).click();
    const title = ed.getByLabel('Title', { exact: true });
    await title.focus();
    await page.evaluate(
        browserExpression(`cfg => {
        const input = ed.shadowRoot.querySelector('input');
        window.originalInput = input;
        input.value = 'Draft not committed';
        ed.setConfig(cfg);
    }`),
        cfg,
    );
    await expect(title).toHaveValue('Draft not committed');
    expect(await page.evaluate('ed.shadowRoot.querySelector("input") === originalInput')).toBe(
        true,
    );
    await page.evaluate(
        browserExpression(`() => {
        originalInput.value = 'Original';
        originalInput.dispatchEvent(new Event('change', { bubbles: true }));
    }`),
    );
    expect(await page.evaluate('changes.length')).toBe(0);
});

test('legacy status sort is converted and direction can be set without an existing sort', async ({
    page,
}) => {
    const ed = await editor(page, { ...config(), sort: { by: 'status', direction: 'asc' } });
    await ed.getByText('General', { exact: true }).click();
    await expect(ed.getByLabel('Default sort column')).toHaveValue('device');
    await page.evaluate(browserExpression('cfg => ed.setConfig(cfg)'), config());
    await ed.getByLabel('Sort direction').selectOption('desc');
    expect(await page.evaluate('changes.at(-1).sort')).toEqual({ by: 'device', direction: 'desc' });
});

test('empty selector can be repaired and sample search handles unavailable registry', async ({
    page,
}) => {
    const ed = await editor(
        page,
        { devices: { include: ['*'] }, columns: [{ name: 'Reading', match: [{}] }] },
        false,
    );
    await expect(ed.getByRole('alert')).toBeVisible();
    await ed.getByText('Devices', { exact: true }).click();
    await expect(
        ed.getByText('Device matching preview unavailable.', { exact: true }),
    ).toBeVisible();
    await ed.getByText('Columns', { exact: true }).click();
    const col = ed.locator('.column').first();
    await col.locator('summary').click();
    const sample = col.getByLabel('Add rule from an existing entity');
    await sample.fill('reading');
    await expect(
        col.getByText('No matching entities on the selected devices.', { exact: true }),
    ).toBeVisible();
    await sample.press('Escape');
    await col.getByLabel('Pattern').fill('sensor.reading');
    await col.getByLabel('Pattern').press('Tab');
    await expect(ed.getByRole('alert')).toBeHidden();
    expect(await page.evaluate('changes.at(-1).columns[0].match')).toEqual([
        { entity: 'sensor.reading' },
    ]);
});

test('number options can be disabled independently', async ({ page }) => {
    const ed = await editor(
        page,
        config({
            type: 'number',
            thresholds: { warning: 60, critical: 80 },
            bar: { min: 0, max: 100 },
        }),
    );
    await ed.getByText('Columns', { exact: true }).click();
    const col = ed.locator('.column').first();
    await col.locator('summary').click();
    await col.getByLabel('Color by warning / critical thresholds').uncheck();
    expect(await page.evaluate('changes.at(-1).columns[0]')).not.toHaveProperty('thresholds');
    expect(await page.evaluate('changes.at(-1).columns[0].bar')).toEqual({ min: 0, max: 100 });
    await col.getByLabel('Show progress bar').uncheck();
    expect(await page.evaluate('changes.at(-1).columns[0]')).not.toHaveProperty('bar');
    expect(await page.evaluate('changes.at(-1).columns[0].type')).toBe('number');
    await expect(col.getByLabel('Warning ≥')).toHaveCount(0);
    await expect(col.getByLabel('Bar maximum')).toHaveCount(0);
});

test('adding a column skips an already assigned generated ID', async ({ page }) => {
    const ed = await editor(page, config({ id: 'column_1' }));
    await ed.getByText('Columns', { exact: true }).click();
    await ed.getByRole('button', { name: '+ Add column', exact: true }).click();
    const col = ed.locator('.column').last();
    await col.getByLabel('Pattern').fill('sensor.reading');
    await col.getByLabel('Pattern').press('Tab');
    expect(await page.evaluate('changes.at(-1).columns.map(c => c.id)')).toEqual([
        'column_1',
        'column_2',
    ]);
    await expect(ed.getByRole('alert')).toBeHidden();
});

test('card accepts Home Assistant state before configuration', async ({ page }) => {
    const result = await page.evaluate(
        browserExpression(`cfg => {
        const card = document.createElement('device-health-card');
        document.body.append(card);
        card.hass = {
            devices: { unnamed: {} },
            entities: { 'sensor.reading': { device_id: 'unnamed' } },
            states: { 'sensor.reading': { state: '42', attributes: {} } }
        };
        const size = card.getCardSize();
        // A search event may arrive before the first configuration update.
        const search = card.shadowRoot.querySelector('input[type=search]');
        search.dispatchEvent(new Event('input'));
        card.setConfig(cfg);
        return { size, name: card.shadowRoot.querySelector('tbody a').textContent };
    }`),
        config(),
    );
    expect(result).toEqual({ size: 3, name: 'unnamed' });
    await expect(page.locator('device-health-card tbody .value')).toHaveText('42');
});

test('editor reports metadata failure and recovers when the registry reconnects', async ({
    page,
}) => {
    const ed = await editor(page, config(), false);
    await page.evaluate(
        browserExpression(`() => {
        window.h = {
            devices: { d: { name: 'Device', config_entries: ['entry'] } },
            entities: { 'sensor.reading': { device_id: 'd', name: 'Reading' } },
            states: { 'sensor.reading': { state: '42', attributes: {} } },
            callWS: async () => { throw new Error('Permission denied'); }
        };
        ed.hass = h;
    }`),
    );
    await expect(
        ed.getByText('Integration metadata unavailable; integration filtering may not work.', {
            exact: true,
        }),
    ).toHaveCount(1);
    await page.evaluate(
        browserExpression(`() => {
        ed.hass = { ...h, devices: { ...h.devices }, callWS: async () => [{ entry_id: 'entry', domain: 'custom_domain' }], localize: key => key === 'component.custom_domain.title' ? 'Localized Integration' : key };
    }`),
    );
    await expect(ed.getByText('1 matching device: Device', { exact: true })).toHaveCount(1);
    await ed.getByText('Devices', { exact: true }).click();
    await ed.getByText('Include devices', { exact: true }).click();
    const pick = ed.getByLabel('Select an existing device').first();
    await pick.fill('Localized Integration');
    await expect(
        ed
            .locator('.picker-results')
            .first()
            .getByRole('button', { name: /Device.*Localized Integration/ }),
    ).toHaveCount(1);
});

test('all unavailable multiple readings remain unknown and sort after valid readings', async ({
    page,
}) => {
    await page.evaluate(
        browserExpression(`() => {
        const card = document.createElement('device-health-card');
        card.setConfig({ devices: { include: ['*'] }, columns: [{ id: 'reading', name: 'Reading', type: 'number', match_mode: 'multiple', entity: 'sensor.*' }], sort: { by: 'reading', direction: 'asc' } });
        card.hass = {
            devices: { a: { name: 'A unavailable' }, b: { name: 'B valid' } },
            entities: { 'sensor.a1': {device_id:'a'}, 'sensor.a2': {device_id:'a'}, 'sensor.b': {device_id:'b'} },
            states: { 'sensor.a1': {state:'unknown',attributes:{}}, 'sensor.a2': {state:'unavailable',attributes:{}}, 'sensor.b': {state:'42',attributes:{}} }
        };
        document.body.append(card);
    }`),
    );
    const rows = page.locator('device-health-card tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(rows.first().locator('a.device')).toHaveText('B valid');
    await expect(rows.last().locator('a.device')).toHaveText('A unavailable');
    await expect(rows.last().locator('.value')).toHaveText(['Unknown', 'Unavailable']);
    await expect(page.getByRole('button', { name: 'Issues (1)', exact: true })).toHaveCount(1);
});

test('editor uses registry fallbacks when names and states are incomplete', async ({ page }) => {
    const ed = await editor(
        page,
        {
            devices: { include: [{ area: 'a' }] },
            columns: [{ name: 'Reading', match_mode: 'multiple', entity: 'sensor.*' }],
        },
        false,
    );
    await page.evaluate(
        browserExpression(`() => {
        ed.hass = {
            devices: { d: { name: 'Device', area_id: 'a' } },
            entities: { 'sensor.reading': { device_id: 'd', name: 'Registry reading' } },
            areas: { a: {}, b: { name: 'Same' }, c: { name: 'Same' } }
        };
    }`),
    );
    await ed.getByText('Devices', { exact: true }).click();
    await ed.getByText('Include devices', { exact: true }).click();
    await expect(ed.getByLabel('Area', { exact: true })).toHaveValue('a');
    await expect(ed.getByLabel('Area', { exact: true }).locator('option[value="a"]')).toHaveText(
        'a',
    );
    await ed.getByText('Columns', { exact: true }).click();
    const col = ed.locator('.column').first();
    await col.locator('summary').click();
    await expect(col.getByLabel('Multiple entity layout')).toHaveValue('horizontal');
    await col.getByLabel('Add rule from an existing entity').fill('Registry reading');
    await expect(
        col.getByRole('button', { name: /Registry reading \(match by name\)/ }),
    ).toHaveCount(1);
    const name = col.getByLabel('Column name');
    await name.fill('');
    await name.press('Tab');
    await expect(col.locator('summary')).toHaveText('Column 1 · Unnamed');
    await expect(ed.getByRole('alert')).toBeVisible();
});

test('loading the distribution twice does not register duplicate custom cards', async ({
    page,
}) => {
    const before = await page.evaluate(
        browserExpression(`() => {
        window.originalCardClass = customElements.get('device-health-card');
        return window.customCards.filter(c => c.type === 'device-health-card').length;
    }`),
    );
    await page.addScriptTag({
        path: resolve(process.env.DHC_TEST_BUNDLE ?? 'dist/device-health-card.js'),
    });
    const after = await page.evaluate(
        browserExpression(`() => ({
        count: window.customCards.filter(c => c.type === 'device-health-card').length,
        sameClass: customElements.get('device-health-card') === originalCardClass
    })`),
    );
    expect(before).toBe(1);
    expect(after).toEqual({ count: 1, sameClass: true });
});
