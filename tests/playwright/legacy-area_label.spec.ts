import assert from 'node:assert/strict';
import { isDeepStrictEqual as equal } from 'node:util';
import { test, browserExpression } from './support.ts';
test('original area_label regression', async ({ page, browserName, errors }) => {
    test.skip(browserName !== 'chromium', 'Original layout suite is Chromium-specific');
    await page.setViewportSize({ width: 950, height: 900 });
    await page.setContent(
        '<style>ha-card{display:block}device-health-card-editor{max-width:620px}</style>',
    );
    await page.evaluate(
        browserExpression(`() => {
      window.h={areas:{study:{name:'Study'},living:{name:'Living Room'},unused:{name:'Unused Area'}},labels:{infra:{name:'Infrastructure'},monitor:{name:'Monitor Health'},unused_label:{name:'Unused Label'}},devices:{a:{name:'Rack',area_id:'study',labels:['infra']},b:{name:'Shutter',area_id:'living',labels:['monitor']},c:{name:'Other',area_id:'study',labels:['monitor']}},entities:{},states:{}};
      window.initial={type:'custom:device-health-card',devices:{include:[{area:'Study',label:'Infrastructure'}],exclude:[{label:'unused_label'}]},columns:[{name:'Temperature',entity:'sensor.*_temperature'}]};
      window.editor=document.createElement('device-health-card-editor');window.card=document.createElement('device-health-card');window.changes=[];
      editor.setConfig(initial);editor.hass=h;card.setConfig(initial);card.hass=h;document.body.append(editor,card);
      editor.addEventListener('config-changed',e=>{changes.push(e.detail.config);card.setConfig(e.detail.config);editor.setConfig(e.detail.config);});
    }`),
    );
    let ed = page.locator('device-health-card-editor');
    let rows = page.locator('device-health-card tbody tr');
    await ed.getByText('Devices', { exact: true }).click();
    await ed.getByText('Include devices', { exact: true }).click();
    let rule = ed.locator('.rule').first();
    let area = rule.getByLabel('Area', { exact: true });
    let label = rule.getByLabel('Label', { exact: true });
    assert.ok(
        equal(await area.inputValue(), 'study') && equal(await label.inputValue(), 'infra'),
        "area.input_value() == 'study' and label.input_value() == 'infra'",
    );
    assert.ok(
        equal(await rows.count(), 1) && (await rows.first().innerText()).trim().includes('Rack'),
        "rows.count() == 1 and 'Rack' in rows.first.inner_text()",
    );
    assert.deepEqual(await area.locator('option').allTextContents(), [
        'Select area…',
        'Living Room',
        'Study',
        'Unused Area',
        'Custom pattern…',
    ]);
    assert.ok(
        (await label.locator('option').allTextContents()).includes('Unused Label'),
        "'Unused Label' in label.locator('option').all_text_contents()",
    );
    await label.selectOption('monitor');
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.include[0]'), {
        area: 'Study',
        label: 'monitor',
    });
    assert.ok(
        equal(await rows.count(), 1) && (await rows.first().innerText()).trim().includes('Other'),
        "rows.count() == 1 and 'Other' in rows.first.inner_text()",
    );
    await area.selectOption('living');
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.include[0].area'), 'living');
    assert.ok(
        equal(await rows.count(), 1) && (await rows.first().innerText()).trim().includes('Shutter'),
        "rows.count() == 1 and 'Shutter' in rows.first.inner_text()",
    );
    await rule.getByRole('button', { name: '+ Add match field' }).click();
    await rule.getByLabel('Match field').last().selectOption('area');
    await rule.getByLabel('Area', { exact: true }).last().selectOption('study');
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.include[0].area'), [
        'living',
        'study',
    ]);
    assert.deepEqual(await rows.count(), 2);
    await rule.getByLabel('Area', { exact: true }).last().selectOption(':custom:');
    let custom = rule.getByLabel('Custom area pattern').last();
    assert.ok(await custom.isVisible(), 'custom.is_visible()');
    await custom.fill('Stu*');
    await custom.press('Tab');
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.include[0].area'), [
        'living',
        'Stu*',
    ]);
    assert.deepEqual(await rows.count(), 2);
    await ed.getByText('Exclude devices', { exact: true }).click();
    let exclude = ed.locator('.rule').nth(1);
    await exclude.getByLabel('Label', { exact: true }).selectOption('monitor');
    assert.deepEqual(await rows.count(), 0);
    await exclude.getByLabel('Label', { exact: true }).selectOption(':custom:');
    let custom_label = exclude.getByLabel('Custom label pattern');
    await custom_label.fill('Inf*');
    await custom_label.press('Tab');
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.exclude[0].label'), 'Inf*');
    assert.deepEqual(await rows.count(), 2);
    await page.evaluate(
        'editor.setConfig({...changes.at(-1),title:"Reloaded"});editor.hass={...h,areas:undefined,labels:undefined}',
    );
    assert.deepEqual(
        await rule.getByLabel('Area', { exact: true }).first().inputValue(),
        ':custom:',
    );
    assert.deepEqual(await rule.getByLabel('Custom area pattern').first().inputValue(), 'living');
    assert.deepEqual(await exclude.getByLabel('Custom label pattern').inputValue(), 'Inf*');
    assert.ok(errors.length === 0, 'not errors');
});
