import assert from 'node:assert/strict';
import { isDeepStrictEqual as equal } from 'node:util';
import { test, browserExpression } from './support.ts';
test('original editor regression', async ({ page, browserName, errors }) => {
    test.skip(browserName !== 'chromium', 'Original layout suite is Chromium-specific');
    await page.setViewportSize({ width: 950, height: 850 });
    await page.setContent(
        '<style>body{margin:24px;background:#111;color:#eee;font:14px Arial;--primary-text-color:#eee;--secondary-text-color:#aaa;--divider-color:#444;--primary-color:#00a0c8;--card-background-color:#222;--secondary-background-color:#191919}device-health-card-editor{max-width:620px}ha-card{display:block}</style>',
    );
    await page.evaluate(
        browserExpression(`() => {
      const Card=customElements.get('device-health-card');
      window.initial={type:'custom:device-health-card',title:'Device Health',devices:{include:[{manufacturer:'Shelly'}]},columns:[{name:'Temperature',entity:'sensor.*_temperature',type:'number'},{name:'Overheat',entity:'binary_sensor.*_overheat',type:'fault'}],sort:{by:'column_0',direction:'desc'},visibility:[{condition:'user',users:['test']}]};
      window.h={devices:{a:{name:'Rack',manufacturer:'Shelly'},b:{name:'Shutter',manufacturer:'Shelly'},c:{name:'Other',manufacturer:'Other'}},entities:{'sensor.rack_temperature':{device_id:'a',original_name:'Temperature'},'sensor.shutter_temperature':{device_id:'b',original_name:'Temperature'},'binary_sensor.rack_overheat':{device_id:'a',original_name:'Overheat'},'sensor.other_temp':{device_id:'c',original_name:'Core Chip'}},states:{'sensor.rack_temperature':{state:'55',attributes:{}},'sensor.shutter_temperature':{state:'40',attributes:{}},'binary_sensor.rack_overheat':{state:'off',attributes:{}},'sensor.other_temp':{state:'30',attributes:{}}}};
      window.editor=Card.getConfigElement();window.card=document.createElement('device-health-card');window.changes=[];
      editor.setConfig(initial);editor.hass=h;card.setConfig(initial);card.hass=h;document.body.append(editor,card);
      editor.addEventListener('config-changed',e=>{changes.push(e.detail.config);card.setConfig(e.detail.config);editor.setConfig(e.detail.config);});
    }`),
    );
    let ed = page.locator('device-health-card-editor');
    assert.deepEqual(await ed.getByText('2 matching devices: Rack, Shutter').count(), 1);
    assert.deepEqual(await ed.getByText('2/2 devices matched; 0 ambiguous.').count(), 1);
    assert.deepEqual(await ed.locator('details[open]').count(), 0);
    await ed.getByText('General', { exact: true }).click();
    let title = ed.getByLabel('Title', { exact: true });
    await ed.getByLabel('Default filter').selectOption('critical');
    assert.deepEqual(await page.evaluate('changes.at(-1).default_filter'), 'critical');
    assert.deepEqual(
        (await page.locator('device-health-card .filter[aria-pressed=true]').innerText()).trim(),
        'Critical (0)',
    );
    assert.deepEqual(
        (await ed.getByLabel('Default filter').locator('option[value=all]').innerText()).trim(),
        'None',
    );
    await ed.getByLabel('Default filter').selectOption('all');
    assert.deepEqual(await page.locator('device-health-card tbody tr').count(), 2);
    assert.ok(
        equal(
            (await title.boundingBox())['height'],
            (await ed.getByLabel('Default filter').boundingBox())['height'],
        ) && equal((await ed.getByLabel('Default filter').boundingBox())['height'], 30),
        "title.bounding_box()['height'] == ed.get_by_label('Default filter').bounding_box()['height'] == 30",
    );
    await title.fill('Diagnostics');
    await title.press('Tab');
    assert.deepEqual(await page.evaluate('changes.at(-1).title'), 'Diagnostics');
    await title.fill('Device Health');
    await title.press('Tab');
    assert.deepEqual(await page.evaluate('changes.at(-1).title'), 'Device Health');
    assert.deepEqual(await page.evaluate('changes.at(-1).visibility[0].users[0]'), 'test');
    await ed.getByText('Devices', { exact: true }).click();
    await ed.getByText('Include devices', { exact: true }).click();
    let picker = ed.getByLabel('Select an existing device').first();
    let add_rule = ed.getByRole('button', { name: '+ Add wildcard / rule', exact: true }).first();
    assert.ok(
        (await picker.boundingBox())['y'] + (await picker.boundingBox())['height'] <
            (await add_rule.boundingBox())['y'],
        "picker.bounding_box()['y'] + picker.bounding_box()['height'] < add_rule.bounding_box()['y']",
    );
    assert.ok(
        equal((await picker.boundingBox())['height'], (await add_rule.boundingBox())['height']) &&
            equal((await add_rule.boundingBox())['height'], 30),
        "picker.bounding_box()['height'] == add_rule.bounding_box()['height'] == 30",
    );
    await picker.fill('Other');
    await ed
        .locator('.picker-results')
        .first()
        .getByRole('button', { name: 'Other Integration unknown' })
        .click();
    assert.deepEqual(await ed.getByText('3 matching devices: Rack, Shutter, Other').count(), 1);
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.include[1].id'), 'c');
    await ed.getByText('Exclude devices', { exact: true }).click();
    await ed.getByRole('button', { name: '+ Add wildcard / rule', exact: true }).last().click();
    assert.ok(await ed.getByRole('alert').isVisible(), "ed.get_by_role('alert').is_visible()");
    let devices = ed.locator('section').nth(1);
    let t = devices.getByLabel('Pattern').last();
    await t.fill('Shut*');
    await t.press('Tab');
    assert.ok(
        !(await ed.getByRole('alert').isVisible()),
        "not ed.get_by_role('alert').is_visible()",
    );
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.exclude[0].name'), 'Shut*');
    assert.deepEqual(await ed.getByText('2 matching devices: Rack, Other').count(), 1);
    let rule = devices.locator('.rule').first();
    await rule.getByRole('button', { name: '+ Add match field' }).click();
    await rule.getByLabel('Match field').last().selectOption('name');
    t = rule.getByLabel('Pattern').last();
    await t.fill('Rack');
    await t.press('Tab');
    await rule.getByRole('button', { name: '+ Add match field' }).click();
    assert.deepEqual(await rule.getByLabel('Match field').last().inputValue(), 'name');
    t = rule.getByLabel('Pattern').last();
    await t.fill('Shutter');
    await t.press('Tab');
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.include[0].name'), [
        'Rack',
        'Shutter',
    ]);
    assert.deepEqual(
        await page.evaluate('changes.at(-1).devices.include[0].manufacturer'),
        'Shelly',
    );
    assert.deepEqual(await rule.getByLabel('Pattern').count(), 3);
    assert.deepEqual(await ed.getByText('2 matching devices: Rack, Other').count(), 1);
    await page.evaluate('editor.setConfig({...changes.at(-1),title:"Reloaded"})');
    assert.deepEqual(await rule.getByLabel('Pattern').count(), 3);
    assert.deepEqual(await rule.getByLabel('Pattern').nth(1).inputValue(), 'Rack');
    assert.deepEqual(await rule.getByLabel('Pattern').nth(2).inputValue(), 'Shutter');
    await rule.getByRole('button', { name: 'Remove field' }).nth(2).click();
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.include[0].name'), 'Rack');
    assert.deepEqual(await rule.getByLabel('Pattern').count(), 2);
    await ed.getByText('Columns', { exact: true }).click();
    let col = ed.locator('.column').first();
    await col.locator('summary').click();
    for (const width of [950, 390]) {
        await page.setViewportSize({ width: width, height: 850 });
        let name_box = await col.getByLabel('Column name').boundingBox();
        let type_box = await col.getByLabel('Display type').boundingBox();
        assert.ok(
            Math.abs(name_box['y'] - type_box['y']) < 1,
            "abs(name_box['y'] - type_box['y']) < 1",
        );
        assert.ok(
            name_box['x'] + name_box['width'] <= type_box['x'],
            "name_box['x'] + name_box['width'] <= type_box['x']",
        );
        assert.ok(
            Math.abs(name_box['width'] - type_box['width']) < 1,
            "abs(name_box['width'] - type_box['width']) < 1",
        );
    }
    await page.setViewportSize({ width: 950, height: 850 });
    await col.getByLabel('Color by warning / critical thresholds').check();
    assert.ok(await ed.getByRole('alert').isVisible(), "ed.get_by_role('alert').is_visible()");
    let n = await page.evaluate('changes.length');
    let w = col.getByLabel('Warning ≥');
    await w.fill('60');
    await w.press('Tab');
    assert.deepEqual(await page.evaluate('changes.length'), n);
    let c = col.getByLabel('Critical ≥');
    await c.fill('80');
    await c.press('Tab');
    assert.deepEqual(await page.evaluate('changes.at(-1).columns[0].thresholds'), {
        warning: 60,
        critical: 80,
    });
    await col.getByLabel('Show progress bar').check();
    assert.deepEqual(await page.evaluate('changes.at(-1).columns[0].bar'), { min: 0, max: 100 });
    await col.getByRole('button', { name: '↓ Move down' }).click();
    assert.deepEqual(await page.evaluate('changes.at(-1).columns.map(c=>c.id)'), [
        'column_1',
        'column_0',
    ]);
    assert.deepEqual(await page.evaluate('changes.at(-1).sort.by'), 'column_0');
    col = ed.locator('.column').last();
    assert.deepEqual(await ed.getByLabel('Column ID (sorting)').count(), 0);
    await col.getByLabel('Column name').fill('Renamed temperature');
    await col.getByLabel('Column name').press('Tab');
    assert.deepEqual(await page.evaluate('changes.at(-1).sort.by'), 'column_0');
    assert.deepEqual(await page.evaluate('changes.at(-1).columns.at(-1).id'), 'column_0');
    await ed.getByRole('button', { name: '+ Add column' }).click();
    assert.ok(await ed.getByRole('alert').isVisible(), "ed.get_by_role('alert').is_visible()");
    let newColumn = ed.locator('.column').last();
    let sample = newColumn.getByLabel('Add rule from an existing entity');
    await sample.fill('Core Chip');
    assert.deepEqual(await newColumn.locator('.picker-results').getByRole('button').count(), 2);
    await newColumn
        .locator('.picker-results')
        .getByRole('button', { name: 'Core Chip (match by name)' })
        .click();
    assert.ok(
        !(await ed.getByRole('alert').isVisible()),
        "not ed.get_by_role('alert').is_visible()",
    );
    assert.deepEqual(await page.evaluate('changes.at(-1).columns.at(-1).match'), [
        { name: 'Core Chip', domain: 'sensor' },
    ]);
    await newColumn.getByLabel('Column name').fill('Core');
    await newColumn.getByLabel('Column name').press('Tab');
    assert.deepEqual(await page.evaluate('changes.at(-1).columns.at(-1).name'), 'Core');
    assert.deepEqual(await page.evaluate('changes.at(-1).columns.map(c=>c.id)'), [
        'column_1',
        'column_0',
        'column_2',
    ]);
    await newColumn.getByRole('button', { name: '+ Add matching rule' }).click();
    t = newColumn.getByLabel('Pattern').last();
    await t.fill('sensor.*_core');
    await t.press('Tab');
    assert.deepEqual(
        await page.evaluate('changes.at(-1).columns.at(-1).match[1].entity'),
        'sensor.*_core',
    );
    await newColumn.locator('.rule').last().getByRole('button', { name: '↑', exact: true }).click();
    assert.deepEqual(
        await page.evaluate('changes.at(-1).columns.at(-1).match[0].entity'),
        'sensor.*_core',
    );
    await newColumn.getByRole('button', { name: 'Remove', exact: true }).click();
    assert.deepEqual(await ed.locator('.column').count(), 2);
    await ed.getByLabel('Show device count').uncheck();
    assert.ok(
        (await page.evaluate('changes.at(-1).show_summary')) === false,
        "page.evaluate('changes.at(-1).show_summary') is False",
    );
    await ed.getByLabel('Show filters', { exact: true }).uncheck();
    assert.ok(
        (await page.evaluate('changes.at(-1).show_filters')) === false,
        "page.evaluate('changes.at(-1).show_filters') is False",
    );
    await ed.getByLabel('Show search', { exact: true }).uncheck();
    assert.ok(
        (await page.evaluate('changes.at(-1).show_search')) === false,
        "page.evaluate('changes.at(-1).show_search') is False",
    );
    await ed.getByLabel('Show filters', { exact: true }).check();
    assert.ok(
        (await page.locator('device-health-card .filters').isVisible()) &&
            !(await page.locator('device-health-card .search').isVisible()),
        "page.locator('device-health-card .filters').is_visible() and (not page.locator('device-health-card .search').is_visible())",
    );
    await ed.getByLabel('Show header', { exact: true }).uncheck();
    assert.ok(
        !(await page.locator('device-health-card .header').isVisible()),
        "not page.locator('device-health-card .header').is_visible()",
    );
    await ed.getByLabel('Show device count').check();
    assert.ok(
        (await page.locator('device-health-card .summary').isVisible()) &&
            !(await page.locator('device-health-card .heading').isVisible()),
        "page.locator('device-health-card .summary').is_visible() and (not page.locator('device-health-card .heading').is_visible())",
    );
    await ed.getByLabel('Show filters', { exact: true }).uncheck();
    await ed.getByLabel('Default filter').selectOption('critical');
    assert.deepEqual(await page.locator('device-health-card tbody tr').count(), 0);
    title = ed.getByLabel('Title', { exact: true });
    await title.focus();
    await title.fill('Uncommitted');
    await page.evaluate('editor.hass={...h,states:{...h.states}}');
    assert.deepEqual(await title.inputValue(), 'Uncommitted');
    assert.ok(
        await title.evaluate(browserExpression('(node)=>node.getRootNode().activeElement===node')),
        "title.evaluate('(node)=>node.getRootNode().activeElement===node')",
    );
    await page.evaluate('editor.setConfig({...initial,show_controls:false})');
    assert.ok(
        !(await ed.getByLabel('Show search', { exact: true }).isChecked()),
        "not ed.get_by_label('Show search', exact=True).is_checked()",
    );
    assert.ok(
        !(await ed.getByLabel('Show filters', { exact: true }).isChecked()),
        "not ed.get_by_label('Show filters', exact=True).is_checked()",
    );
    await ed.getByLabel('Show filters', { exact: true }).check();
    assert.ok(
        await page.evaluate(
            'changes.at(-1).show_filters && changes.at(-1).show_search===false && !("show_controls" in changes.at(-1))',
        ),
        'page.evaluate(\'changes.at(-1).show_filters && changes.at(-1).show_search===false && !("show_controls" in changes.at(-1))\')',
    );
    assert.ok(errors.length === 0, 'not errors');
});
