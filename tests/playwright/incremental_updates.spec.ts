import assert from 'node:assert/strict';
import { isDeepStrictEqual as equal } from 'node:util';
import { test, expect, config, mount, reading, browserExpression } from './support.ts';
test('test_only_changed_cell_reformatted_and_dom_preserved', async ({ page }) => {
    await page.evaluate(
        browserExpression(`()=>{
      window.calls=[];window.h={devices:{a:{name:'Alpha'},b:{name:'Beta'}},entities:{'sensor.a':{device_id:'a'},'sensor.b':{device_id:'b'},'sensor.a_extra':{device_id:'a'}},states:{'sensor.a':{state:'10',attributes:{}},'sensor.b':{state:'20',attributes:{}},'sensor.a_extra':{state:'0',attributes:{}}},formatEntityState:s=>{calls.push(s.state);return s.state}};
      window.card=document.createElement('device-health-card');card.setConfig({devices:{include:['*']},columns:[{name:'Value',entity:['sensor.a','sensor.b']}]});card.hass=h;document.body.append(card);
      window.root=card.shadowRoot;window.first=root.querySelector('tbody tr');window.second=first.nextElementSibling;window.header=root.querySelector('thead tr');window.button=second.querySelector('.value');window.plan=card._plans[0].cells[0].match;calls.length=0;button.focus();
      h={...h,states:{...h.states,'sensor.a_extra':{state:'1',attributes:{}}}};card.hass=h;
    }`),
    );
    assert.deepEqual(await page.evaluate('calls'), []);
    assert.ok(
        await page.evaluate(
            'plan===card._plans[0].cells[0].match && first===root.querySelector("tbody tr")',
        ),
        'page.evaluate(\'plan===card._plans[0].cells[0].match && first===root.querySelector("tbody tr")\')',
    );
    await page.evaluate(
        'h={...h,states:{...h.states,"sensor.a":{state:"11",attributes:{}}}};card.hass=h',
    );
    assert.deepEqual(await page.evaluate('calls'), ['11']);
    await expect(reading(page)).toHaveText(['11', '20'], { useInnerText: true });
    assert.ok(
        await page.evaluate(
            'first===root.querySelector("tbody tr") && second===first.nextElementSibling && header===root.querySelector("thead tr") && button===second.querySelector(".value") && root.activeElement===button',
        ),
        'page.evaluate(\'first===root.querySelector("tbody tr") && second===first.nextElementSibling && header===root.querySelector("thead tr") && button===second.querySelector(".value") && root.activeElement===button\')',
    );
    await page.evaluate(
        'window.before=first.querySelector(".value");h={...h,states:{...h.states,"sensor.a":{...h.states["sensor.a"],last_updated:"now"}}};card.hass=h',
    );
    assert.ok(
        await page.evaluate('before===first.querySelector(".value")'),
        'page.evaluate(\'before===first.querySelector(".value")\')',
    );
});

for (const params of [
    { mode: 'single', field: 'name', attr: 'friendly_name' },
    { mode: 'single', field: 'device_class', attr: 'device_class' },
    { mode: 'multiple', field: 'name', attr: 'friendly_name' },
    { mode: 'multiple', field: 'device_class', attr: 'device_class' },
]) {
    test(
        'test_dynamic_match_gains_loses_and_replaces_candidates' + ' ' + JSON.stringify(params),
        async ({ page }) => {
            const { mode, field, attr } = params;
            let cfg = {
                devices: { include: ['*'] },
                columns: [
                    {
                        name: 'Reading',
                        type: 'number',
                        match_mode: mode,
                        match: [{ [field]: 'match' }],
                    },
                ],
            };
            await mount(page, cfg, {
                entities: {
                    'sensor.reading': { device_id: 'd' },
                    'sensor.other': { device_id: 'd' },
                },
                states: {
                    'sensor.reading': { state: '42', attributes: { [attr]: 'match' } },
                    'sensor.other': { state: '12', attributes: { [attr]: 'no' } },
                },
            });
            assert.deepEqual(
                (await reading(page).allInnerTexts()).map((s) => s.trim()),
                ['42'],
            );
            await page.evaluate(
                browserExpression(
                    "attr=>{h={...h,states:{...h.states,'sensor.other':{state:'12',attributes:{[attr]:'match'}}}};card.hass=h}",
                ),
                attr,
            );
            await expect(reading(page)).toHaveText(
                equal(mode, 'single') ? ['Ambiguous'] : ['42', '12'],
                { useInnerText: true },
            );
            await page.evaluate(
                browserExpression(
                    "attr=>{h={...h,states:{...h.states,'sensor.reading':{state:'42',attributes:{[attr]:'no'}}}};card.hass=h}",
                ),
                attr,
            );
            assert.deepEqual(
                (await reading(page).allInnerTexts()).map((s) => s.trim()),
                ['12'],
            );
            await page.evaluate(
                browserExpression(
                    "attr=>{h={...h,states:{...h.states,'sensor.other':{state:'12',attributes:{[attr]:'no'}}}};card.hass=h}",
                ),
                attr,
            );
            assert.deepEqual(
                (await reading(page).allInnerTexts()).map((s) => s.trim()),
                ['—'],
            );
        },
    );
}

