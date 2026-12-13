"""Deterministic optimization regressions: assert work avoided, not wall-clock speed."""
import pytest
from playwright.sync_api import expect
from test_diagnostics import mount, reading, config


def test_only_changed_cell_reformatted_and_dom_preserved(page):
    page.evaluate('''()=>{
      window.calls=[];window.h={devices:{a:{name:'Alpha'},b:{name:'Beta'}},entities:{'sensor.a':{device_id:'a'},'sensor.b':{device_id:'b'},'sensor.a_extra':{device_id:'a'}},states:{'sensor.a':{state:'10',attributes:{}},'sensor.b':{state:'20',attributes:{}},'sensor.a_extra':{state:'0',attributes:{}}},formatEntityState:s=>{calls.push(s.state);return s.state}};
      window.card=document.createElement('device-health-card');card.setConfig({devices:{include:['*']},columns:[{name:'Value',entity:['sensor.a','sensor.b']}]});card.hass=h;document.body.append(card);
      window.root=card.shadowRoot;window.first=root.querySelector('tbody tr');window.second=first.nextElementSibling;window.header=root.querySelector('thead tr');window.button=second.querySelector('.value');window.plan=card._plans[0].cells[0].match;calls.length=0;button.focus();
      h={...h,states:{...h.states,'sensor.a_extra':{state:'1',attributes:{}}}};card.hass=h;
    }''')
    assert page.evaluate('calls')==[]
    assert page.evaluate('plan===card._plans[0].cells[0].match && first===root.querySelector("tbody tr")')
    page.evaluate('h={...h,states:{...h.states,"sensor.a":{state:"11",attributes:{}}}};card.hass=h')
    assert page.evaluate('calls')==['11']
    expect(reading(page)).to_have_text(['11', '20'], use_inner_text=True)
    assert page.evaluate('first===root.querySelector("tbody tr") && second===first.nextElementSibling && header===root.querySelector("thead tr") && button===second.querySelector(".value") && root.activeElement===button')
    page.evaluate('window.before=first.querySelector(".value");h={...h,states:{...h.states,"sensor.a":{...h.states["sensor.a"],last_updated:"now"}}};card.hass=h')
    assert page.evaluate('before===first.querySelector(".value")')


@pytest.mark.parametrize('mode',['single','multiple'])
@pytest.mark.parametrize('field,attr',[('name','friendly_name'),('device_class','device_class')])
def test_dynamic_match_gains_loses_and_replaces_candidates(page,mode,field,attr):
    cfg={'devices':{'include':['*']},'columns':[{'name':'Reading','type':'number','match_mode':mode,'match':[{field:'match'}]}]}
    mount(page,cfg,entities={'sensor.reading':{'device_id':'d'},'sensor.other':{'device_id':'d'}},states={'sensor.reading':{'state':'42','attributes':{attr:'match'}},'sensor.other':{'state':'12','attributes':{attr:'no'}}})
    assert reading(page).all_inner_texts()==['42']
    page.evaluate('''attr=>{h={...h,states:{...h.states,'sensor.other':{state:'12',attributes:{[attr]:'match'}}}};card.hass=h}''',attr)
    expect(reading(page)).to_have_text(['Ambiguous'] if mode=='single' else ['42', '12'], use_inner_text=True)
    page.evaluate('''attr=>{h={...h,states:{...h.states,'sensor.reading':{state:'42',attributes:{[attr]:'no'}}}};card.hass=h}''',attr)
    assert reading(page).all_inner_texts()==['12']
    page.evaluate('''attr=>{h={...h,states:{...h.states,'sensor.other':{state:'12',attributes:{[attr]:'no'}}}};card.hass=h}''',attr)
    assert reading(page).all_inner_texts()==['—']


def test_static_match_invalidates_on_registry_replacement_and_state_removal(page):
    mount(page,config(type='number'))
    page.evaluate('h={...h,states:{}};card.hass=h')
    assert reading(page).inner_text()=='Unavailable'
    page.evaluate('h={...h,states:{"sensor.reading":{state:"99",attributes:{}}}};card.hass=h')
    assert reading(page).inner_text()=='99'
    page.evaluate('h={...h,entities:{}};card.hass=h')
    assert reading(page).inner_text()=='—'
    page.evaluate('h={...h,entities:{"sensor.reading":{device_id:"d"}}};card.hass=h')
    assert reading(page).inner_text()=='99'
    page.evaluate('h={...h,devices:{d:{name:"Renamed"}}};card.hass=h')
    assert page.locator('device-health-card tbody .device').inner_text()=='Renamed'


