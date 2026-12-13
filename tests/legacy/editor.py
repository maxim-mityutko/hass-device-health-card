"""Visual editor tests using synthetic Home Assistant data and real Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from quality_support import JS, launch, start_coverage, stop_coverage

with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page(viewport={'width': 950, 'height': 850})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content('''<style>body{margin:24px;background:#111;color:#eee;font:14px Arial;--primary-text-color:#eee;--secondary-text-color:#aaa;--divider-color:#444;--primary-color:#00a0c8;--card-background-color:#222;--secondary-background-color:#191919}device-health-card-editor{max-width:620px}ha-card{display:block}</style>''')
    coverage = start_coverage(page)
    page.add_script_tag(path=str(JS))
    page.evaluate('''() => {
      const Card=customElements.get('device-health-card');
      window.initial={type:'custom:device-health-card',title:'Device Health',devices:{include:[{manufacturer:'Shelly'}]},columns:[{name:'Temperature',entity:'sensor.*_temperature',type:'number'},{name:'Overheat',entity:'binary_sensor.*_overheat',type:'fault'}],sort:{by:'column_0',direction:'desc'},visibility:[{condition:'user',users:['test']}]};
      window.h={devices:{a:{name:'Rack',manufacturer:'Shelly'},b:{name:'Shutter',manufacturer:'Shelly'},c:{name:'Other',manufacturer:'Other'}},entities:{'sensor.rack_temperature':{device_id:'a',original_name:'Temperature'},'sensor.shutter_temperature':{device_id:'b',original_name:'Temperature'},'binary_sensor.rack_overheat':{device_id:'a',original_name:'Overheat'},'sensor.other_temp':{device_id:'c',original_name:'Core Chip'}},states:{'sensor.rack_temperature':{state:'55',attributes:{}},'sensor.shutter_temperature':{state:'40',attributes:{}},'binary_sensor.rack_overheat':{state:'off',attributes:{}},'sensor.other_temp':{state:'30',attributes:{}}}};
      window.editor=Card.getConfigElement();window.card=document.createElement('device-health-card');window.changes=[];
      editor.setConfig(initial);editor.hass=h;card.setConfig(initial);card.hass=h;document.body.append(editor,card);
      editor.addEventListener('config-changed',e=>{changes.push(e.detail.config);card.setConfig(e.detail.config);editor.setConfig(e.detail.config);});
    }''')
    ed=page.locator('device-health-card-editor')
    assert ed.get_by_text('2 matching devices: Rack, Shutter').count()==1
    assert ed.get_by_text('2/2 devices matched; 0 ambiguous.').count()==1
    assert ed.locator('details[open]').count()==0
    ed.get_by_text('General',exact=True).click()
    title=ed.get_by_label('Title',exact=True)
    ed.get_by_label('Default filter').select_option('critical')
    assert page.evaluate('changes.at(-1).default_filter')=='critical'
    assert page.locator('device-health-card .filter[aria-pressed=true]').inner_text()=='Critical (0)'
    assert ed.get_by_label('Default filter').locator('option[value=all]').inner_text()=='None'
    ed.get_by_label('Default filter').select_option('all')
    assert page.locator('device-health-card tbody tr').count()==2
    assert title.bounding_box()['height']==ed.get_by_label('Default filter').bounding_box()['height']==30
    title.fill('Diagnostics');title.press('Tab');assert page.evaluate('changes.at(-1).title')=='Diagnostics'
    title.fill('Device Health');title.press('Tab');assert page.evaluate('changes.at(-1).title')=='Device Health'
    assert page.evaluate('changes.at(-1).visibility[0].users[0]')=='test'
    ed.get_by_text('Devices',exact=True).click()
    ed.get_by_text('Include devices',exact=True).click()
    picker=ed.get_by_label('Select an existing device').first
    add_rule=ed.get_by_role('button',name='+ Add wildcard / rule',exact=True).first
    assert picker.bounding_box()['y']+picker.bounding_box()['height'] < add_rule.bounding_box()['y']
    assert picker.bounding_box()['height']==add_rule.bounding_box()['height']==30
    picker.fill('Other')
    ed.locator('.picker-results').first.get_by_role('button',name='Other Integration unknown').click()
    assert ed.get_by_text('3 matching devices: Rack, Shutter, Other').count()==1
    assert page.evaluate('changes.at(-1).devices.include[1].id')=='c'
    ed.get_by_text('Exclude devices',exact=True).click()
    ed.get_by_role('button',name='+ Add wildcard / rule',exact=True).last.click()
    assert ed.get_by_role('alert').is_visible()
    # The last device rule is a blank exclude. Edit it and verify preview + event.
    devices=ed.locator('section').nth(1)
    t=devices.get_by_label('Pattern').last;t.fill('Shut*');t.press('Tab')
    assert not ed.get_by_role('alert').is_visible()
    assert page.evaluate('changes.at(-1).devices.exclude[0].name')=='Shut*'
    assert ed.get_by_text('2 matching devices: Rack, Other').count()==1
    # Add a new match field and verify AND and alternatives round-trip.
    rule=devices.locator('.rule').first
    rule.get_by_role('button',name='+ Add match field').click()
    rule.get_by_label('Match field').last.select_option('name')
    t=rule.get_by_label('Pattern').last;t.fill('Rack');t.press('Tab')
    rule.get_by_role('button',name='+ Add match field').click()
    assert rule.get_by_label('Match field').last.input_value()=='name'
    t=rule.get_by_label('Pattern').last;t.fill('Shutter');t.press('Tab')
    assert page.evaluate('changes.at(-1).devices.include[0].name')==['Rack','Shutter']
    assert page.evaluate('changes.at(-1).devices.include[0].manufacturer')=='Shelly'
    assert rule.get_by_label('Pattern').count()==3
    assert ed.get_by_text('2 matching devices: Rack, Other').count()==1
    # Existing array values must reopen as individual editable rows.
    page.evaluate('editor.setConfig({...changes.at(-1),title:"Reloaded"})')
    assert rule.get_by_label('Pattern').count()==3
    assert rule.get_by_label('Pattern').nth(1).input_value()=='Rack'
    assert rule.get_by_label('Pattern').nth(2).input_value()=='Shutter'
    # Removing a repeated field removes only that pattern and preserves the other.
    rule.get_by_role('button',name='Remove field').nth(2).click()
    assert page.evaluate('changes.at(-1).devices.include[0].name')=='Rack'
    assert rule.get_by_label('Pattern').count()==2
    ed.get_by_text('Columns',exact=True).click()
    col=ed.locator('.column').first
    col.locator('summary').click()
    # Column name and display type share a row, even on a narrow screen.
    for width in (950, 390):
        page.set_viewport_size({'width':width,'height':850})
        name_box=col.get_by_label('Column name').bounding_box()
        type_box=col.get_by_label('Display type').bounding_box()
        assert abs(name_box['y']-type_box['y']) < 1, (name_box,type_box)
        assert name_box['x']+name_box['width'] <= type_box['x'], (name_box,type_box)
        assert abs(name_box['width']-type_box['width']) < 1, (name_box,type_box)
    page.set_viewport_size({'width':950,'height':850})
    col.get_by_label('Color by warning / critical thresholds').check()
    assert ed.get_by_role('alert').is_visible()
    n=page.evaluate('changes.length')
    w=col.get_by_label('Warning ≥');w.fill('60');w.press('Tab')
    assert page.evaluate('changes.length')==n
    c=col.get_by_label('Critical ≥');c.fill('80');c.press('Tab')
    assert page.evaluate('changes.at(-1).columns[0].thresholds')=={'warning':60,'critical':80}
    col.get_by_label('Show progress bar').check()
    assert page.evaluate('changes.at(-1).columns[0].bar')=={'min':0,'max':100}
    col.get_by_role('button',name='↓ Move down').click()
    assert page.evaluate('changes.at(-1).columns.map(c=>c.id)')==['column_1','column_0']
    assert page.evaluate('changes.at(-1).sort.by')=='column_0'
    col=ed.locator('.column').last
    assert ed.get_by_label('Column ID (sorting)').count()==0
    col.get_by_label('Column name').fill('Renamed temperature');col.get_by_label('Column name').press('Tab')
    assert page.evaluate('changes.at(-1).sort.by')=='column_0'
    assert page.evaluate('changes.at(-1).columns.at(-1).id')=='column_0'
    ed.get_by_role('button',name='+ Add column').click()
    assert ed.get_by_role('alert').is_visible()
    new=ed.locator('.column').last
    sample=new.get_by_label('Add rule from an existing entity')
    sample.fill('Core Chip')
    assert new.locator('.picker-results').get_by_role('button').count()==2
    new.locator('.picker-results').get_by_role('button',name='Core Chip (match by name)').click()
    assert not ed.get_by_role('alert').is_visible()
    assert page.evaluate('changes.at(-1).columns.at(-1).match')==[{'name':'Core Chip','domain':'sensor'}]
    new.get_by_label('Column name').fill('Core');new.get_by_label('Column name').press('Tab')
    assert page.evaluate('changes.at(-1).columns.at(-1).name')=='Core'
    assert page.evaluate('changes.at(-1).columns.map(c=>c.id)')==['column_1','column_0','column_2']
    new.get_by_role('button',name='+ Add matching rule').click()
    t=new.get_by_label('Pattern').last;t.fill('sensor.*_core');t.press('Tab')
    assert page.evaluate('changes.at(-1).columns.at(-1).match[1].entity')=='sensor.*_core'
    new.locator('.rule').last.get_by_role('button',name='↑',exact=True).click()
    assert page.evaluate('changes.at(-1).columns.at(-1).match[0].entity')=='sensor.*_core'
    new.get_by_role('button',name='Remove',exact=True).click()
    assert ed.locator('.column').count()==2
    ed.get_by_label('Show device count').uncheck();assert page.evaluate('changes.at(-1).show_summary') is False
    ed.get_by_label('Show filters',exact=True).uncheck();assert page.evaluate('changes.at(-1).show_filters') is False
    ed.get_by_label('Show search',exact=True).uncheck();assert page.evaluate('changes.at(-1).show_search') is False
    ed.get_by_label('Show filters',exact=True).check();assert page.locator('device-health-card .filters').is_visible() and not page.locator('device-health-card .search').is_visible()
    ed.get_by_label('Show header',exact=True).uncheck();assert not page.locator('device-health-card .header').is_visible()
    ed.get_by_label('Show device count').check();assert page.locator('device-health-card .summary').is_visible() and not page.locator('device-health-card .heading').is_visible()
    ed.get_by_label('Show filters',exact=True).uncheck();ed.get_by_label('Default filter').select_option('critical');assert page.locator('device-health-card tbody tr').count()==0
    # A hass state-only update should not rebuild the editor or clear a focused field.
    title=ed.get_by_label('Title',exact=True);title.focus();title.fill('Uncommitted')
    page.evaluate('editor.hass={...h,states:{...h.states}}')
    assert title.input_value()=='Uncommitted'
    assert title.evaluate('(node)=>node.getRootNode().activeElement===node')
    # Legacy visibility is migrated on the next valid editor change.
    page.evaluate('editor.setConfig({...initial,show_controls:false})')
    assert not ed.get_by_label('Show search',exact=True).is_checked()
    assert not ed.get_by_label('Show filters',exact=True).is_checked()
    ed.get_by_label('Show filters',exact=True).check()
    assert page.evaluate('changes.at(-1).show_filters && changes.at(-1).show_search===false && !("show_controls" in changes.at(-1))')
    assert not errors,errors
    stop_coverage(coverage)
    browser.close()
print('PASS: visual editor registration, echo/revert, preserved HA metadata, device picker, wildcard and multi-field rules, validation, threshold/bar controls, stable sorting on reorder/rename, sample entity and fallback selection, removal, display settings, state update focus')
