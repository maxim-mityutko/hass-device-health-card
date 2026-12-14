import assert from 'node:assert/strict';
import { test, expect, config, mount, reading, browserExpression } from './support.ts';
for (const params of [
    { selector: { device_class: 'temperature', category: 'diagnostic', domain: 'sensor' } },
    { selector: { device_class: ['humidity', 'temperature'], category: 'diagnostic' } },
    { selector: { name: 'Core [chip]?', domain: 'sensor' } },
    { selector: { entity: 'sensor.read?ng' } },
]) {
    test(
        'test_entity_selector_fields_and_glob_escaping' + ' ' + JSON.stringify(params),
        async ({ page }) => {
            const { selector } = params;
            let cfg = {
                devices: { include: ['*'] },
                columns: [{ name: 'Reading', type: 'number', match: [selector] }],
            };
            await mount(page, cfg, {
                entities: {
                    'sensor.reading': {
                        device_id: 'd',
                        name: 'Core [chip]1',
                        entity_category: 'diagnostic',
                        original_device_class: 'temperature',
                    },
                    'sensor.other': {
                        device_id: 'd',
                        name: 'Core c1',
                        entity_category: 'config',
                        device_class: 'humidity',
                    },
                },
                states: {
                    'sensor.reading': { state: '42', attributes: {} },
                    'sensor.other': { state: '99', attributes: {} },
                },
            });
            assert.deepEqual((await reading(page).innerText()).trim(), '42');
        },
    );
}

test('test_state_device_class_precedes_registry_and_rematches', async ({ page }) => {
    let cfg = {
        devices: { include: ['*'] },
        columns: [{ name: 'Reading', type: 'number', match: [{ device_class: 'temperature' }] }],
    };
    await mount(page, cfg, {
        entities: { 'sensor.reading': { device_id: 'd', device_class: 'temperature' } },
        attrs: { device_class: 'humidity' },
    });
    assert.deepEqual((await reading(page).innerText()).trim(), '—');
    await page.evaluate(
        'card.hass={...h,states:{"sensor.reading":{state:"42",attributes:{device_class:"temperature"}}}}',
    );
    assert.deepEqual((await reading(page).innerText()).trim(), '42');
});

test('test_disabled_devices_and_orphan_entities', async ({ page }) => {
    await mount(page, config({ type: 'number' }), {
        devices: { d: { name: 'Device' }, disabled: { name: 'Disabled', disabled_by: 'user' } },
        entities: {
            'sensor.reading': { device_id: 'd' },
            'sensor.disabled': { device_id: 'disabled' },
            'sensor.orphan': { device_id: 'no-such-device' },
            'sensor.unassigned': {},
        },
    });
    assert.deepEqual(
        (await page.locator('device-health-card tbody .device').allInnerTexts()).map((s) =>
            s.trim(),
        ),
        ['Device'],
    );
    await expect(page.locator('device-health-card .summary')).toHaveText('Total: 1', {
        useInnerText: true,
    });
});

for (const params of [
    {
        kind: 'number',
        states: ['2', '10', '2', 'unavailable', null],
        asc: ['Alpha', 'Gamma', 'Beta', 'Delta', 'Epsilon'],
        desc: ['Beta', 'Alpha', 'Gamma', 'Delta', 'Epsilon'],
    },
    {
        kind: 'fault',
        states: ['off', 'on', 'off', 'unknown', null],
        asc: ['Alpha', 'Gamma', 'Beta', 'Delta', 'Epsilon'],
        desc: ['Beta', 'Alpha', 'Gamma', 'Delta', 'Epsilon'],
    },
    {
        kind: 'value',
        states: ['Item 2', 'Item 10', 'item 2', 'unknown', null],
        asc: ['Alpha', 'Gamma', 'Beta', 'Delta', 'Epsilon'],
        desc: ['Beta', 'Alpha', 'Gamma', 'Delta', 'Epsilon'],
    },
]) {
    test('test_sort_ties_nulls_and_direction' + ' ' + JSON.stringify(params), async ({ page }) => {
        const { kind, states, asc, desc } = params;
        await page.evaluate(
            browserExpression(`({kind,states})=>{const names=['Alpha','Beta','Gamma','Delta','Epsilon'];const h={devices:{},entities:{},states:{}};
      for(let i=0;i<names.length;i++){h.devices[i]={name:names[i]};if(states[i]!==null){let id=\`sensor.r\${i}\`;h.entities[id]={device_id:String(i)};h.states[id]={state:states[i],attributes:{}};}}
      const c=document.createElement('device-health-card');c.setConfig({devices:{include:['*']},columns:[{id:'r',name:'Reading',entity:'sensor.*',type:kind}],sort:{by:'r',direction:'asc'}});c.hass=h;document.body.append(c);
    }`),
            { kind: kind, states: states },
        );
        let names = page.locator('device-health-card tbody .device');
        assert.deepEqual(
            (await names.allInnerTexts()).map((s) => s.trim()),
            asc,
        );
        await page.getByRole('button', { name: 'Reading ↑', exact: true }).click();
        assert.deepEqual(
            (await names.allInnerTexts()).map((s) => s.trim()),
            desc,
        );
        await page.getByRole('button', { name: 'Reading ↓', exact: true }).click();
        assert.deepEqual(
            (await names.allInnerTexts()).map((s) => s.trim()),
            asc,
        );
    });
}