test('test_static_match_invalidates_on_registry_replacement_and_state_removal', async ({
    page,
}) => {
    await mount(page, config({ type: 'number' }), {});
    await page.evaluate('h={...h,states:{}};card.hass=h');
    assert.deepEqual((await reading(page).innerText()).trim(), 'Unavailable');
    await page.evaluate(
        'h={...h,states:{"sensor.reading":{state:"99",attributes:{}}}};card.hass=h',
    );
    assert.deepEqual((await reading(page).innerText()).trim(), '99');
    await page.evaluate('h={...h,entities:{}};card.hass=h');
    assert.deepEqual((await reading(page).innerText()).trim(), '—');
    await page.evaluate('h={...h,entities:{"sensor.reading":{device_id:"d"}}};card.hass=h');
    assert.deepEqual((await reading(page).innerText()).trim(), '99');
    await page.evaluate('h={...h,devices:{d:{name:"Renamed"}}};card.hass=h');
    assert.deepEqual(
        (await page.locator('device-health-card tbody .device').innerText()).trim(),
        'Renamed',
    );
});

test('test_incremental_reorder_filter_and_config_replacement', async ({ page }) => {
    await page.evaluate(
        browserExpression(
            "()=>{window.h={devices:{a:{name:'Alpha'},b:{name:'Beta'},c:{name:'Gamma'}},entities:{'sensor.a':{device_id:'a'},'sensor.b':{device_id:'b'},'sensor.c':{device_id:'c'}},states:{'sensor.a':{state:'10',attributes:{}},'sensor.b':{state:'20',attributes:{}},'sensor.c':{state:'30',attributes:{}}}};window.cfg={devices:{include:['*']},columns:[{id:'r',name:'Reading',entity:'sensor.*',type:'number',thresholds:{warning:40,critical:50}}],sort:{by:'r',direction:'asc'}};window.card=document.createElement('device-health-card');card.setConfig(cfg);card.hass=h;document.body.append(card);window.root=card.shadowRoot;window.a=root.querySelector('tbody tr');window.b=a.nextElementSibling;window.c=b.nextElementSibling;}",
        ),
    );
    await page.evaluate(
        'h={...h,states:{...h.states,"sensor.a":{state:"60",attributes:{}}}};card.hass=h',
    );
    let names = page.locator('device-health-card tbody .device');
    assert.deepEqual(
        (await names.allInnerTexts()).map((s) => s.trim()),
        ['Beta', 'Gamma', 'Alpha'],
    );
    assert.ok(
        await page.evaluate(
            'b===root.querySelector("tbody tr") && b.nextElementSibling===c && c.nextElementSibling===a',
        ),
        'page.evaluate(\'b===root.querySelector("tbody tr") && b.nextElementSibling===c && c.nextElementSibling===a\')',
    );
    await page.getByRole('button', { name: 'Critical (1)' }).click();
    assert.deepEqual(
        (await names.allInnerTexts()).map((s) => s.trim()),
        ['Alpha'],
    );
    await page.evaluate(
        'h={...h,states:{...h.states,"sensor.a":{state:"1",attributes:{}}}};card.hass=h',
    );
    assert.deepEqual(await names.count(), 0);
    await page.evaluate(
        'h={...h,states:{...h.states,"sensor.b":{state:"100",attributes:{}}}};card.hass=h',
    );
    assert.deepEqual(
        (await names.allInnerTexts()).map((s) => s.trim()),
        ['Beta'],
    );
    await page.evaluate(
        'card.setConfig({...cfg,columns:[{id:"r",name:"Renamed",entity:"sensor.*",type:"number"},{name:"Other",entity:"sensor.none"}]})',
    );
    await page.getByRole('button', { name: 'All (3)' }).click();
    assert.deepEqual(
        (await names.allInnerTexts()).map((s) => s.trim()),
        ['Alpha', 'Gamma', 'Beta'],
    );
    assert.deepEqual(
        await page.locator('device-health-card tbody tr').first().locator('td').count(),
        3,
    );
    assert.deepEqual(await page.getByRole('button', { name: 'Renamed ↑' }).count(), 1);
});

test('test_format_context_invalidates_value_cells_without_state_changes', async ({ page }) => {
    await mount(page, config({ type: 'value' }), {});
    await page.evaluate(
        'window.prefix="A";window.format=s=>prefix+s.state;h={...h,formatEntityState:format,locale:{language:"en"}};card.hass=h',
    );
    assert.deepEqual((await reading(page).innerText()).trim(), 'A42');
    await page.evaluate('prefix="B";h={...h,locale:{language:"nl"}};card.hass=h');
    assert.deepEqual((await reading(page).innerText()).trim(), 'B42');
});

test('test_static_multiple_labels_and_units_update_on_state_replacement', async ({ page }) => {
    let cfg = {
        devices: { include: ['*'] },
        columns: [{ name: 'Reading', type: 'number', match_mode: 'multiple', entity: 'sensor.*' }],
    };
    await mount(page, cfg, {
        entities: { 'sensor.reading': { device_id: 'd' }, 'sensor.other': { device_id: 'd' } },
        states: {
            'sensor.reading': {
                state: '42',
                attributes: { friendly_name: 'Core', unit_of_measurement: '°C' },
            },
            'sensor.other': {
                state: '12',
                attributes: { friendly_name: 'Other', unit_of_measurement: '°C' },
            },
        },
    });
    await expect(reading(page)).toHaveText(['42 °C', '12 °C'], { useInnerText: true });
    await page.evaluate(
        'h={...h,states:{...h.states,"sensor.other":{state:"12",attributes:{friendly_name:"Radio",unit_of_measurement:"K"}}}};card.hass=h',
    );
    await expect(reading(page)).toHaveText(['42 °C', '12 K'], { useInnerText: true });
    await expect(page.locator('device-health-card .reading-label')).toHaveText(['Core', 'Radio'], {
        useInnerText: true,
    });
});
