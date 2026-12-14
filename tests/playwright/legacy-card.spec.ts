import assert from 'node:assert/strict';
import { isDeepStrictEqual as equal } from 'node:util';
import { test, browserExpression } from './support.ts';
test('original card regression', async ({ page, browserName, errors }) => {
    test.skip(browserName !== 'chromium', 'Original layout suite is Chromium-specific');
    await page.setViewportSize({ width: 1150, height: 650 });
    await page.setContent(
        '<style>body{margin:24px;background:#111;color:#eee;font:14px Arial;--primary-text-color:#eee;--secondary-text-color:#aaa;--divider-color:#383838;--primary-color:#00a0c8;--secondary-background-color:#292929}ha-card{display:block;background:#1d1d1d;border:1px solid #333;border-radius:12px}ha-icon{display:inline-block;width:17px}</style>',
    );
    await page.evaluate(
        browserExpression(`() => {
      const config = {devices:{include:[{manufacturer:'Shelly'},'SLZB-*'],exclude:['Test *']},columns:[
        {id:'temp',name:'Temperature',type:'number',match:['sensor.*_device_temperature',{name:'Core Chip',domain:'sensor'}],thresholds:{warning:65,critical:80},bar:{min:0,max:100}},
        {name:'Overheat',entity:'binary_sensor.*_overheating',type:'fault'},
        {name:'Voltage',entity:'binary_sensor.*_overvoltage',type:'fault'}]};
      const devices = {a:{name:'Rack',manufacturer:'Shelly',area_id:'office'},b:{name:'Shutter',manufacturer:'Shelly'},c:{name:'SLZB-06'},d:{name:'Test Shelly',manufacturer:'Shelly'},e:{name:'Other'},f:{name:'Renamed',name_by_user:'SLZB-X'}};
      const entities={},states={};
      const add=(id,dev,state,attrs={},entry={})=>{entities[id]={device_id:dev,...entry}; if(state!==null)states[id]={entity_id:id,state,attributes:attrs};};
      add('sensor.rack_device_temperature','a','58.6',{unit_of_measurement:'°C'});add('binary_sensor.rack_overheating','a','off');add('binary_sensor.rack_overvoltage','a','on');
      add('sensor.shutter_device_temperature','b','70',{unit_of_measurement:'°C'});add('binary_sensor.shutter_overheating','b','unavailable');
      add('sensor.renamed_core','c','39.1',{unit_of_measurement:'°C'},{name:'Core Chip'});add('binary_sensor.slzb_overheating','c','off');
      add('sensor.x_device_temperature','f','20');add('sensor.y_device_temperature','f','30');
      add('sensor.disabled_device_temperature','a','99',{}, {disabled_by:'user'});
      window.card=document.createElement('device-health-card');card.setConfig(config);window.h={devices,entities,states,areas:{office:{name:'Office'}}};card.hass=h;document.body.append(card);
      card.addEventListener('hass-more-info',e=>window.clicked=e.detail.entityId);
    }`),
    );
    let rows = page.locator('device-health-card tbody tr');
    assert.deepEqual(await rows.count(), 4);
    assert.ok(
        (await rows.first().boundingBox())['height'] <= 60,
        "rows.first.bounding_box()['height'] <= 60",
    );
    assert.deepEqual(
        await rows.first().locator('.area ha-icon[icon="mdi:map-marker-outline"]').count(),
        1,
    );
    assert.deepEqual((await rows.first().locator('.area span').innerText()).trim(), 'Office');
    assert.deepEqual(await rows.nth(1).locator('.area').count(), 0);
    assert.deepEqual(
        await page
            .locator('device-health-card ha-card')
            .evaluate(browserExpression('(e)=>getComputedStyle(e).padding')),
        '16px',
    );
    assert.deepEqual(
        await rows
            .first()
            .locator('td')
            .first()
            .evaluate(browserExpression('(e)=>getComputedStyle(e).padding')),
        '6px 8px',
    );
    assert.deepEqual(
        await page
            .locator('device-health-card th[aria-sort=ascending] ha-icon[icon="mdi:arrow-up"]')
            .count(),
        1,
    );
    await page.evaluate("card.style.width='360px'");
    assert.deepEqual(
        await page
            .locator('device-health-card ha-card')
            .evaluate(browserExpression('(e)=>getComputedStyle(e).padding')),
        '12px',
    );
    assert.ok(
        await page
            .locator('device-health-card .scroll')
            .evaluate(browserExpression('(e)=>e.scrollWidth>e.clientWidth')),
        "page.locator('device-health-card .scroll').evaluate('(e)=>e.scrollWidth>e.clientWidth')",
    );
    await page.evaluate("card.style.width=''");
    assert.ok(
        (await rows.nth(0).innerText()).trim().includes('Fault') &&
            (await rows.nth(0).innerText()).trim().includes('58.6 °C'),
        "'Fault' in rows.nth(0).inner_text() and '58.6 °C' in rows.nth(0).inner_text()",
    );
    assert.ok(
        equal(await rows.nth(1).locator('.value.warning').count(), 1) &&
            (await rows.nth(1).innerText()).trim().includes('Unavailable'),
        "rows.nth(1).locator('.value.warning').count() == 1 and 'Unavailable' in rows.nth(1).inner_text()",
    );
    assert.ok(
        (await rows.nth(2).innerText()).trim().includes('39.1 °C'),
        "'39.1 °C' in rows.nth(2).inner_text()",
    );
    assert.ok(
        (await rows.nth(3).innerText()).trim().includes('Ambiguous') &&
            equal(await rows.nth(3).locator('.value.unknown').count(), 1),
        "'Ambiguous' in rows.nth(3).inner_text() and rows.nth(3).locator('.value.unknown').count() == 1",
    );
    assert.deepEqual(await page.getByRole('button', { name: 'Unknown (2)' }).count(), 1);
    assert.deepEqual(
        await page.getByRole('columnheader', { name: 'Status', exact: true }).count(),
        0,
    );
    assert.deepEqual(
        (await page.locator('device-health-card .summary').innerText()).trim(),
        'Total: 4',
    );
    assert.ok(
        !(await page.locator('device-health-card').innerText()).trim().includes('Unassessed'),
        "'Unassessed' not in page.locator('device-health-card').inner_text()",
    );
    await page.getByRole('button', { name: 'Issues (3)' }).click();
    assert.deepEqual(await rows.count(), 3);
    assert.deepEqual(await rows.filter({ hasText: 'SLZB-X' }).count(), 1);
    assert.deepEqual(await rows.filter({ hasText: 'SLZB-06' }).count(), 0);
    await page.getByRole('button', { name: 'Critical (1)' }).click();
    assert.deepEqual(await rows.count(), 1);
    await page.getByRole('button', { name: 'Unknown (2)' }).click();
    assert.deepEqual(await rows.count(), 2);
    await page.getByRole('button', { name: 'All (4)' }).click();
    await page.getByRole('searchbox').fill('office');
    assert.deepEqual(await rows.count(), 1);
    await page.getByRole('searchbox').fill('');
    assert.deepEqual(await rows.count(), 4);
    await page.getByRole('button', { name: 'Temperature', exact: true }).click();
    assert.ok(
        (await rows.first().innerText()).trim().includes('SLZB-06'),
        "'SLZB-06' in rows.first.inner_text()",
    );
    await page.getByRole('button', { name: 'Temperature ↑', exact: true }).click();
    assert.ok(
        (await rows.first().innerText()).trim().includes('Shutter'),
        "'Shutter' in rows.first.inner_text()",
    );
    await page.getByRole('button', { name: 'Rack, Temperature: 58.6 °C' }).click();
    assert.deepEqual(await page.evaluate('clicked'), 'sensor.rack_device_temperature');
    await page.evaluate(
        "h={...h,states:{...h.states,'binary_sensor.rack_overvoltage':{state:'off',attributes:{}}}};card.hass=h",
    );
    assert.ok(
        (await rows.filter({ hasText: 'Rack' }).innerText()).trim().includes('OK'),
        "'OK' in rows.filter(has_text='Rack').inner_text()",
    );
    await page.evaluate(
        "h={...h,devices:{...h.devices,g:{name:'New Shelly',manufacturer:'Shelly'}},entities:{...h.entities,'sensor.new_device_temperature':{device_id:'g'}},states:{...h.states,'sensor.new_device_temperature':{state:'90',attributes:{}}}};card.hass=h",
    );
    assert.ok(
        equal(await rows.count(), 5) &&
            equal(
                await rows.filter({ hasText: 'New Shelly' }).locator('.value.critical').count(),
                1,
            ),
        "rows.count() == 5 and rows.filter(has_text='New Shelly').locator('.value.critical').count() == 1",
    );
    assert.deepEqual(await page.getByRole('searchbox').inputValue(), '');
    assert.ok(errors.length === 0, 'not errors');
    await page.evaluate(
        "card.setConfig({devices:{include:['SLZB-06']},columns:[{name:'Missing required',entity:'sensor.*_missing',required:true}]})",
    );
    assert.ok(
        equal(await rows.count(), 1) && (await rows.first().innerText()).trim().includes('Missing'),
        "rows.count() == 1 and 'Missing' in rows.first.inner_text()",
    );
    await page.getByRole('button', { name: 'Issues (1)' }).click();
    assert.deepEqual(await rows.count(), 1);
    await page.getByRole('button', { name: 'Unknown (1)' }).click();
    assert.deepEqual(await rows.count(), 1);
    await page.getByRole('button', { name: 'All (1)' }).click();
    await page.evaluate(
        "card.setConfig({devices:{include:['SLZB-06']},columns:[{name:'Temperature',entity:'sensor.*',type:'number'}],show_status:true,sort:{by:'status',direction:'asc'}})",
    );
    assert.deepEqual(await page.getByRole('button', { name: 'Device ↑', exact: true }).count(), 1);
    assert.deepEqual(
        await page.getByRole('columnheader', { name: 'Status', exact: true }).count(),
        0,
    );
    assert.ok(
        await page.evaluate(
            "(() => {try {card.setConfig({devices:{include:['*']},columns:[{name:'Bad',type:'number',entity:'sensor.*',thresholds:{warning:80,critical:65}}]});return false;}catch{return true;}})()",
        ),
        "page.evaluate(\"(() => {try {card.setConfig({devices:{include:['*']},columns:[{name:'Bad',type:'number',entity:'sensor.*',thresholds:{warning:80,critical:65}}]});return false;}catch{return true;}})()\")",
    );
    await page.evaluate(
        'window.filterConfig={devices:{include:["*"]},columns:[{name:"Temperature",entity:"sensor.*_device_temperature",type:"number",thresholds:{warning:65,critical:80}}],default_filter:"issues"};card.setConfig(filterConfig)',
    );
    assert.deepEqual(
        (await page.locator('device-health-card .filter[aria-pressed=true]').innerText()).trim(),
        'Issues (3)',
    );
    assert.deepEqual(await rows.count(), 3);
    await page.getByRole('button', { name: 'Critical (1)' }).click();
    assert.deepEqual(await rows.count(), 1);
    await page.evaluate(
        'card.hass={...h,states:{...h.states}};card.setConfig({...filterConfig,title:"New title"})',
    );
    assert.deepEqual(
        (await page.locator('device-health-card .filter[aria-pressed=true]').innerText()).trim(),
        'Critical (1)',
    );
    await page.evaluate('card.setConfig({...filterConfig,default_filter:"unknown"})');
    assert.deepEqual(
        (await page.locator('device-health-card .filter[aria-pressed=true]').innerText()).trim(),
        'Unknown (1)',
    );
    assert.deepEqual(await rows.count(), 1);
    await page.evaluate('card.setConfig({...filterConfig,show_filters:false})');
    assert.deepEqual(await rows.count(), 3);
    await page.evaluate('card.setConfig(filterConfig)');
    assert.deepEqual(await rows.count(), 3);
    assert.ok(
        await page.evaluate(
            '(()=>{try{card.setConfig({...filterConfig,default_filter:"bogus"});return false;}catch{return true;}})()',
        ),
        'page.evaluate(\'(()=>{try{card.setConfig({...filterConfig,default_filter:"bogus"});return false;}catch{return true;}})()\')',
    );
    await page.evaluate(
        "card.setConfig({devices:{include:['SLZB-06']},columns:[{name:'Temperature',entity:'sensor.*',type:'number'}]})",
    );
    await page.getByRole('button', { name: 'Critical (0)' }).click();
    assert.deepEqual(await rows.count(), 0);
    await page.evaluate(
        "card.setConfig({devices:{include:['SLZB-06']},columns:[{name:'Temperature',entity:'sensor.*',type:'number'}],show_filters:false})",
    );
    assert.ok(
        equal(await rows.count(), 1) && (await page.getByRole('searchbox').isVisible()),
        "rows.count() == 1 and page.get_by_role('searchbox').is_visible()",
    );
    assert.ok(
        !(await page.locator('device-health-card .filters').isVisible()),
        "not page.locator('device-health-card .filters').is_visible()",
    );
    await page.getByRole('searchbox').fill('nonexistent');
    assert.deepEqual(await rows.count(), 0);
    await page.getByRole('searchbox').fill('');
    assert.deepEqual(await rows.count(), 1);
    for (const search of [true, false]) {
        for (const filters of [true, false]) {
            await page.evaluate(
                browserExpression(
                    '([search,filters])=>card.setConfig({...filterConfig,show_search:search,show_filters:filters})',
                ),
                [search, filters],
            );
            assert.deepEqual(await rows.count(), 3);
            assert.deepEqual(await page.locator('device-health-card .search').isVisible(), search);
            assert.deepEqual(
                await page.locator('device-health-card .filters').isVisible(),
                filters,
            );
            assert.deepEqual(
                await page.locator('device-health-card .controls').isVisible(),
                search || filters,
            );
        }
    }
    for (const [key, count] of [
        ['all', 7],
        ['issues', 3],
        ['critical', 1],
        ['unknown', 1],
    ]) {
        await page.evaluate(
            browserExpression(
                'key=>card.setConfig({...filterConfig,default_filter:key,show_search:false,show_filters:false})',
            ),
            key,
        );
        assert.deepEqual(await rows.count(), count);
        await page.evaluate('card.hass={...h,states:{...h.states}}');
        assert.deepEqual(await rows.count(), count);
    }
    await page.evaluate('card.setConfig(filterConfig)');
    await page.getByRole('button', { name: 'Critical (1)' }).click();
    await page.getByRole('searchbox').fill('nonexistent');
    assert.deepEqual(await rows.count(), 0);
    await page.evaluate('card.setConfig({...filterConfig,show_search:false})');
    assert.deepEqual(await rows.count(), 1);
    assert.deepEqual(
        (await page.locator('device-health-card .filter[aria-pressed=true]').innerText()).trim(),
        'Critical (1)',
    );
    await page.evaluate('card.setConfig({...filterConfig,show_search:false,show_filters:false})');
    assert.deepEqual(await rows.count(), 3);
    for (const heading of [true, false]) {
        for (const summary of [true, false]) {
            await page.evaluate(
                browserExpression(
                    '([heading,summary])=>card.setConfig({...filterConfig,show_header:heading,show_summary:summary})',
                ),
                [heading, summary],
            );
            assert.deepEqual(
                await page.locator('device-health-card .heading').isVisible(),
                heading,
            );
            assert.deepEqual(
                await page.locator('device-health-card .summary').isVisible(),
                summary,
            );
            assert.deepEqual(
                await page.locator('device-health-card .header').isVisible(),
                heading || summary,
            );
        }
    }
    await page.evaluate('card.setConfig({...filterConfig,show_controls:false})');
    assert.ok(
        !(await page.locator('device-health-card .controls').isVisible()) &&
            equal(await rows.count(), 3),
        "not page.locator('device-health-card .controls').is_visible() and rows.count() == 3",
    );
    await page.evaluate('card.setConfig({...filterConfig,show_controls:false,show_search:true})');
    assert.ok(
        (await page.getByRole('searchbox').isVisible()) &&
            !(await page.locator('device-health-card .filters').isVisible()),
        "page.get_by_role('searchbox').is_visible() and (not page.locator('device-health-card .filters').is_visible())",
    );
    assert.ok(errors.length === 0, 'not errors');
});
