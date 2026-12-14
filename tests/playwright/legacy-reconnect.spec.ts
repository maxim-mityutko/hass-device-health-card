import assert from 'node:assert/strict';
import { isDeepStrictEqual as equal } from 'node:util';
import { test, browserExpression } from './support.ts';
test('original reconnect regression', async ({ page, browserName, errors }) => {
    test.skip(browserName !== 'chromium', 'Original layout suite is Chromium-specific');
    page.setDefaultTimeout(8000);
    await page.setContent('<style>ha-card{display:block}</style>');
    await page.evaluate(
        browserExpression(`() => {
      window.calls=0; window.entries=[{entry_id:'s',domain:'shelly'},{entry_id:'o',domain:'tplink_omada'}];
      window.h={connection:{},devices:{a:{name:'Rack',config_entries:['s']},b:{name:'Rack',config_entries:['o']}},entities:{'sensor.rack_temp':{device_id:'a'},'sensor.omada_temp':{device_id:'b'}},states:{'sensor.rack_temp':{state:'40',attributes:{}},'sensor.omada_temp':{state:'99',attributes:{}}},callWS:async()=>{calls++;return entries}};
      window.config={devices:{include:[{integration:'shelly'}]},columns:[{name:'Temperature',type:'number',entity:'sensor.*_temp'}]};
      window.card=document.createElement('device-health-card');card.setConfig(config);card.hass=h;document.body.append(card);
    }`),
    );
    let rows = page.locator('device-health-card tbody tr');
    let notice = page.locator('device-health-card .metadata-notice');
    await rows.getByText('40', { exact: true }).waitFor();
    assert.ok(
        equal(await rows.count(), 1) && equal(await page.evaluate('calls'), 1),
        "rows.count() == 1 and page.evaluate('calls') == 1",
    );
    await page.evaluate(
        browserExpression(
            "() => {h={...h,devices:structuredClone(h.devices),states:{...h.states,'sensor.rack_temp':{state:'41',attributes:{}}}};card.hass=h;}",
        ),
    );
    await rows.getByText('41', { exact: true }).waitFor();
    assert.ok(
        equal(await page.evaluate('calls'), 1) && !(await notice.isVisible()),
        "page.evaluate('calls') == 1 and (not notice.is_visible())",
    );
    await page.evaluate(
        browserExpression(
            "() => {h={...h,connection:{},callWS:()=>{calls++;return new Promise(resolve=>window.finish=resolve)},states:{...h.states,'sensor.rack_temp':{state:'42',attributes:{}}}};card.hass=h;}",
        ),
    );
    await notice
        .getByText('Refreshing integration metadata; using cached integration metadata.')
        .waitFor();
    assert.ok(
        (await rows.getByText('42', { exact: true }).isVisible()) && equal(await rows.count(), 1),
        "rows.get_by_text('42', exact=True).is_visible() and rows.count() == 1",
    );
    await page.evaluate('card.hass={...h,states:{...h.states}}');
    assert.deepEqual(await page.evaluate('calls'), 2);
    await page.evaluate('finish(entries)');
    await notice.waitFor({ state: 'hidden' });
    assert.ok(
        await rows.getByText('42', { exact: true }).isVisible(),
        "rows.get_by_text('42', exact=True).is_visible()",
    );
    await page.evaluate(
        browserExpression(
            '() => {h={...h,connection:{},callWS:()=>{calls++;return new Promise(()=>{})}};card.hass=h;}',
        ),
    );
    await notice
        .getByText('Integration refresh failed; using cached integration metadata.')
        .waitFor();
    assert.ok(
        equal(await rows.count(), 1) && (await rows.first().isVisible()),
        'rows.count() == 1 and rows.first.is_visible()',
    );
    await page.evaluate('card.hass=h');
    assert.deepEqual(await page.evaluate('calls'), 3);
    await page.evaluate(
        browserExpression(
            '() => {const now=Date.now;Date.now=()=>now()+6000;h={...h,callWS:async()=>{calls++;return entries}};card.hass=h;}',
        ),
    );
    await notice.waitFor({ state: 'hidden' });
    assert.ok(
        equal(await page.evaluate('calls'), 4) && (await rows.first().isVisible()),
        "page.evaluate('calls') == 4 and rows.first.is_visible()",
    );
    await page.evaluate(
        browserExpression(
            "() => {h={...h,devices:{...h.devices,c:{name:'New',config_entries:['n']}},callWS:()=>{calls++;return new Promise(resolve=>window.finish=resolve)}};card.hass=h;}",
        ),
    );
    await page.getByText('Loading integration metadata…', { exact: true }).waitFor();
    assert.ok(!(await rows.first().isVisible()), 'not rows.first.is_visible()');
    await page.evaluate('finish([...entries,{entry_id:"n",domain:"shelly"}])');
    await page.waitForFunction('card.shadowRoot.querySelectorAll("tbody tr").length===2');
    assert.ok(
        (await rows.first().isVisible()) && equal(await page.evaluate('calls'), 5),
        "rows.first.is_visible() and page.evaluate('calls') == 5",
    );
    assert.ok(errors.length === 0, 'not errors');
});
