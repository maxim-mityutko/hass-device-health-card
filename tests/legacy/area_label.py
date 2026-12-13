"""Area and label selector regression tests using synthetic HA registries."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from quality_support import JS, launch, start_coverage, stop_coverage

with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page(viewport={'width':950,'height':900})
    errors=[]
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content('<style>ha-card{display:block}device-health-card-editor{max-width:620px}</style>')
    coverage = start_coverage(page)
    page.add_script_tag(path=str(JS))
    page.evaluate('''() => {
      window.h={areas:{study:{name:'Study'},living:{name:'Living Room'},unused:{name:'Unused Area'}},labels:{infra:{name:'Infrastructure'},monitor:{name:'Monitor Health'},unused_label:{name:'Unused Label'}},devices:{a:{name:'Rack',area_id:'study',labels:['infra']},b:{name:'Shutter',area_id:'living',labels:['monitor']},c:{name:'Other',area_id:'study',labels:['monitor']}},entities:{},states:{}};
      window.initial={type:'custom:device-health-card',devices:{include:[{area:'Study',label:'Infrastructure'}],exclude:[{label:'unused_label'}]},columns:[{name:'Temperature',entity:'sensor.*_temperature'}]};
      window.editor=document.createElement('device-health-card-editor');window.card=document.createElement('device-health-card');window.changes=[];
      editor.setConfig(initial);editor.hass=h;card.setConfig(initial);card.hass=h;document.body.append(editor,card);
      editor.addEventListener('config-changed',e=>{changes.push(e.detail.config);card.setConfig(e.detail.config);editor.setConfig(e.detail.config);});
    }''')
    ed=page.locator('device-health-card-editor'); rows=page.locator('device-health-card tbody tr')
    ed.get_by_text('Devices',exact=True).click();ed.get_by_text('Include devices',exact=True).click()
    rule=ed.locator('.rule').first
    area=rule.get_by_label('Area',exact=True); label=rule.get_by_label('Label',exact=True)
    assert area.input_value()=='study' and label.input_value()=='infra'
    assert rows.count()==1 and 'Rack' in rows.first.inner_text()
    assert area.locator('option').all_text_contents()==['Select area…','Living Room','Study','Unused Area','Custom pattern…']
    assert 'Unused Label' in label.locator('option').all_text_contents()
    # Changing a separate field must not rewrite a legacy name.
    label.select_option('monitor')
    assert page.evaluate('changes.at(-1).devices.include[0]')=={'area':'Study','label':'monitor'}
    assert rows.count()==1 and 'Other' in rows.first.inner_text()
    area.select_option('living')
    assert page.evaluate('changes.at(-1).devices.include[0].area')=='living'
    assert rows.count()==1 and 'Shutter' in rows.first.inner_text()
    # Repeated area fields are alternatives, different keys remain ANDed.
    rule.get_by_role('button',name='+ Add match field').click()
    rule.get_by_label('Match field').last.select_option('area')
    rule.get_by_label('Area',exact=True).last.select_option('study')
    assert page.evaluate('changes.at(-1).devices.include[0].area')==['living','study']
    assert rows.count()==2
    rule.get_by_label('Area',exact=True).last.select_option(':custom:')
    custom=rule.get_by_label('Custom area pattern').last
    assert custom.is_visible();custom.fill('Stu*');custom.press('Tab')
    assert page.evaluate('changes.at(-1).devices.include[0].area')==['living','Stu*']
    assert rows.count()==2
    ed.get_by_text('Exclude devices',exact=True).click()
    exclude=ed.locator('.rule').nth(1)
    exclude.get_by_label('Label',exact=True).select_option('monitor')
    assert rows.count()==0
    exclude.get_by_label('Label',exact=True).select_option(':custom:')
    custom_label=exclude.get_by_label('Custom label pattern')
    custom_label.fill('Inf*');custom_label.press('Tab')
    assert page.evaluate('changes.at(-1).devices.exclude[0].label')=='Inf*'
    assert rows.count()==2
    # Reload wildcard and unknown IDs; no data loss when registries unavailable.
    page.evaluate('editor.setConfig({...changes.at(-1),title:"Reloaded"});editor.hass={...h,areas:undefined,labels:undefined}')
    assert rule.get_by_label('Area',exact=True).first.input_value()==':custom:'
    assert rule.get_by_label('Custom area pattern').first.input_value()=='living'
    assert exclude.get_by_label('Custom label pattern').input_value()=='Inf*'
    assert not errors,errors
    stop_coverage(coverage)
    browser.close()
print('PASS: area and label dropdowns, legacy name preservation, registry IDs, OR/AND, exclusions, wildcards, absent registries')
