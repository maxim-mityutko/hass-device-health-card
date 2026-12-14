import assert from 'node:assert/strict';
import { test, browserExpression } from './support.ts';
test('test_card_picker_and_layout_contract', async ({ page }) => {
    let info = await page.evaluate(
        browserExpression(
            "()=>{const C=customElements.get('device-health-card');const cfg=C.getStubConfig(), second=C.getStubConfig();cfg.columns[0].name='Changed';const c=document.createElement('device-health-card');c.setConfig(second);document.body.append(c);const before=c.getCardSize();const h={devices:{},entities:{},states:{}};for(let i=0;i<8;i++){h.devices[i]={name:'Device '+i,manufacturer:'Shelly'};}c.hass=h;return {before,after:c.getCardSize(),grid:c.getGridOptions(),name:second.columns[0].name,entries:window.customCards.filter(x=>x.type==='device-health-card').length,rows:c.shadowRoot.querySelectorAll('tbody tr').length};}",
        ),
    );
    assert.deepEqual(info, {
        before: 3,
        after: 11,
        grid: { columns: 12, min_columns: 6, rows: 'auto' },
        name: 'Temperature',
        entries: 1,
        rows: 8,
    });
});

test('test_editor_configuration_actions', async ({ page }) => {
    await page.evaluate(
        browserExpression(`()=>{
      window.cfg={devices:{include:[{id:'d'},{name:'*'}],exclude:[{name:'Unused'}]},columns:[{id:'temp',name:'Temp',type:'number',match:[{entity:'sensor.r'},{entity:'sensor.*'}],bar:{min:0,max:100},decimals:1},{id:'fault',name:'Fault',type:'fault',entity:'binary_sensor.f'}]};
      window.h={devices:{d:{name:'Device'}},entities:{'sensor.r':{device_id:'d'},'binary_sensor.f':{device_id:'d'}},states:{'sensor.r':{state:'42',attributes:{}},'binary_sensor.f':{state:'off',attributes:{}}}};
      window.ed=customElements.get('device-health-card').getConfigElement();ed.setConfig(cfg);ed.hass=h;document.body.append(ed);window.changes=[];ed.addEventListener('config-changed',e=>changes.push(e.detail.config));
    }`),
    );
    let ed = page.locator('device-health-card-editor');
    await ed.getByText('General', { exact: true }).click();
    await ed.getByLabel('Default sort column').selectOption('fault');
    await ed.getByLabel('Sort direction').selectOption('desc');
    assert.deepEqual(await page.evaluate('changes.at(-1).sort'), {
        by: 'fault',
        direction: 'desc',
    });
    await ed.getByText('Devices', { exact: true }).click();
    await ed.getByText('Include devices', { exact: true }).click();
    await ed.getByRole('button', { name: 'Remove device', exact: true }).click();
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.include'), [{ name: '*' }]);
    await ed.getByText('Exclude devices', { exact: true }).click();
    let panel = ed.locator('details:has(> summary:text-is("Exclude devices"))');
    await panel.getByRole('button', { name: 'Remove rule', exact: true }).click();
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.exclude'), []);
    await ed.getByText('Columns', { exact: true }).click();
    let col = ed.locator('.column').first();
    await col.locator('summary').click();
    await col.getByLabel('Required sensor (flag if missing)').check();
    assert.ok(
        (await page.evaluate('changes.at(-1).columns[0].required')) === true,
        "page.evaluate('changes.at(-1).columns[0].required') is True",
    );
    let decimal = col.getByLabel('Decimal places (blank = HA default)');
    await decimal.fill('3');
    await decimal.press('Tab');
    assert.deepEqual(await page.evaluate('changes.at(-1).columns[0].decimals'), 3);
    await decimal.fill('');
    await decimal.press('Tab');
    assert.ok(
        await page.evaluate('!("decimals" in changes.at(-1).columns[0])'),
        'page.evaluate(\'!("decimals" in changes.at(-1).columns[0])\')',
    );
    let bar = col.getByLabel('Bar maximum');
    await bar.fill('120');
    await bar.press('Tab');
    assert.deepEqual(await page.evaluate('changes.at(-1).columns[0].bar.max'), 120);
    await col.locator('.rule').first().getByRole('button', { name: '↓', exact: true }).click();
    assert.deepEqual(await page.evaluate('changes.at(-1).columns[0].match[0].entity'), 'sensor.*');
    await col.locator('.rule').first().getByRole('button', { name: 'Remove rule' }).click();
    assert.deepEqual(await page.evaluate('changes.at(-1).columns[0].match'), [
        { entity: 'sensor.r' },
    ]);
    await col.getByLabel('Display type').selectOption('fault');
    assert.ok(
        await page.evaluate('!("bar" in changes.at(-1).columns[0])'),
        'page.evaluate(\'!("bar" in changes.at(-1).columns[0])\')',
    );
    await col.getByLabel('Fault when state is').selectOption('off');
    assert.deepEqual(await page.evaluate('changes.at(-1).columns[0].alert_state'), 'off');
    await col.getByLabel('Display type').selectOption('value');
    assert.ok(
        await page.evaluate('!("alert_state" in changes.at(-1).columns[0])'),
        'page.evaluate(\'!("alert_state" in changes.at(-1).columns[0])\')',
    );
    let second = ed.locator('.column').last();
    await second.locator('summary').click();
    await second.getByRole('button', { name: '↑ Move up' }).click();
    assert.deepEqual(await page.evaluate('changes.at(-1).columns.map(c=>c.id)'), ['fault', 'temp']);
    await ed
        .locator('.column')
        .first()
        .getByRole('button', { name: 'Remove', exact: true })
        .click();
    assert.deepEqual(await page.evaluate('changes.at(-1).sort.by'), 'device');
});
