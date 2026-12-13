"""Regression: scrollable search results must never compress or overlap text."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from quality_support import JS, launch, start_coverage, stop_coverage

with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page(viewport={'width': 950, 'height': 850})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content('''<style>body{font:14px Arial;margin:12px;--primary-text-color:#eee;--secondary-text-color:#aaa;--divider-color:#444;--primary-color:#00a0c8;--card-background-color:#222}device-health-card-editor{max-width:620px}</style>''')
    coverage = start_coverage(page)
    page.add_script_tag(path=str(JS))
    page.evaluate('''() => {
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
    }''')
    ed=page.locator('device-health-card-editor')
    ed.get_by_text('Devices',exact=True).click();ed.get_by_text('Include devices',exact=True).click()
    device=ed.get_by_label('Select an existing device').first
    device_results=ed.locator('.picker-results').first
    ed.get_by_text('Columns',exact=True).click();ed.locator('.column summary').click()
    entity=ed.get_by_label('Add rule from an existing entity')
    entity_results=ed.locator('.column .picker-results')
    # Check every rendered row, including those outside the scroll viewport.
    check='''node=>{
      const rows=[...node.querySelectorAll('button')];
      return {scrollable:node.scrollHeight>node.clientHeight, horizontalOverflow:node.scrollWidth>node.clientWidth+1, rows:rows.map((row,i)=>{
        const b=row.getBoundingClientRect(), title=row.querySelector('.result-name').getBoundingClientRect(), hint=row.querySelector('.hint').getBoundingClientRect();
        return b.top<=title.top && title.bottom<=hint.top && hint.bottom<=b.bottom && hint.right<=b.right+1 && (!i||rows[i-1].getBoundingClientRect().bottom<=b.top);
      })};
    }'''
    for width in [950, 390]:
        page.set_viewport_size({'width':width,'height':850})
        for picker,results in [(device,device_results),(entity,entity_results)]:
            picker.fill('Device');picker.focus()
            assert results.get_by_role('button').count()==30
            popup=results.locator('..')
            assert popup.is_visible() and 'Showing 30 of' in popup.locator('.picker-heading').inner_text()
            assert popup.evaluate("n=>{const s=getComputedStyle(n);return parseFloat(s.borderTopWidth)>=1 && s.backgroundColor!=='rgba(0, 0, 0, 0)' && s.boxShadow!=='none' && parseFloat(s.paddingTop)>0}")
            assert popup.evaluate("n=>n.querySelector('.picker-heading').getBoundingClientRect().bottom<=n.querySelector('.picker-results').getBoundingClientRect().top")
            geometry=results.evaluate(check)
            assert geometry['scrollable'] and not geometry['horizontalOverflow'] and all(geometry['rows']),geometry
            picker.press('Escape');assert not results.is_visible()
            picker.click();assert results.is_visible()
            picker.press('Escape');assert not results.is_visible()
    # Select a result after scrolling, and verify that the actual rule is stored.
    device.fill('Device 34');device_results.get_by_role('button').click()
    assert page.evaluate('changes.at(-1).devices.include.at(-1).id')=='d34'
    entity.fill('Device 34');entity_results.get_by_role('button',name='Temperature (match by name)').click()
    assert page.evaluate('changes.at(-1).columns[0].match.at(-1)')=={'name':'Temperature','domain':'sensor'}
    assert not errors,errors
    stop_coverage(coverage)
    browser.close()
print('PASS: device and entity picker rows do not overlap or clip, long text wraps, scrolling works at desktop/mobile widths, selection persists')