test('test_untrusted_text_is_not_html_and_no_side_effects', async ({ page }) => {
    let payload =
        '<img src="https://example.invalid/leak" onerror="window.injected=1"><script>window.injected=2</script>';
    let requests = [];
    page.on('request', (r) => requests.push(r.url()));
    await page.route('https://**/*', (route) => route.abort());
    await page.evaluate(
        browserExpression(`payload=>{
      window.calls=[];window.h={devices:{d:{name:payload,area_id:'a',config_entries:['s']}},areas:{a:{name:payload}},entities:{'sensor.reading':{device_id:'d',name:payload}},states:{'sensor.reading':{state:payload,attributes:{unit_of_measurement:payload,friendly_name:payload}}},connection:{},callWS:async msg=>{calls.push(msg);return [{entry_id:'s',domain:'test'}]},callService:()=>{throw Error('Unexpected service call')}};
      window.cfg={title:payload,devices:{include:['*']},columns:[{name:payload,entity:'sensor.reading',type:'value'}]};window.snapshot=JSON.stringify(h);window.card=document.createElement('device-health-card');card.setConfig(cfg);card.hass=h;document.body.append(card);
      window.editor=customElements.get('device-health-card').getConfigElement();editor.setConfig(cfg);editor.hass=h;document.body.append(editor);
    }`),
        payload,
    );
    await page.waitForFunction('calls.length===1');
    assert.deepEqual(
        (await page.locator('device-health-card .device').innerText()).trim(),
        payload,
    );
    assert.deepEqual(
        (await page.locator('device-health-card .area span').innerText()).trim(),
        payload,
    );
    assert.deepEqual(
        (await page.locator('device-health-card .heading span').innerText()).trim(),
        payload,
    );
    assert.ok(
        (await reading(page).innerText()).trim().includes(payload),
        'payload in reading(page).inner_text()',
    );
    assert.ok(
        await page
            .locator('device-health-card-editor input')
            .evaluateAll(browserExpression('(xs)=>xs.some(x=>x.value.includes("<img"))')),
        "page.locator('device-health-card-editor input').evaluate_all('(xs)=>xs.some(x=>x.value.includes(\"<img\"))')",
    );
    assert.deepEqual(
        await page
            .locator(
                'device-health-card img,device-health-card script,device-health-card-editor img,device-health-card-editor script',
            )
            .count(),
        0,
    );
    assert.ok(
        await page.evaluate('!window.injected && JSON.stringify(h)===snapshot'),
        "page.evaluate('!window.injected && JSON.stringify(h)===snapshot')",
    );
    assert.deepEqual(await page.evaluate('calls'), [{ type: 'config_entries/get' }]);
    assert.deepEqual(requests, []);
});

test('test_keyboard_access_to_sort_and_search', async ({ page }) => {
    await mount(page, config({ type: 'number' }), {});
    let search = page.getByRole('searchbox', { name: 'Search devices' });
    await search.focus();
    await search.press('x');
    assert.deepEqual(await page.locator('device-health-card tbody tr').count(), 0);
    await search.press('Backspace');
    assert.deepEqual(await page.locator('device-health-card tbody tr').count(), 1);
    let header = page.getByRole('button', { name: 'Reading', exact: true });
    await header.focus();
    await header.press('Enter');
    assert.ok(
        await page
            .getByRole('button', { name: 'Reading ↑', exact: true })
            .evaluate(browserExpression('(e)=>e.getRootNode().activeElement===e')),
        "page.get_by_role('button', name='Reading ↑', exact=True).evaluate('(e)=>e.getRootNode().activeElement===e')",
    );
    await page.getByRole('button', { name: 'Reading ↑', exact: true }).press('Space');
    assert.deepEqual(await page.getByRole('button', { name: 'Reading ↓', exact: true }).count(), 1);
});

test('test_separate_instances_and_recreation', async ({ page }) => {
    await mount(page, config({ type: 'number' }), {});
    await page.evaluate(
        browserExpression(
            "()=>{const cfg={devices:{include:['*']},columns:[{name:'Status',entity:'sensor.reading',type:'fault'}],default_filter:'critical'};window.other=document.createElement('device-health-card');other.setConfig(cfg);other.hass=h;document.body.append(other);window.old=card.shadowRoot.querySelector('tbody tr');}",
        ),
    );
    let cards = page.locator('device-health-card');
    assert.deepEqual(await cards.first().locator('tbody tr').count(), 1);
    assert.deepEqual(await cards.nth(1).locator('tbody tr').count(), 0);
    await cards.first().getByRole('searchbox').fill('nonexistent');
    assert.deepEqual(await cards.first().locator('tbody tr').count(), 0);
    await cards.nth(1).getByRole('button', { name: 'All (1)' }).click();
    assert.deepEqual(
        (await cards.nth(1).locator('tbody .value').innerText()).trim(),
        'Invalid state',
    );
    assert.deepEqual(await cards.first().getByRole('searchbox').inputValue(), 'nonexistent');
    await page.evaluate(
        browserExpression(
            "()=>{for(let i=0;i<30;i++){const c=document.createElement('device-health-card');c.setConfig({devices:{include:['*']},columns:[{name:'Reading',entity:'sensor.reading'}]});c.hass=h;document.body.append(c);c.remove();}card.remove();other.remove();}",
        ),
    );
    assert.deepEqual(await cards.count(), 0);
    await mount(page, config({ type: 'number' }), { state: '43' });
    assert.deepEqual((await reading(page).innerText()).trim(), '43');
    assert.deepEqual(await page.getByRole('searchbox').inputValue(), '');
});
