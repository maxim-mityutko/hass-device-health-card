import pytest
from playwright.sync_api import expect
from test_diagnostics import config, mount, reading


@pytest.mark.parametrize('selector',[
    {'device_class':'temperature','category':'diagnostic','domain':'sensor'},
    {'device_class':['humidity','temperature'],'category':'diagnostic'},
    {'name':'Core [chip]?','domain':'sensor'},
    {'entity':'sensor.read?ng'},
])
def test_entity_selector_fields_and_glob_escaping(page,selector):
    cfg={'devices':{'include':['*']},'columns':[{'name':'Reading','type':'number','match':[selector]}]}
    mount(page,cfg,entities={'sensor.reading':{'device_id':'d','name':'Core [chip]1','entity_category':'diagnostic','original_device_class':'temperature'},'sensor.other':{'device_id':'d','name':'Core c1','entity_category':'config','device_class':'humidity'}},states={'sensor.reading':{'state':'42','attributes':{}},'sensor.other':{'state':'99','attributes':{}}})
    assert reading(page).inner_text()=='42'


def test_state_device_class_precedes_registry_and_rematches(page):
    cfg={'devices':{'include':['*']},'columns':[{'name':'Reading','type':'number','match':[{'device_class':'temperature'}]}]}
    mount(page,cfg,entities={'sensor.reading':{'device_id':'d','device_class':'temperature'}},attrs={'device_class':'humidity'})
    assert reading(page).inner_text()=='—'
    page.evaluate('card.hass={...h,states:{"sensor.reading":{state:"42",attributes:{device_class:"temperature"}}}}')
    assert reading(page).inner_text()=='42'


def test_disabled_devices_and_orphan_entities(page):
    mount(page,config(type='number'),devices={'d':{'name':'Device'},'disabled':{'name':'Disabled','disabled_by':'user'}},entities={'sensor.reading':{'device_id':'d'},'sensor.disabled':{'device_id':'disabled'},'sensor.orphan':{'device_id':'no-such-device'},'sensor.unassigned':{} })
    assert page.locator('device-health-card tbody .device').all_inner_texts()==['Device']
    expect(page.locator('device-health-card .summary')).to_have_text('Total: 1', use_inner_text=True)


@pytest.mark.parametrize('kind,states,asc,desc',[
    ('number',['2','10','2','unavailable',None],['Alpha','Gamma','Beta','Delta','Epsilon'],['Beta','Alpha','Gamma','Delta','Epsilon']),
    ('fault',['off','on','off','unknown',None],['Alpha','Gamma','Beta','Delta','Epsilon'],['Beta','Alpha','Gamma','Delta','Epsilon']),
    ('value',['Item 2','Item 10','item 2','unknown',None],['Alpha','Gamma','Beta','Delta','Epsilon'],['Beta','Alpha','Gamma','Delta','Epsilon'])
])
def test_sort_ties_nulls_and_direction(page,kind,states,asc,desc):
    page.evaluate('''({kind,states})=>{const names=['Alpha','Beta','Gamma','Delta','Epsilon'];const h={devices:{},entities:{},states:{}};
      for(let i=0;i<names.length;i++){h.devices[i]={name:names[i]};if(states[i]!==null){let id=`sensor.r${i}`;h.entities[id]={device_id:String(i)};h.states[id]={state:states[i],attributes:{}};}}
      const c=document.createElement('device-health-card');c.setConfig({devices:{include:['*']},columns:[{id:'r',name:'Reading',entity:'sensor.*',type:kind}],sort:{by:'r',direction:'asc'}});c.hass=h;document.body.append(c);
    }''',{'kind':kind,'states':states})
    names=page.locator('device-health-card tbody .device')
    assert names.all_inner_texts()==asc
    page.get_by_role('button',name='Reading ↑',exact=True).click()
    assert names.all_inner_texts()==desc
    page.get_by_role('button',name='Reading ↓',exact=True).click()
    assert names.all_inner_texts()==asc


