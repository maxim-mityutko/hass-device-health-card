"""Browser smoke tests using Chromium and synthetic HA registry/state data."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from quality_support import JS, launch, start_coverage, stop_coverage

with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page(viewport={'width': 1150, 'height': 650})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_content('''<style>body{margin:24px;background:#111;color:#eee;font:14px Arial;--primary-text-color:#eee;--secondary-text-color:#aaa;--divider-color:#383838;--primary-color:#00a0c8;--secondary-background-color:#292929}ha-card{display:block;background:#1d1d1d;border:1px solid #333;border-radius:12px}ha-icon{display:inline-block;width:17px}</style>''')
    coverage = start_coverage(page)
    page.add_script_tag(path=str(JS))
    page.evaluate('''() => {
      const config = {devices:{include:[{manufacturer:'Shelly'},'SLZB-*'],exclude:['Test *']},columns:[
        {id:'temp',name:'Temperature',type:'number',match:['sensor.*_device_temperature',{name:'Core Chip',domain:'sensor'}],thresholds:{warning:65,critical:80},bar:{min:0,max:100}},
        {name:'Overheat',entity:'binary_sensor.*_overheating',type:'fault'},
        {name:'Voltage',entity:'binary_sensor.*_overvoltage',type:'fault'}]};
      const devices = {a:{name:'Rack',manufacturer:'Shelly',area_id:'office'},b:{name:'Shutter',manufacturer:'Shelly'},c:{name:'SLZB-06'},d:{name:'Test Shelly',manufacturer:'Shelly'},e:{name:'Other'},f:{name:'Renamed',name_by_user:'SLZB-X'}};
      const entities={},states={};
      const add=(id,dev,state,attrs={},entry={})=>{entities[id]={device_id:dev,...entry}; if(state!==null)states[id]={entity_id:id,state,attributes:attrs};};
      add('sensor.rack_device_temperature','a','58.6',{unit_of_measurement:'°C'});add('binary_sensor.rack_overheating','a','off');add('binary_sensor.rack_overvoltage','a','on');
      add('sensor.shutter_device_temperature','b','70',{unit_of_measurement:'°C'});add('binary_sensor.shutter_overheating','b','unavailable');
      add('sensor.renamed_core','c','39.1',{unit_of_measurement:'°C'},{name:'Core Chip'});add('binary_sensor.slzb_overheating','c','off');
      add('sensor.x_device_temperature','f','20');add('sensor.y_device_temperature','f','30');
      add('sensor.disabled_device_temperature','a','99',{}, {disabled_by:'user'});
      window.card=document.createElement('device-health-card');card.setConfig(config);window.h={devices,entities,states,areas:{office:{name:'Office'}}};card.hass=h;document.body.append(card);
      card.addEventListener('hass-more-info',e=>window.clicked=e.detail.entityId);
    }''')
    rows=page.locator('device-health-card tbody tr')
    assert rows.count()==4
    assert rows.first.bounding_box()['height'] <= 60, rows.first.bounding_box()
    assert rows.first.locator('.area ha-icon[icon="mdi:map-marker-outline"]').count()==1
    assert rows.first.locator('.area span').inner_text()=='Office'
    assert rows.nth(1).locator('.area').count()==0
    assert page.locator('device-health-card ha-card').evaluate('(e)=>getComputedStyle(e).padding')=='16px'
    assert rows.first.locator('td').first.evaluate('(e)=>getComputedStyle(e).padding')=='6px 8px'
    assert page.locator('device-health-card th[aria-sort=ascending] ha-icon[icon="mdi:arrow-up"]').count()==1
    page.evaluate("card.style.width='360px'")
    assert page.locator('device-health-card ha-card').evaluate('(e)=>getComputedStyle(e).padding')=='12px'
    assert page.locator('device-health-card .scroll').evaluate('(e)=>e.scrollWidth>e.clientWidth')
    page.evaluate("card.style.width=''")
    assert 'Fault' in rows.nth(0).inner_text() and '58.6 °C' in rows.nth(0).inner_text()
    assert rows.nth(1).locator('.value.warning').count()==1 and 'Unavailable' in rows.nth(1).inner_text()
    assert '39.1 °C' in rows.nth(2).inner_text()
    assert 'Ambiguous' in rows.nth(3).inner_text() and rows.nth(3).locator('.value.unknown').count()==1
    assert page.get_by_role('button',name='Unknown (2)').count()==1
    assert page.get_by_role('columnheader',name='Status',exact=True).count()==0
    assert page.locator('device-health-card .summary').inner_text()=='Total: 4'
    assert 'Unassessed' not in page.locator('device-health-card').inner_text()
    page.get_by_role('button',name='Issues (3)').click(); assert rows.count()==3
    assert rows.filter(has_text='SLZB-X').count()==1  # Unknown-only device
    assert rows.filter(has_text='SLZB-06').count()==0  # Normal + optional absent
    page.get_by_role('button',name='Critical (1)').click(); assert rows.count()==1
    page.get_by_role('button',name='Unknown (2)').click(); assert rows.count()==2
    page.get_by_role('button',name='All (4)').click()
    page.get_by_role('searchbox').fill('office'); assert rows.count()==1
    page.get_by_role('searchbox').fill(''); assert rows.count()==4
    page.get_by_role('button',name='Temperature',exact=True).click(); assert 'SLZB-06' in rows.first.inner_text()
    page.get_by_role('button',name='Temperature ↑',exact=True).click(); assert 'Shutter' in rows.first.inner_text()
    page.get_by_role('button',name='Rack, Temperature: 58.6 °C').click(); assert page.evaluate('clicked')=='sensor.rack_device_temperature'
    page.evaluate("h={...h,states:{...h.states,'binary_sensor.rack_overvoltage':{state:'off',attributes:{}}}};card.hass=h")
    assert 'OK' in rows.filter(has_text='Rack').inner_text()
    page.evaluate("h={...h,devices:{...h.devices,g:{name:'New Shelly',manufacturer:'Shelly'}},entities:{...h.entities,'sensor.new_device_temperature':{device_id:'g'}},states:{...h.states,'sensor.new_device_temperature':{state:'90',attributes:{}}}};card.hass=h")
    assert rows.count()==5 and rows.filter(has_text='New Shelly').locator('.value.critical').count()==1
    assert page.get_by_role('searchbox').input_value()==''
    assert not errors, errors
    page.evaluate("card.setConfig({devices:{include:['SLZB-06']},columns:[{name:'Missing required',entity:'sensor.*_missing',required:true}]})")
    assert rows.count()==1 and 'Missing' in rows.first.inner_text()
    page.get_by_role('button',name='Issues (1)').click(); assert rows.count()==1
    page.get_by_role('button',name='Unknown (1)').click(); assert rows.count()==1
    page.get_by_role('button',name='All (1)').click()
    page.evaluate("card.setConfig({devices:{include:['SLZB-06']},columns:[{name:'Temperature',entity:'sensor.*',type:'number'}],show_status:true,sort:{by:'status',direction:'asc'}})")
    assert page.get_by_role('button',name='Device ↑',exact=True).count()==1
    assert page.get_by_role('columnheader',name='Status',exact=True).count()==0
    assert page.evaluate("(() => {try {card.setConfig({devices:{include:['*']},columns:[{name:'Bad',type:'number',entity:'sensor.*',thresholds:{warning:80,critical:65}}]});return false;}catch{return true;}})()")
    # Configured defaults apply on initialization and change, not on live state updates.
    page.evaluate('window.filterConfig={devices:{include:["*"]},columns:[{name:"Temperature",entity:"sensor.*_device_temperature",type:"number",thresholds:{warning:65,critical:80}}],default_filter:"issues"};card.setConfig(filterConfig)')
    assert page.locator('device-health-card .filter[aria-pressed=true]').inner_text()=='Issues (3)'
    assert rows.count()==3
    page.get_by_role('button',name='Critical (1)').click(); assert rows.count()==1
    page.evaluate('card.hass={...h,states:{...h.states}};card.setConfig({...filterConfig,title:"New title"})')
    assert page.locator('device-health-card .filter[aria-pressed=true]').inner_text()=='Critical (1)'
    page.evaluate('card.setConfig({...filterConfig,default_filter:"unknown"})')
    assert page.locator('device-health-card .filter[aria-pressed=true]').inner_text()=='Unknown (1)'
    assert rows.count()==1
    page.evaluate('card.setConfig({...filterConfig,show_filters:false})')
    assert rows.count()==3
    page.evaluate('card.setConfig(filterConfig)')
    assert rows.count()==3
    assert page.evaluate('(()=>{try{card.setConfig({...filterConfig,default_filter:"bogus"});return false;}catch{return true;}})()')
    # Hiding filters must reset a previously active filter, but preserve search.
    page.evaluate("card.setConfig({devices:{include:['SLZB-06']},columns:[{name:'Temperature',entity:'sensor.*',type:'number'}]})")
    page.get_by_role('button',name='Critical (0)').click(); assert rows.count()==0
    page.evaluate("card.setConfig({devices:{include:['SLZB-06']},columns:[{name:'Temperature',entity:'sensor.*',type:'number'}],show_filters:false})")
    assert rows.count()==1 and page.get_by_role('searchbox').is_visible()
    assert not page.locator('device-health-card .filters').is_visible()
    page.get_by_role('searchbox').fill('nonexistent'); assert rows.count()==0
    page.get_by_role('searchbox').fill(''); assert rows.count()==1
    # All four visibility combinations; default filter applies regardless of controls.
    for search in (True, False):
        for filters in (True, False):
            page.evaluate('([search,filters])=>card.setConfig({...filterConfig,show_search:search,show_filters:filters})', [search,filters])
            assert rows.count()==3
            assert page.locator('device-health-card .search').is_visible()==search
            assert page.locator('device-health-card .filters').is_visible()==filters
            assert page.locator('device-health-card .controls').is_visible()==(search or filters)
    # Hidden default filters support every mode and live state updates.
    for key,count in [('all',7),('issues',3),('critical',1),('unknown',1)]:
        page.evaluate('key=>card.setConfig({...filterConfig,default_filter:key,show_search:false,show_filters:false})',key)
        assert rows.count()==count
        page.evaluate('card.hass={...h,states:{...h.states}}')
        assert rows.count()==count
    # Search is cleared when hidden without changing the selected diagnostic filter.
    page.evaluate('card.setConfig(filterConfig)')
    page.get_by_role('button',name='Critical (1)').click()
    page.get_by_role('searchbox').fill('nonexistent');assert rows.count()==0
    page.evaluate('card.setConfig({...filterConfig,show_search:false})')
    assert rows.count()==1
    assert page.locator('device-health-card .filter[aria-pressed=true]').inner_text()=='Critical (1)'
    page.evaluate('card.setConfig({...filterConfig,show_search:false,show_filters:false})')
    assert rows.count()==3
    # Header/title and device count are independent; no empty header row.
    for heading in (True,False):
        for summary in (True,False):
            page.evaluate('([heading,summary])=>card.setConfig({...filterConfig,show_header:heading,show_summary:summary})',[heading,summary])
            assert page.locator('device-health-card .heading').is_visible()==heading
            assert page.locator('device-health-card .summary').is_visible()==summary
            assert page.locator('device-health-card .header').is_visible()==(heading or summary)
    # Legacy master visibility remains a fallback; explicit new settings override it.
    page.evaluate('card.setConfig({...filterConfig,show_controls:false})')
    assert not page.locator('device-health-card .controls').is_visible() and rows.count()==3
    page.evaluate('card.setConfig({...filterConfig,show_controls:false,show_search:true})')
    assert page.get_by_role('searchbox').is_visible() and not page.locator('device-health-card .filters').is_visible()
    assert not errors, errors
    stop_coverage(coverage)
    browser.close()
print('PASS: registry grouping, wildcard and exclusion, fallback name, disabled entities, ambiguity, unavailable/required missing, thresholds, search, filters, sorting, more-info event, live state and registry updates, config validation')
