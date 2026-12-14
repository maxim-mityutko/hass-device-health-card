import assert from 'node:assert/strict';
import { test, browserExpression } from './support.ts';
test('original picker_layout regression', async ({ page, browserName, errors }) => {
    test.skip(browserName !== 'chromium', 'Original layout suite is Chromium-specific');
    await page.setViewportSize({ width: 950, height: 850 });
    await page.setContent(
        '<style>body{font:14px Arial;margin:12px;--primary-text-color:#eee;--secondary-text-color:#aaa;--divider-color:#444;--primary-color:#00a0c8;--card-background-color:#222}device-health-card-editor{max-width:620px}</style>',
    );
    await page.evaluate(
        browserExpression(`() => {
      const devices={},entities={},states={};
      for(let i=0;i<35;i++){
        const id='d'+i, name='Device '+String(i).padStart(2,'0'), entity='sensor.'+id+'_temperature_'+ 'verylongunbrokenidentifier'.repeat(4);
        devices[id]={name,manufacturer:'Shelly',model:'Long model name for testing wrapping and secondary text',area_id:'room'};
        entities[entity]={device_id:id,original_name:'Temperature',platform:'shelly'};
        states[entity]={state:'42',attributes:{}};
      }
      window.editor=document.createElement('device-health-card-editor');window.changes=[];
      editor.setConfig({devices:{include:[{name:'Device *'}]},columns:[{name:'Temperature',entity:'sensor.*',type:'number'}]});
      editor.hass={devices,entities,states,areas:{room:{name:'A rather long location name'}}};
      document.body.append(editor);editor.addEventListener('config-changed',e=>{changes.push(e.detail.config);editor.setConfig(e.detail.config);});
    }`),
    );
    let ed = page.locator('device-health-card-editor');
    await ed.getByText('Devices', { exact: true }).click();
    await ed.getByText('Include devices', { exact: true }).click();
    let device = ed.getByLabel('Select an existing device').first();
    let device_results = ed.locator('.picker-results').first();
    await ed.getByText('Columns', { exact: true }).click();
    await ed.locator('.column summary').click();
    let entity = ed.getByLabel('Add rule from an existing entity');
    let entity_results = ed.locator('.column .picker-results');
    let check = `node=>{
      const rows=[...node.querySelectorAll('button')];
      return {scrollable:node.scrollHeight>node.clientHeight, horizontalOverflow:node.scrollWidth>node.clientWidth+1, rows:rows.map((row,i)=>{
        const b=row.getBoundingClientRect(), title=row.querySelector('.result-name').getBoundingClientRect(), hint=row.querySelector('.hint').getBoundingClientRect();
        return b.top<=title.top && title.bottom<=hint.top && hint.bottom<=b.bottom && hint.right<=b.right+1 && (!i||rows[i-1].getBoundingClientRect().bottom<=b.top);
      })};
    }`;
    for (const width of [950, 390]) {
        await page.setViewportSize({ width: width, height: 850 });
        for (const [picker, results] of [
            [device, device_results],
            [entity, entity_results],
        ]) {
            await picker.fill('Device');
            await picker.focus();
            assert.deepEqual(await results.getByRole('button').count(), 30);
            let popup = results.locator('..');
            assert.ok(
                (await popup.isVisible()) &&
                    (await popup.locator('.picker-heading').innerText())
                        .trim()
                        .includes('Showing 30 of'),
                "popup.is_visible() and 'Showing 30 of' in popup.locator('.picker-heading').inner_text()",
            );
            assert.ok(
                await popup.evaluate(
                    browserExpression(
                        "n=>{const s=getComputedStyle(n);return parseFloat(s.borderTopWidth)>=1 && s.backgroundColor!=='rgba(0, 0, 0, 0)' && s.boxShadow!=='none' && parseFloat(s.paddingTop)>0}",
                    ),
                ),
                "popup.evaluate(\"n=>{const s=getComputedStyle(n);return parseFloat(s.borderTopWidth)>=1 && s.backgroundColor!=='rgba(0, 0, 0, 0)' && s.boxShadow!=='none' && parseFloat(s.paddingTop)>0}\")",
            );
            assert.ok(
                await popup.evaluate(
                    browserExpression(
                        "n=>n.querySelector('.picker-heading').getBoundingClientRect().bottom<=n.querySelector('.picker-results').getBoundingClientRect().top",
                    ),
                ),
                "popup.evaluate(\"n=>n.querySelector('.picker-heading').getBoundingClientRect().bottom<=n.querySelector('.picker-results').getBoundingClientRect().top\")",
            );
            let geometry = await results.evaluate(browserExpression(check));
            assert.ok(
                geometry['scrollable'] &&
                    !geometry['horizontalOverflow'] &&
                    geometry['rows'].every(Boolean),
                "geometry['scrollable'] and (not geometry['horizontalOverflow']) and all(geometry['rows'])",
            );
            await picker.press('Escape');
            assert.ok(!(await results.isVisible()), 'not results.is_visible()');
            await picker.click();
            assert.ok(await results.isVisible(), 'results.is_visible()');
            await picker.press('Escape');
            assert.ok(!(await results.isVisible()), 'not results.is_visible()');
        }
    }
    await device.fill('Device 34');
    await device_results.getByRole('button').click();
    assert.deepEqual(await page.evaluate('changes.at(-1).devices.include.at(-1).id'), 'd34');
    await entity.fill('Device 34');
    await entity_results.getByRole('button', { name: 'Temperature (match by name)' }).click();
    assert.deepEqual(await page.evaluate('changes.at(-1).columns[0].match.at(-1)'), {
        name: 'Temperature',
        domain: 'sensor',
    });
    assert.ok(errors.length === 0, 'not errors');
});