def test_incremental_reorder_filter_and_config_replacement(page):
    page.evaluate('''()=>{window.h={devices:{a:{name:'Alpha'},b:{name:'Beta'},c:{name:'Gamma'}},entities:{'sensor.a':{device_id:'a'},'sensor.b':{device_id:'b'},'sensor.c':{device_id:'c'}},states:{'sensor.a':{state:'10',attributes:{}},'sensor.b':{state:'20',attributes:{}},'sensor.c':{state:'30',attributes:{}}}};window.cfg={devices:{include:['*']},columns:[{id:'r',name:'Reading',entity:'sensor.*',type:'number',thresholds:{warning:40,critical:50}}],sort:{by:'r',direction:'asc'}};window.card=document.createElement('device-health-card');card.setConfig(cfg);card.hass=h;document.body.append(card);window.root=card.shadowRoot;window.a=root.querySelector('tbody tr');window.b=a.nextElementSibling;window.c=b.nextElementSibling;}''')
    page.evaluate('h={...h,states:{...h.states,"sensor.a":{state:"60",attributes:{}}}};card.hass=h')
    names=page.locator('device-health-card tbody .device')
    assert names.all_inner_texts()==['Beta','Gamma','Alpha']
    assert page.evaluate('b===root.querySelector("tbody tr") && b.nextElementSibling===c && c.nextElementSibling===a')
    page.get_by_role('button',name='Critical (1)').click()
    assert names.all_inner_texts()==['Alpha']
    page.evaluate('h={...h,states:{...h.states,"sensor.a":{state:"1",attributes:{}}}};card.hass=h')
    assert names.count()==0
    page.evaluate('h={...h,states:{...h.states,"sensor.b":{state:"100",attributes:{}}}};card.hass=h')
    assert names.all_inner_texts()==['Beta']
    page.evaluate('card.setConfig({...cfg,columns:[{id:"r",name:"Renamed",entity:"sensor.*",type:"number"},{name:"Other",entity:"sensor.none"}]})')
    page.get_by_role('button',name='All (3)').click()
    assert names.all_inner_texts()==['Alpha','Gamma','Beta']
    assert page.locator('device-health-card tbody tr').first.locator('td').count()==3
    assert page.get_by_role('button',name='Renamed ↑').count()==1


def test_format_context_invalidates_value_cells_without_state_changes(page):
    mount(page,config(type='value'))
    page.evaluate('window.prefix="A";window.format=s=>prefix+s.state;h={...h,formatEntityState:format,locale:{language:"en"}};card.hass=h')
    assert reading(page).inner_text()=='A42'
    page.evaluate('prefix="B";h={...h,locale:{language:"nl"}};card.hass=h')
    assert reading(page).inner_text()=='B42'


def test_static_multiple_labels_and_units_update_on_state_replacement(page):
    cfg={'devices':{'include':['*']},'columns':[{'name':'Reading','type':'number','match_mode':'multiple','entity':'sensor.*'}]}
    mount(page,cfg,entities={'sensor.reading':{'device_id':'d'},'sensor.other':{'device_id':'d'}},states={'sensor.reading':{'state':'42','attributes':{'friendly_name':'Core','unit_of_measurement':'°C'}},'sensor.other':{'state':'12','attributes':{'friendly_name':'Other','unit_of_measurement':'°C'}}})
    expect(reading(page)).to_have_text(['42 °C', '12 °C'], use_inner_text=True)
    page.evaluate('h={...h,states:{...h.states,"sensor.other":{state:"12",attributes:{friendly_name:"Radio",unit_of_measurement:"K"}}}};card.hass=h')
    expect(reading(page)).to_have_text(['42 °C', '12 K'], use_inner_text=True)
    expect(page.locator('device-health-card .reading-label')).to_have_text(['Core', 'Radio'], use_inner_text=True)
