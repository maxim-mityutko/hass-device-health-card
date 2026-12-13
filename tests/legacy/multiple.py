"""Multi-entity rendering, independent diagnostics and visual editor regression tests."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from quality_support import JS, launch, start_coverage, stop_coverage

with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page(viewport={'width': 950, 'height': 850})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content('<style>body{font:14px Arial;--primary-text-color:#eee;--secondary-text-color:#aaa;--primary-color:#00a0c8}ha-card{display:block}device-health-card-editor{max-width:620px}</style>')
    coverage = start_coverage(page)
    page.add_script_tag(path=str(JS))
    page.evaluate('''() => {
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
    }''')
    rows=page.locator('device-health-card tbody tr')
    slzb=rows.filter(has_text='SLZB-06')
    assert rows.count()==3
    assert slzb.locator('.multi-values').count()==3
    assert slzb.locator('td').nth(1).locator('.reading').count()==2  # union, de-dup, disabled ignored
    assert slzb.locator('td').nth(1).locator('.reading-label').all_inner_texts()==['Core Chip','Zigbee Chip']
    assert slzb.locator('td').nth(2).locator('.value').all_inner_texts()==['Fault','OK']
    assert slzb.locator('td').nth(3).locator('.value').all_inner_texts()==['connected','Unknown']
    assert rows.filter(has_text='Rack').locator('.multi-values').count()==0
    assert rows.filter(has_text='No sensors').locator('.value.missing').count()==3
    for name in ['Issues','Critical','Unknown']:
        page.get_by_role('button',name=f'{name} (1)').click(); assert rows.count()==1 and 'SLZB-06' in rows.first.inner_text()
    page.get_by_role('button',name='All (3)').click()
    page.get_by_role('button',name='Temperature',exact=True).click(); assert 'Rack' in rows.first.inner_text()
    page.get_by_role('button',name='Temperature ↑',exact=True).click(); assert 'SLZB-06' in rows.first.inner_text()
    # Vertical mode uses the same readings for every column type, but stacks their boxes.
    page.evaluate("cfg.columns.forEach(c=>c.multi_layout='vertical');card.setConfig(cfg)")
    assert slzb.locator('.multi-values.vertical').count()==3
    for index, expected in [(1,['85 °C','Unavailable']),(2,['Fault','OK']),(3,['connected','Unknown'])]:
        group=slzb.locator('td').nth(index).locator('.multi-values.vertical')
        assert group.locator('.value').all_inner_texts()==expected
        assert group.evaluate("e=>getComputedStyle(e).flexDirection")=='column'
        for width in [950,390]:
            page.set_viewport_size({'width':width,'height':850})
            first,second=[r.bounding_box() for r in group.locator('.reading').all()]
            assert first['y']+first['height']<=second['y']
            assert abs(first['x']-second['x'])<1
    page.set_viewport_size({'width':950,'height':850})
    assert rows.filter(has_text='Rack').locator('.multi-values').count()==0
    assert rows.filter(has_text='No sensors').locator('.value.missing').count()==3
    for name in ['Issues','Critical','Unknown']:
        page.get_by_role('button',name=f'{name} (1)').click(); assert rows.count()==1 and 'SLZB-06' in rows.first.inner_text()
    page.get_by_role('button',name='All (3)').click()
    slzb.locator('td').nth(1).locator('.reading .value').nth(1).click()
    assert page.evaluate('clicked')=='sensor.zigbee_temperature'
    page.evaluate("cfg.columns.forEach(c=>c.multi_layout='expandable');card.setConfig(cfg)")
    assert slzb.locator('.expand-toggle').count()==3
    assert slzb.locator('td').nth(1).locator('.expandable-main .value').inner_text()=='85 °C'
    assert slzb.locator('td').nth(2).locator('.expandable-main .value').inner_text()=='Fault'
    assert slzb.locator('td').nth(3).locator('.expandable-main .value').inner_text()=='Unknown'
    assert not slzb.locator('td').nth(1).locator('.expanded-readings').is_visible()
    assert page.get_by_role('button',name='Unknown (1)').count()==1  # hidden readings count
    toggle=slzb.locator('td').nth(1).locator('.expand-toggle')
    toggle.click(); assert toggle.get_attribute('aria-expanded')=='true'
    slzb.locator('td').nth(1).locator('.expanded-readings .value').click()
    assert page.evaluate('clicked')=='sensor.zigbee_temperature'
    page.evaluate("h={...h,states:{...h.states,'sensor.zigbee_temperature':{state:'64',attributes:{unit_of_measurement:'°C'}}}};card.hass=h")
    assert toggle.get_attribute('aria-expanded')=='true' and slzb.locator('td').nth(1).locator('.expanded-readings .value').inner_text()=='64 °C'
    toggle.click(); assert toggle.get_attribute('aria-expanded')=='false'
    page.get_by_role('searchbox').fill('zigbee_temperature'); assert rows.count()==1
    page.get_by_role('searchbox').fill('')
    page.evaluate("card.setConfig({...cfg,columns:[{...cfg.columns[0],required:true}]})")
    assert rows.filter(has_text='No sensors').locator('.value.unknown').inner_text()=='Missing'
    page.evaluate("card.setConfig({...cfg,columns:[{...cfg.columns[0],match_mode:'single'}]})")
    assert 'Ambiguous' in slzb.inner_text()
    for key in ['match_mode','multi_layout']:
        assert page.evaluate("key=>{try{card.setConfig({...cfg,columns:[{...cfg.columns[0],[key]:'bad'}]});return false;}catch{return true;}}",key)
    page.evaluate('''()=>{window.editor=customElements.get('device-health-card').getConfigElement();window.changes=[];editor.setConfig(cfg);editor.hass=h;document.body.append(editor);editor.addEventListener('config-changed',e=>{changes.push(e.detail.config);editor.setConfig(e.detail.config);});}''')
    ed=page.locator('device-health-card-editor');ed.get_by_text('Columns',exact=True).click();ed.get_by_text('Column 1 · Temperature',exact=True).click()
    assert ed.get_by_label('Match mode').first.input_value()=='multiple'
    assert ed.get_by_label('Multiple entity layout').first.input_value()=='expandable'
    assert ed.get_by_text('2/3 devices matched; 3 matching entities.',exact=True).count()==1
    ed.get_by_label('Multiple entity layout').first.select_option('vertical')
    assert page.evaluate('changes.at(-1).columns[0].multi_layout')=='vertical'
    assert ed.get_by_label('Multiple entity layout').first.input_value()=='vertical'
    ed.get_by_label('Multiple entity layout').first.select_option('horizontal')
    assert page.evaluate('changes.at(-1).columns[0].multi_layout')=='horizontal'
    ed.get_by_label('Match mode').first.select_option('single')
    assert not ed.get_by_label('Multiple entity layout').first.is_visible()
    ed.get_by_label('Match mode').first.select_option('multiple')
    assert ed.get_by_label('Multiple entity layout').first.input_value()=='horizontal'
    assert not errors,errors
    stop_coverage(coverage)
    browser.close()
print('PASS: all column types, horizontal/vertical/expandable, de-duplication, independent diagnostics, sorting, more-info, live expansion persistence, legacy single mode, editor')
