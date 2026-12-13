"""Integration metadata, duplicate names, picker and collapsed panel regression tests."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from quality_support import JS, launch, start_coverage, stop_coverage

with sync_playwright() as p:
    browser=launch(p)
    page=browser.new_page(viewport={'width':950,'height':850})
    errors=[]
    page.set_default_timeout(3000)
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_content('<style>device-health-card-editor{max-width:620px}ha-card{display:block}</style>')
    coverage = start_coverage(page)
    page.add_script_tag(path=str(JS))
    page.evaluate('''() => {
      window.calls=[];window.changes=[];
      window.h={connection:{},devices:{a:{name:'Factory name',name_by_user:'Server Rack',manufacturer:'Shelly',config_entries:['shelly-entry'],area_id:'study'},b:{name:'Server Rack',manufacturer:'Shelly',config_entries:['omada-entry'],area_id:'study'},c:{name:'Other',manufacturer:'Shelly',config_entries:['shelly-entry']}},entities:{'sensor.rack_temp':{device_id:'a'},'device_tracker.rack':{device_id:'b'},'sensor.other_temp':{device_id:'c'}},states:{'sensor.rack_temp':{state:'58.6',attributes:{}},'device_tracker.rack':{state:'home',attributes:{}},'sensor.other_temp':{state:'45',attributes:{}}},areas:{study:{name:'Study'}},callWS:async req=>{calls.push(req);return [{entry_id:'shelly-entry',domain:'shelly'},{entry_id:'omada-entry',domain:'tplink_omada'}]}};
      window.config={devices:{include:[{manufacturer:'Shelly',integration:'shelly'}]},columns:[{name:'Temperature',entity:'sensor.*_temp',type:'number'}]};
      window.card=document.createElement('device-health-card');window.editor=document.createElement('device-health-card-editor');card.setConfig(config);editor.setConfig(config);card.hass=h;editor.hass=h;document.body.append(card,editor);
      editor.addEventListener('config-changed',e=>{changes.push(e.detail.config);card.setConfig(e.detail.config);editor.setConfig(e.detail.config)});
    }''')
    rows=page.locator('device-health-card tbody tr')
    rows.filter(has_text='Server Rack').wait_for()
    assert rows.count()==2 and rows.filter(has_text='Server Rack').count()==1
    assert page.evaluate('calls')==[{'type':'config_entries/get'}]
    ed=page.locator('device-health-card-editor')
    assert ed.locator('details[open]').count()==0
    ed.get_by_text('Devices',exact=True).click();ed.get_by_text('Include devices',exact=True).click()
    picker=ed.get_by_label('Select an existing device').first
    picker.fill('Server Rack')
    results=ed.locator('.picker-results').first
    assert results.get_by_role('button').count()==2
    assert results.get_by_text('Shelly (shelly) · Study',exact=True).count()==1
    assert results.get_by_text('TP-Link Omada (tplink_omada) · Study',exact=True).count()==1
    picker.fill('Server Rack TP-Link')
    assert results.get_by_role('button').count()==1
    results.get_by_role('button').click()
    assert page.evaluate('changes.at(-1).devices.include[1]')=={'id':'b'}
    assert ed.get_by_role('heading',name='Server Rack').count()==1
    assert ed.get_by_text('TP-Link Omada (tplink_omada) · Study',exact=True).is_visible()
    assert rows.filter(has_text='Server Rack').count()==2
    assert ed.locator('details[open]').count()==2
    ed.get_by_role('button',name='Remove device').click()
    assert rows.filter(has_text='Server Rack').count()==1
    assert ed.get_by_label('Integration',exact=True).input_value()=='shelly'
    assert ed.locator('.rule-field').nth(1).locator('input').count()==0
    assert not ed.get_by_label('Custom integration pattern').is_visible()
    ed.get_by_label('Integration',exact=True).select_option('tplink_omada')
    assert page.evaluate('changes.at(-1).devices.include[0].integration')=='tplink_omada'
    assert rows.count()==1 and 'Server Rack' in rows.first.inner_text()
    rule=ed.locator('.rule').first
    rule.get_by_role('button',name='+ Add match field').click()
    assert rule.get_by_label('Match field').last.input_value()=='integration'
    rule.get_by_label('Integration',exact=True).last.select_option('shelly')
    assert page.evaluate('changes.at(-1).devices.include[0].integration')==['tplink_omada','shelly']
    assert rows.count()==3
    rule.get_by_role('button',name='Remove field').nth(1).click()
    assert page.evaluate('changes.at(-1).devices.include[0].integration')=='shelly'
    assert rows.count()==2
    rule.get_by_label('Integration',exact=True).select_option(':custom:')
    custom=rule.get_by_label('Custom integration pattern')
    assert custom.is_visible()
    custom.fill('shel*');custom.press('Tab')
    assert page.evaluate('changes.at(-1).devices.include[0].integration')=='shel*'
    assert rows.count()==2
    # Reload an existing wildcard config and preserve the original pattern.
    page.evaluate('editor.setConfig({...changes.at(-1),title:"Reloaded"})')
    assert rule.get_by_label('Integration',exact=True).input_value()==':custom:'
    assert rule.get_by_label('Custom integration pattern').input_value()=='shel*'
    rule.get_by_label('Integration',exact=True).select_option('shelly')
    assert not rule.get_by_label('Custom integration pattern').is_visible()
    assert page.evaluate('changes.at(-1).devices.include[0].integration')=='shelly'
    ed.get_by_text('Columns',exact=True).click()
    assert not ed.locator('.column').evaluate('(n)=>n.open')
    ed.locator('.column summary').click()
    ed.get_by_label('Show progress bar').check()
    assert ed.locator('.column').evaluate('(n)=>n.open')
    page.evaluate('card.hass={...h,states:{...h.states}};editor.hass={...h,states:{...h.states}}')
    assert page.evaluate('calls.length')==1
    # Failed metadata reads must not silently apply an integration exclusion.
    page.evaluate('card.hass={...h,connection:{},callWS:async()=>{throw Error("denied")}}')
    page.get_by_text('Integration refresh failed; using cached integration metadata.').wait_for()
    assert rows.count()==2
    # A fresh card without a confirmed mapping still fails closed.
    page.evaluate('''() => {const fresh=document.createElement('device-health-card');fresh.setConfig(config);fresh.hass={...h,connection:{},callWS:async()=>{throw Error('denied')}};document.body.append(fresh)}''')
    page.get_by_text('Integration metadata unavailable. Check Home Assistant permissions or reload the dashboard.').wait_for()
    assert not errors,errors
    stop_coverage(coverage)
    browser.close()
print('PASS: integration domain matching, shared metadata request, duplicate-name disambiguation, searchable picker, friendly selected names, collapsed state retention, integration selector, graceful metadata failure')
