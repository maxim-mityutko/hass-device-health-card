import assert from 'node:assert/strict';
import { isDeepStrictEqual as equal } from 'node:util';
import { test, browserExpression } from './support.ts';
test('original integrations regression', async ({ page, browserName, errors }) => {
    test.skip(browserName !== 'chromium', 'Original layout suite is Chromium-specific');
    await page.setViewportSize({ width: 950, height: 850 });
    page.setDefaultTimeout(3000);
    await page.setContent(
        '<style>device-health-card-editor{max-width:620px}ha-card{display:block}</style>',
    );
    await page.evaluate(
        browserExpression(`() => {
      window.calls=[];window.changes=[];
      window.h={connection:{},devices:{a:{name:'Factory name',name_by_user:'Server Rack',manufacturer:'Shelly',config_entries:['shelly-entry'],area_id:'study'},b:{name:'Server Rack',manufacturer:'Shelly',config_entries:['omada-entry'],area_id:'study'},c:{name:'Other',manufacturer:'Shelly',config_entries:['shelly-entry']}},entities:{'sensor.rack_temp':{device_id:'a'},'device_tracker.rack':{device_id:'b'},'sensor.other_temp':{device_id:'c'}},states:{'sensor.rack_temp':{state:'58.6',attributes:{}},'device_tracker.rack':{state:'home',attributes:{}},'sensor.other_temp':{state:'45',attributes:{}}},areas:{study:{name:'Study'}},callWS:async req=>{calls.push(req);return [{entry_id:'shelly-entry',domain:'shelly'},{entry_id:'omada-entry',domain:'tplink_omada'}]}};
      window.config={devices:{include:[{manufacturer:'Shelly',integration:'shelly'}]},columns:[{name:'Temperature',entity:'sensor.*_temp',type:'number'}]};
      window.card=document.createElement('device-health-card');window.editor=document.createElement('device-health-card-editor');card.setConfig(config);editor.setConfig(config);card.hass=h;editor.hass=h;document.body.append(card,editor);
      editor.addEventListener('config-changed',e=>{changes.push(e.detail.config);card.setConfig(e.detail.config);editor.setConfig(e.detail.config)});
    }`),
    );
    let rows = page.locator('device-health-card tbody tr');
    await rows.filter({ hasText: 'Server Rack' }).waitFor();
    assert.ok(
        equal(await rows.count(), 2) &&
            equal(await rows.filter({ hasText: 'Server Rack' }).count(), 1),
        "rows.count() == 2 and rows.filter(has_text='Server Rack').count() == 1",
    );
    assert.deepEqual(await page.evaluate('calls'), [{ type: 'config_entries/get' }]);
    let ed = page.locator('device-health-card-editor');
    assert.deepEqual(await ed.locator('details[open]').count(), 0);
    await ed.getByText('Devices', { exact: true }).click();
    await ed.getByText('Include devices', { exact: true }).click();
    let picker = ed.getByLabel('Select an existing device').first();
    await picker.fill('Server Rack');
    let results = ed.locator('.picker-results').first();
    assert.deepEqual(await results.getByRole('button').count(), 2);
    assert.deepEqual(
        await results.getByText('Shelly (shelly) · Study', { exact: true }).count(),
        1,
    );
    assert.deepEqual(
        await results.getByText('TP-Link Omada (tplink_omada) · Study', { exact: true }).count(),
        1,
    );
    await picker.fill('Server Rack TP-Link');
    assert.deepEqual(await results.getByRole('button').count(), 1);
    await results.getByRole('button').click();
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.include[1]'), { id: 'b' });
    assert.deepEqual(await ed.getByRole('heading', { name: 'Server Rack' }).count(), 1);
    assert.ok(
        await ed.getByText('TP-Link Omada (tplink_omada) · Study', { exact: true }).isVisible(),
        "ed.get_by_text('TP-Link Omada (tplink_omada) · Study', exact=True).is_visible()",
    );
    assert.deepEqual(await rows.filter({ hasText: 'Server Rack' }).count(), 2);
    assert.deepEqual(await ed.locator('details[open]').count(), 2);
    await ed.getByRole('button', { name: 'Remove device' }).click();
    assert.deepEqual(await rows.filter({ hasText: 'Server Rack' }).count(), 1);
    assert.deepEqual(await ed.getByLabel('Integration', { exact: true }).inputValue(), 'shelly');
    assert.deepEqual(await ed.locator('.rule-field').nth(1).locator('input').count(), 0);
    assert.ok(
        !(await ed.getByLabel('Custom integration pattern').isVisible()),
        "not ed.get_by_label('Custom integration pattern').is_visible()",
    );
    await ed.getByLabel('Integration', { exact: true }).selectOption('tplink_omada');
    assert.deepEqual(
        await page.evaluate('changes.at(-1).devices.include[0].integration'),
        'tplink_omada',
    );
    assert.ok(
        equal(await rows.count(), 1) &&
            (await rows.first().innerText()).trim().includes('Server Rack'),
        "rows.count() == 1 and 'Server Rack' in rows.first.inner_text()",
    );
    let rule = ed.locator('.rule').first();
    await rule.getByRole('button', { name: '+ Add match field' }).click();
    assert.deepEqual(await rule.getByLabel('Match field').last().inputValue(), 'integration');
    await rule.getByLabel('Integration', { exact: true }).last().selectOption('shelly');
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.include[0].integration'), [
        'tplink_omada',
        'shelly',
    ]);
    assert.deepEqual(await rows.count(), 3);
    await rule.getByRole('button', { name: 'Remove field' }).nth(1).click();
    assert.deepEqual(
        await page.evaluate('changes.at(-1).devices.include[0].integration'),
        'shelly',
    );
    assert.deepEqual(await rows.count(), 2);
    await rule.getByLabel('Integration', { exact: true }).selectOption(':custom:');
    let custom = rule.getByLabel('Custom integration pattern');
    assert.ok(await custom.isVisible(), 'custom.is_visible()');
    await custom.fill('shel*');
    await custom.press('Tab');
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.include[0].integration'), 'shel*');
    assert.deepEqual(await rows.count(), 2);
    await page.evaluate('editor.setConfig({...changes.at(-1),title:"Reloaded"})');
    assert.deepEqual(
        await rule.getByLabel('Integration', { exact: true }).inputValue(),
        ':custom:',
    );
    assert.deepEqual(await rule.getByLabel('Custom integration pattern').inputValue(), 'shel*');
    await rule.getByLabel('Integration', { exact: true }).selectOption('shelly');
    assert.ok(
        !(await rule.getByLabel('Custom integration pattern').isVisible()),
        "not rule.get_by_label('Custom integration pattern').is_visible()",
    );
    assert.deepEqual(
        await page.evaluate('changes.at(-1).devices.include[0].integration'),
        'shelly',
    );
    await ed.getByText('Columns', { exact: true }).click();
    assert.ok(
        !(await ed.locator('.column').evaluate(browserExpression('(n)=>n.open'))),
        "not ed.locator('.column').evaluate('(n)=>n.open')",
    );
    await ed.locator('.column summary').click();
    await ed.getByLabel('Show progress bar').check();
    assert.ok(
        await ed.locator('.column').evaluate(browserExpression('(n)=>n.open')),
        "ed.locator('.column').evaluate('(n)=>n.open')",
    );
    await page.evaluate(
        'card.hass={...h,states:{...h.states}};editor.hass={...h,states:{...h.states}}',
    );
    assert.deepEqual(await page.evaluate('calls.length'), 1);
    await page.evaluate('card.hass={...h,connection:{},callWS:async()=>{throw Error("denied")}}');
    await page
        .getByText('Integration refresh failed; using cached integration metadata.')
        .waitFor();
    assert.deepEqual(await rows.count(), 2);
    await page.evaluate(
        browserExpression(
            "() => {const fresh=document.createElement('device-health-card');fresh.setConfig(config);fresh.hass={...h,connection:{},callWS:async()=>{throw Error('denied')}};document.body.append(fresh)}",
        ),
    );
    await page
        .getByText(
            'Integration metadata unavailable. Check Home Assistant permissions or reload the dashboard.',
        )
        .waitFor();
    assert.ok(errors.length === 0, 'not errors');
});
