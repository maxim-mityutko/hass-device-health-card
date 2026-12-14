import assert from 'node:assert/strict';
import { isDeepStrictEqual as equal } from 'node:util';
import { test, browserExpression } from './support.ts';
test('original multiple regression', async ({ page, browserName, errors }) => {
    test.skip(browserName !== 'chromium', 'Original layout suite is Chromium-specific');
    await page.setViewportSize({ width: 950, height: 850 });
    await page.setContent(
        '<style>body{font:14px Arial;--primary-text-color:#eee;--secondary-text-color:#aaa;--primary-color:#00a0c8}ha-card{display:block}device-health-card-editor{max-width:620px}</style>',
    );
    await page.evaluate(
        browserExpression(`() => {
      window.h={devices:{a:{name:'Rack'},b:{name:'SLZB-06'},c:{name:'No sensors'}},entities:{},states:{}};
      const add=(id,dev,state,name,attrs={},extra={})=>{h.entities[id]={device_id:dev,original_name:name,...extra};h.states[id]={entity_id:id,state,attributes:attrs};};
      add('sensor.rack_device_temperature','a','55','Device temperature',{unit_of_measurement:'°C'});
      add('sensor.core_temperature','b','85','Core Chip',{unit_of_measurement:'°C'});
      add('sensor.zigbee_temperature','b','unavailable','Zigbee Chip');
      add('sensor.disabled_temperature','b','99','Disabled',{}, {disabled_by:'user'});
      add('binary_sensor.relay_1_overcurrent','b','on','Relay 1');
      add('binary_sensor.relay_2_overcurrent','b','off','Relay 2');
      add('sensor.network_one','b','connected','Network one');add('sensor.network_two','b','unknown','Network two');
      window.cfg={devices:{include:['*']},columns:[
      {id:'temp',name:'Temperature',type:'number',match_mode:'multiple',match:['sensor.*_temperature','sensor.core_temperature'],thresholds:{warning:60,critical:80},bar:{min:0,max:100}},
      {name:'Overcurrent',type:'fault',match_mode:'multiple',entity:'binary_sensor.*_overcurrent'},
      {name:'Network',type:'value',match_mode:'multiple',entity:'sensor.network_*'}]};
      window.card=document.createElement('device-health-card');card.setConfig(cfg);card.hass=h;document.body.append(card);card.addEventListener('hass-more-info',e=>window.clicked=e.detail.entityId);
    }`),
    );
    let rows = page.locator('device-health-card tbody tr');
    let slzb = rows.filter({ hasText: 'SLZB-06' });
    assert.deepEqual(await rows.count(), 3);
    assert.deepEqual(await slzb.locator('.multi-values').count(), 3);
    assert.deepEqual(await slzb.locator('td').nth(1).locator('.reading').count(), 2);
    assert.deepEqual(
        (await slzb.locator('td').nth(1).locator('.reading-label').allInnerTexts()).map((s) =>
            s.trim(),
        ),
        ['Core Chip', 'Zigbee Chip'],
    );
    assert.deepEqual(
        (await slzb.locator('td').nth(2).locator('.value').allInnerTexts()).map((s) => s.trim()),
        ['Fault', 'OK'],
    );
    assert.deepEqual(
        (await slzb.locator('td').nth(3).locator('.value').allInnerTexts()).map((s) => s.trim()),
        ['connected', 'Unknown'],
    );
    assert.deepEqual(await rows.filter({ hasText: 'Rack' }).locator('.multi-values').count(), 0);
    assert.deepEqual(
        await rows.filter({ hasText: 'No sensors' }).locator('.value.missing').count(),
        3,
    );
    for (const name of ['Issues', 'Critical', 'Unknown']) {
        await page.getByRole('button', { name: String(name) + ' (1)' }).click();
        assert.ok(
            equal(await rows.count(), 1) &&
                (await rows.first().innerText()).trim().includes('SLZB-06'),
            "rows.count() == 1 and 'SLZB-06' in rows.first.inner_text()",
        );
    }
    await page.getByRole('button', { name: 'All (3)' }).click();
    await page.getByRole('button', { name: 'Temperature', exact: true }).click();
    assert.ok(
        (await rows.first().innerText()).trim().includes('Rack'),
        "'Rack' in rows.first.inner_text()",
    );
    await page.getByRole('button', { name: 'Temperature ↑', exact: true }).click();
    assert.ok(
        (await rows.first().innerText()).trim().includes('SLZB-06'),
        "'SLZB-06' in rows.first.inner_text()",
    );
    await page.evaluate("cfg.columns.forEach(c=>c.multi_layout='vertical');card.setConfig(cfg)");
    assert.deepEqual(await slzb.locator('.multi-values.vertical').count(), 3);
    for (const [index, expected] of [
        [1, ['85 °C', 'Unavailable']],
        [2, ['Fault', 'OK']],
        [3, ['connected', 'Unknown']],
    ]) {
        let group = slzb.locator('td').nth(index).locator('.multi-values.vertical');
        assert.deepEqual(
            (await group.locator('.value').allInnerTexts()).map((s) => s.trim()),
            expected,
        );
        assert.deepEqual(
            await group.evaluate(browserExpression('e=>getComputedStyle(e).flexDirection')),
            'column',
        );
        for (const width of [950, 390]) {
            await page.setViewportSize({ width: width, height: 850 });
            let [first, second] = await Promise.all(
                (await group.locator('.reading').all()).map(async (r) => await r.boundingBox()),
            );
            assert.ok(
                first['y'] + first['height'] <= second['y'],
                "first['y'] + first['height'] <= second['y']",
            );
            assert.ok(Math.abs(first['x'] - second['x']) < 1, "abs(first['x'] - second['x']) < 1");
        }
    }
    await page.setViewportSize({ width: 950, height: 850 });
    assert.deepEqual(await rows.filter({ hasText: 'Rack' }).locator('.multi-values').count(), 0);
    assert.deepEqual(
        await rows.filter({ hasText: 'No sensors' }).locator('.value.missing').count(),
        3,
    );
    for (const name of ['Issues', 'Critical', 'Unknown']) {
        await page.getByRole('button', { name: String(name) + ' (1)' }).click();
        assert.ok(
            equal(await rows.count(), 1) &&
                (await rows.first().innerText()).trim().includes('SLZB-06'),
            "rows.count() == 1 and 'SLZB-06' in rows.first.inner_text()",
        );
    }
    await page.getByRole('button', { name: 'All (3)' }).click();
    await slzb.locator('td').nth(1).locator('.reading .value').nth(1).click();
    assert.deepEqual(await page.evaluate('clicked'), 'sensor.zigbee_temperature');
    await page.evaluate("cfg.columns.forEach(c=>c.multi_layout='expandable');card.setConfig(cfg)");
    assert.deepEqual(await slzb.locator('.expand-toggle').count(), 3);
    assert.deepEqual(
        (await slzb.locator('td').nth(1).locator('.expandable-main .value').innerText()).trim(),
        '85 °C',
    );
    assert.deepEqual(
        (await slzb.locator('td').nth(2).locator('.expandable-main .value').innerText()).trim(),
        'Fault',
    );
    assert.deepEqual(
        (await slzb.locator('td').nth(3).locator('.expandable-main .value').innerText()).trim(),
        'Unknown',
    );
    assert.ok(
        !(await slzb.locator('td').nth(1).locator('.expanded-readings').isVisible()),
        "not slzb.locator('td').nth(1).locator('.expanded-readings').is_visible()",
    );
    assert.deepEqual(await page.getByRole('button', { name: 'Unknown (1)' }).count(), 1);
    let toggle = slzb.locator('td').nth(1).locator('.expand-toggle');
    await toggle.click();
    assert.deepEqual(await toggle.getAttribute('aria-expanded'), 'true');
    await slzb.locator('td').nth(1).locator('.expanded-readings .value').click();
    assert.deepEqual(await page.evaluate('clicked'), 'sensor.zigbee_temperature');
    await page.evaluate(
        "h={...h,states:{...h.states,'sensor.zigbee_temperature':{state:'64',attributes:{unit_of_measurement:'°C'}}}};card.hass=h",
    );
    assert.ok(
        equal(await toggle.getAttribute('aria-expanded'), 'true') &&
            equal(
                (
                    await slzb.locator('td').nth(1).locator('.expanded-readings .value').innerText()
                ).trim(),
                '64 °C',
            ),
        "toggle.get_attribute('aria-expanded') == 'true' and slzb.locator('td').nth(1).locator('.expanded-readings .value').inner_text() == '64 °C'",
    );
    await toggle.click();
    assert.deepEqual(await toggle.getAttribute('aria-expanded'), 'false');
    await page.getByRole('searchbox').fill('zigbee_temperature');
    assert.deepEqual(await rows.count(), 1);
    await page.getByRole('searchbox').fill('');
    await page.evaluate('card.setConfig({...cfg,columns:[{...cfg.columns[0],required:true}]})');
    assert.deepEqual(
        (await rows.filter({ hasText: 'No sensors' }).locator('.value.unknown').innerText()).trim(),
        'Missing',
    );
    await page.evaluate(
        "card.setConfig({...cfg,columns:[{...cfg.columns[0],match_mode:'single'}]})",
    );
    assert.ok(
        (await slzb.innerText()).trim().includes('Ambiguous'),
        "'Ambiguous' in slzb.inner_text()",
    );
    for (const key of ['match_mode', 'multi_layout']) {
        assert.ok(
            await page.evaluate(
                browserExpression(
                    "key=>{try{card.setConfig({...cfg,columns:[{...cfg.columns[0],[key]:'bad'}]});return false;}catch{return true;}}",
                ),
                key,
            ),
            'page.evaluate("key=>{try{card.setConfig({...cfg,columns:[{...cfg.columns[0],[key]:\'bad\'}]});return false;}catch{return true;}}", key)',
        );
    }
    await page.evaluate(
        browserExpression(
            "()=>{window.editor=customElements.get('device-health-card').getConfigElement();window.changes=[];editor.setConfig(cfg);editor.hass=h;document.body.append(editor);editor.addEventListener('config-changed',e=>{changes.push(e.detail.config);editor.setConfig(e.detail.config);});}",
        ),
    );
    let ed = page.locator('device-health-card-editor');
    await ed.getByText('Columns', { exact: true }).click();
    await ed.getByText('Column 1 · Temperature', { exact: true }).click();
    assert.deepEqual(await ed.getByLabel('Match mode').first().inputValue(), 'multiple');
    assert.deepEqual(
        await ed.getByLabel('Multiple entity layout').first().inputValue(),
        'expandable',
    );
    assert.deepEqual(
        await ed.getByText('2/3 devices matched; 3 matching entities.', { exact: true }).count(),
        1,
    );
    await ed.getByLabel('Multiple entity layout').first().selectOption('vertical');
    assert.deepEqual(await page.evaluate('changes.at(-1).columns[0].multi_layout'), 'vertical');
    assert.deepEqual(
        await ed.getByLabel('Multiple entity layout').first().inputValue(),
        'vertical',
    );
    await ed.getByLabel('Multiple entity layout').first().selectOption('horizontal');
    assert.deepEqual(await page.evaluate('changes.at(-1).columns[0].multi_layout'), 'horizontal');
    await ed.getByLabel('Match mode').first().selectOption('single');
    assert.ok(
        !(await ed.getByLabel('Multiple entity layout').first().isVisible()),
        "not ed.get_by_label('Multiple entity layout').first.is_visible()",
    );
    await ed.getByLabel('Match mode').first().selectOption('multiple');
    assert.deepEqual(
        await ed.getByLabel('Multiple entity layout').first().inputValue(),
        'horizontal',
    );
    assert.ok(errors.length === 0, 'not errors');
});
