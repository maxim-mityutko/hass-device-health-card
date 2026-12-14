import assert from 'node:assert/strict';
import { isDeepStrictEqual as equal } from 'node:util';
import { test, mount, browserExpression } from './support.ts';
const BASE = {
    devices: { include: ['*'] },
    columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
};
for (const params of [
    { case: 'null-config', bad: null, message: 'Expected card configuration' },
    { case: 'array-config', bad: [], message: 'Expected card configuration' },
    {
        case: 'missing-devices',
        bad: {
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.include',
    },
    {
        case: 'empty-include',
        bad: {
            devices: { include: [] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.include',
    },
    {
        case: 'invalid-include',
        bad: {
            devices: { include: '*' },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.include',
    },
    {
        case: 'invalid-exclude',
        bad: {
            devices: { include: ['*'], exclude: '*' },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.exclude',
    },
    {
        case: 'empty-columns',
        bad: { devices: { include: ['*'] }, columns: [] },
        message: 'columns must',
    },
    {
        case: 'invalid-columns',
        bad: { devices: { include: ['*'] }, columns: {} },
        message: 'columns must',
    },
    {
        case: 'null-column',
        bad: { devices: { include: ['*'] }, columns: [null] },
        message: '.name',
    },
    {
        case: 'blank-name',
        bad: {
            devices: { include: ['*'] },
            columns: [{ name: ' ', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: '.name',
    },
    {
        case: 'numeric-name',
        bad: {
            devices: { include: ['*'] },
            columns: [{ name: 1, id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: '.name',
    },
    {
        case: 'empty-id',
        bad: {
            devices: { include: ['*'] },
            columns: [{ name: 'Reading', id: '', entity: 'sensor.reading', type: 'number' }],
        },
        message: '.id',
    },
    {
        case: 'numeric-id',
        bad: {
            devices: { include: ['*'] },
            columns: [{ name: 'Reading', id: 5, entity: 'sensor.reading', type: 'number' }],
        },
        message: '.id',
    },
    {
        case: 'reserved-device',
        bad: {
            devices: { include: ['*'] },
            columns: [{ name: 'Reading', id: 'device', entity: 'sensor.reading', type: 'number' }],
        },
        message: '.id',
    },
    {
        case: 'reserved-status',
        bad: {
            devices: { include: ['*'] },
            columns: [{ name: 'Reading', id: 'status', entity: 'sensor.reading', type: 'number' }],
        },
        message: '.id',
    },
    {
        case: 'duplicate-id',
        bad: {
            devices: { include: ['*'] },
            columns: [
                { name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' },
                { name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' },
            ],
        },
        message: '.id',
    },
    {
        case: 'type',
        bad: {
            devices: { include: ['*'] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'bad' }],
        },
        message: '.type',
    },
    {
        case: 'match-mode',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    match_mode: 'bad',
                },
            ],
        },
        message: '.match_mode',
    },
    {
        case: 'layout',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    multi_layout: 'bad',
                },
            ],
        },
        message: '.multi_layout',
    },
    {
        case: 'both-selectors',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    match: ['sensor.*'],
                },
            ],
        },
        message: 'use match or inline',
    },
    {
        case: 'empty-inline',
        bad: { devices: { include: ['*'] }, columns: [{ name: 'x' }] },
        message: '.match[0]',
    },
    {
        case: 'empty-match',
        bad: { devices: { include: ['*'] }, columns: [{ name: 'x', match: [] }] },
        message: '.match',
    },
    {
        case: 'invalid-match',
        bad: { devices: { include: ['*'] }, columns: [{ name: 'x', match: 'sensor.*' }] },
        message: '.match',
    },
    {
        case: 'equal-threshold',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    thresholds: { warning: 2, critical: 2 },
                },
            ],
        },
        message: '.thresholds',
    },
    {
        case: 'reversed-threshold',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    thresholds: { warning: 3, critical: 2 },
                },
            ],
        },
        message: '.thresholds',
    },
    {
        case: 'string-threshold',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    thresholds: { warning: '1', critical: 2 },
                },
            ],
        },
        message: '.thresholds',
    },
    {
        case: 'missing-threshold',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    thresholds: { warning: 1 },
                },
            ],
        },
        message: '.thresholds',
    },
    {
        case: 'wrong-threshold-type',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'value',
                    thresholds: { warning: 1, critical: 2 },
                },
            ],
        },
        message: '.thresholds',
    },
    {
        case: 'equal-bar',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    bar: { min: 2, max: 2 },
                },
            ],
        },
        message: '.bar',
    },
    {
        case: 'reverse-bar',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    bar: { min: 3, max: 2 },
                },
            ],
        },
        message: '.bar',
    },
    {
        case: 'invalid-bar',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    bar: { min: 0, max: '2' },
                },
            ],
        },
        message: '.bar',
    },
    {
        case: 'wrong-bar-type',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'fault',
                    bar: { min: 0, max: 2 },
                },
            ],
        },
        message: '.bar',
    },
    {
        case: 'negative-decimals',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    decimals: -1,
                },
            ],
        },
        message: '.decimals',
    },
    {
        case: 'excess-decimals',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    decimals: 7,
                },
            ],
        },
        message: '.decimals',
    },
    {
        case: 'fractional-decimals',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    decimals: 1.5,
                },
            ],
        },
        message: '.decimals',
    },
    {
        case: 'string-decimals',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    decimals: '2',
                },
            ],
        },
        message: '.decimals',
    },
    {
        case: 'wrong-decimals-type',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'value',
                    decimals: 2,
                },
            ],
        },
        message: '.decimals',
    },
    {
        case: 'wrong-alert-state',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'fault',
                    alert_state: 'bad',
                },
            ],
        },
        message: '.alert_state',
    },
    {
        case: 'yaml-boolean-alert-state',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'fault',
                    alert_state: true,
                },
            ],
        },
        message: '.alert_state',
    },
    {
        case: 'wrong-alert-type',
        bad: {
            devices: { include: ['*'] },
            columns: [
                {
                    name: 'Reading',
                    id: 'reading',
                    entity: 'sensor.reading',
                    type: 'number',
                    alert_state: 'on',
                },
            ],
        },
        message: '.alert_state',
    },
    {
        case: 'unknown-sort',
        bad: {
            devices: { include: ['*'] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
            sort: { by: 'nonexistent' },
        },
        message: 'sort:',
    },
    {
        case: 'invalid-sort-direction',
        bad: {
            devices: { include: ['*'] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
            sort: { by: 'device', direction: 'up' },
        },
        message: 'sort:',
    },
    {
        case: 'invalid-sort-object',
        bad: {
            devices: { include: ['*'] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
            sort: 'device',
        },
        message: 'sort:',
    },
    {
        case: 'invalid-filter',
        bad: {
            devices: { include: ['*'] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
            default_filter: 'none',
        },
        message: 'default_filter',
    },
    {
        case: 'device-selector-0',
        bad: {
            devices: { include: [{}] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.include[0]',
    },
    {
        case: 'device-selector-1',
        bad: {
            devices: { include: [null] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.include[0]',
    },
    {
        case: 'device-selector-2',
        bad: {
            devices: { include: [42] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.include[0]',
    },
    {
        case: 'device-selector-3',
        bad: {
            devices: { include: [[]] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.include[0]',
    },
    {
        case: 'device-selector-4',
        bad: {
            devices: { include: [{ bogus: 'x' }] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.include[0]',
    },
    {
        case: 'device-selector-5',
        bad: {
            devices: { include: [{ name: '' }] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.include[0]',
    },
    {
        case: 'device-selector-6',
        bad: {
            devices: { include: [{ name: [] }] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.include[0]',
    },
    {
        case: 'device-selector-7',
        bad: {
            devices: { include: [{ name: ['x', ''] }] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.include[0]',
    },
    {
        case: 'device-selector-8',
        bad: {
            devices: { include: [{ name: ['x', 1] }] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.include[0]',
    },
    {
        case: 'device-selector-9',
        bad: {
            devices: { include: [{ name: false }] },
            columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', type: 'number' }],
        },
        message: 'devices.include[0]',
    },
    {
        case: 'entity-selector-0',
        bad: { devices: { include: ['*'] }, columns: [{ name: 'x', match: [{}] }] },
        message: 'columns[0].match[0]',
    },
    {
        case: 'entity-selector-1',
        bad: { devices: { include: ['*'] }, columns: [{ name: 'x', match: [null] }] },
        message: 'columns[0].match[0]',
    },
    {
        case: 'entity-selector-2',
        bad: { devices: { include: ['*'] }, columns: [{ name: 'x', match: [42] }] },
        message: 'columns[0].match[0]',
    },
    {
        case: 'entity-selector-3',
        bad: { devices: { include: ['*'] }, columns: [{ name: 'x', match: [[]] }] },
        message: 'columns[0].match[0]',
    },
    {
        case: 'entity-selector-4',
        bad: { devices: { include: ['*'] }, columns: [{ name: 'x', match: [{ bogus: 'x' }] }] },
        message: 'columns[0].match[0]',
    },
    {
        case: 'entity-selector-5',
        bad: { devices: { include: ['*'] }, columns: [{ name: 'x', match: [{ entity: '' }] }] },
        message: 'columns[0].match[0]',
    },
    {
        case: 'entity-selector-6',
        bad: { devices: { include: ['*'] }, columns: [{ name: 'x', match: [{ entity: [] }] }] },
        message: 'columns[0].match[0]',
    },
    {
        case: 'entity-selector-7',
        bad: {
            devices: { include: ['*'] },
            columns: [{ name: 'x', match: [{ entity: ['x', ''] }] }],
        },
        message: 'columns[0].match[0]',
    },
    {
        case: 'entity-selector-8',
        bad: {
            devices: { include: ['*'] },
            columns: [{ name: 'x', match: [{ entity: ['x', 1] }] }],
        },
        message: 'columns[0].match[0]',
    },
]) {
    test('test_invalid_config_retains_previous_card ' + params.case, async ({ page }) => {
        const { bad, message } = params;
        await mount(page, BASE, {});
        let before = (await page.locator('device-health-card tbody').innerText()).trim();
        let error = await page.evaluate(
            browserExpression(
                'bad=>{try{card.setConfig(bad);return null}catch(e){return e.message}}',
            ),
            bad,
        );
        assert.ok(error && error.includes(message), 'error and message in error');
        await page.evaluate(
            'card.hass={...h,states:{"sensor.reading":{state:"43",attributes:{}}}}',
        );
        assert.ok(
            (await page.locator('device-health-card tbody').innerText()).trim().includes('43'),
            "'43' in page.locator('device-health-card tbody').inner_text()",
        );
        assert.ok(before.includes('42'), "'42' in before");
    });
}

for (const params of [{ flag: false }, { flag: true }]) {
    test(
        'test_legacy_visibility_and_status_sort' + ' ' + JSON.stringify(params),
        async ({ page }) => {
            const { flag } = params;
            await mount(
                page,
                {
                    ...BASE,
                    show_controls: flag,
                    show_status: true,
                    sort: { by: 'status', direction: 'desc' },
                },
                {},
            );
            assert.deepEqual(await page.locator('device-health-card .search').isVisible(), flag);
            assert.deepEqual(await page.locator('device-health-card .filters').isVisible(), flag);
            assert.deepEqual(
                await page.locator('device-health-card th').first().getAttribute('aria-sort'),
                'descending',
            );
            assert.deepEqual(
                await page.getByRole('columnheader', { name: 'Status', exact: true }).count(),
                0,
            );
            await page.evaluate(
                browserExpression(
                    'flag=>card.setConfig({...card._config,show_controls:flag,show_search:!flag,show_filters:flag,columns:[{name:"Reading",entity:"sensor.reading"}] ,sort:{by:"device"}})',
                ),
                flag,
            );
            assert.ok(
                !equal(await page.locator('device-health-card .search').isVisible(), flag),
                "page.locator('device-health-card .search').is_visible() != flag",
            );
            assert.deepEqual(await page.locator('device-health-card .filters').isVisible(), flag);
        },
    );
}