def test_untrusted_text_is_not_html_and_no_side_effects(page):
    payload='<img src="https://example.invalid/leak" onerror="window.injected=1"><script>window.injected=2</script>'
    requests=[]
    page.on('request',lambda r:requests.append(r.url))
    page.route('https://**/*',lambda route:route.abort())
    page.evaluate('''payload=>{
      window.calls=[];window.h={devices:{d:{name:payload,area_id:'a',config_entries:['s']}},areas:{a:{name:payload}},entities:{'sensor.reading':{device_id:'d',name:payload}},states:{'sensor.reading':{state:payload,attributes:{unit_of_measurement:payload,friendly_name:payload}}},connection:{},callWS:async msg=>{calls.push(msg);return [{entry_id:'s',domain:'test'}]},callService:()=>{throw Error('Unexpected service call')}};
      window.cfg={title:payload,devices:{include:['*']},columns:[{name:payload,entity:'sensor.reading',type:'value'}]};window.snapshot=JSON.stringify(h);window.card=document.createElement('device-health-card');card.setConfig(cfg);card.hass=h;document.body.append(card);
      window.editor=customElements.get('device-health-card').getConfigElement();editor.setConfig(cfg);editor.hass=h;document.body.append(editor);
    }''',payload)
    page.wait_for_function('calls.length===1')
    assert page.locator('device-health-card .device').inner_text()==payload
    assert page.locator('device-health-card .area span').inner_text()==payload
    assert page.locator('device-health-card .heading span').inner_text()==payload
    assert payload in reading(page).inner_text()
    assert page.locator('device-health-card-editor input').evaluate_all('(xs)=>xs.some(x=>x.value.includes("<img"))')
    assert page.locator('device-health-card img,device-health-card script,device-health-card-editor img,device-health-card-editor script').count()==0
    assert page.evaluate('!window.injected && JSON.stringify(h)===snapshot')
    assert page.evaluate('calls')==[{'type':'config_entries/get'}]
    assert requests==[]


def test_keyboard_access_to_sort_and_search(page):
    mount(page,config(type='number'))
    search=page.get_by_role('searchbox',name='Search devices')
    search.focus();search.press('x');assert page.locator('device-health-card tbody tr').count()==0
    search.press('Backspace');assert page.locator('device-health-card tbody tr').count()==1
    header=page.get_by_role('button',name='Reading',exact=True)
    header.focus();header.press('Enter')
    assert page.get_by_role('button',name='Reading ↑',exact=True).evaluate('(e)=>e.getRootNode().activeElement===e')
    page.get_by_role('button',name='Reading ↑',exact=True).press('Space')
    assert page.get_by_role('button',name='Reading ↓',exact=True).count()==1


def test_separate_instances_and_recreation(page):
    mount(page,config(type='number'))
    page.evaluate('''()=>{const cfg={devices:{include:['*']},columns:[{name:'Status',entity:'sensor.reading',type:'fault'}],default_filter:'critical'};window.other=document.createElement('device-health-card');other.setConfig(cfg);other.hass=h;document.body.append(other);window.old=card.shadowRoot.querySelector('tbody tr');}''')
    cards=page.locator('device-health-card')
    assert cards.first.locator('tbody tr').count()==1
    assert cards.nth(1).locator('tbody tr').count()==0
    cards.first.get_by_role('searchbox').fill('nonexistent')
    assert cards.first.locator('tbody tr').count()==0
    cards.nth(1).get_by_role('button',name='All (1)').click()
    assert cards.nth(1).locator('tbody .value').inner_text()=='Invalid state'
    assert cards.first.get_by_role('searchbox').input_value()=='nonexistent'
    page.evaluate('''()=>{for(let i=0;i<30;i++){const c=document.createElement('device-health-card');c.setConfig({devices:{include:['*']},columns:[{name:'Reading',entity:'sensor.reading'}]});c.hass=h;document.body.append(c);c.remove();}card.remove();other.remove();}''')
    assert cards.count()==0
    mount(page,config(type='number'),'43')
    assert reading(page).inner_text()=='43'
    assert page.get_by_role('searchbox').input_value()==''
