"""Parameterized boundary and negative-path tests through the public card API."""
import pytest


def config(**column):
    return {'devices': {'include': ['*']}, 'columns': [{'name': 'Reading', 'id': 'reading', 'entity': 'sensor.reading', **column}]}


def mount(page, cfg, state='42', attrs=None, **options):
    page.evaluate('''({cfg,state,attrs,options})=>{
      const h={devices:{d:{name:'Device'}},entities:{'sensor.reading':{device_id:'d'}},states:{'sensor.reading':{state,attributes:attrs}},...options};
      window.h=h;window.card=document.createElement('device-health-card');card.setConfig(cfg);card.hass=h;document.body.append(card);
    }''', {'cfg':cfg, 'state':state, 'attrs':attrs or {}, 'options':options})


def reading(page):
    return page.locator('device-health-card tbody .value')


@pytest.mark.parametrize('state,status,issues,critical', [
    ('-1','ok',0,0), ('59.999','ok',0,0), ('60','warning',1,0), ('60.001','warning',1,0),
    ('79.999','warning',1,0), ('80','critical',1,1), ('80.001','critical',1,1),
])
def test_threshold_boundary(page,state,status,issues,critical):
    mount(page, config(type='number',thresholds={'warning':60,'critical':80}),state)
    assert reading(page).evaluate('(e)=>e.classList.contains('+repr(status)+')')
    assert page.get_by_role('button',name=f'Issues ({issues})',exact=True).count()==1
    assert page.get_by_role('button',name=f'Critical ({critical})',exact=True).count()==1


@pytest.mark.parametrize('state,text', [('NaN','Invalid value'),('Infinity','Invalid value'),('-Infinity','Invalid value'),('1e309','Invalid value'),('','Invalid value'),('  ','Invalid value'),('12 °C','Invalid value'),('nope','Invalid value'),(42,'Invalid value'),(None,'Invalid value'),('unavailable','Unavailable'),('unknown','Unknown')])
def test_invalid_number(page,state,text):
    mount(page,config(type='number'),state)
    assert reading(page).inner_text()==text
    assert reading(page).evaluate('(e)=>e.classList.contains("unknown")')
    assert page.get_by_role('button',name='Issues (1)',exact=True).count()==1
    assert page.get_by_role('button',name='Unknown (1)',exact=True).count()==1
    assert page.get_by_role('button',name='Critical (0)',exact=True).count()==1


@pytest.mark.parametrize('polarity,state,text,status',[(p,s,'Fault' if s==p else 'OK','critical' if s==p else 'ok') for p in ('on','off') for s in ('on','off')]+[(p,s,t,'unknown') for p in ('on','off') for s,t in [('idle','Invalid state'),('true','Invalid state'),('ON','Invalid state'),('unknown','Unknown'),('unavailable','Unavailable')]])
def test_fault_polarity_and_invalid_states(page,polarity,state,text,status):
    mount(page,config(type='fault',alert_state=polarity),state)
    assert reading(page).inner_text()==text
    assert reading(page).evaluate('(e)=>e.classList.contains('+repr(status)+')')
    assert page.get_by_role('button',name=f'Critical ({int(status=="critical")})',exact=True).count()==1
    assert page.get_by_role('button',name=f'Unknown ({int(status=="unknown")})',exact=True).count()==1
    assert page.get_by_role('button',name=f'Issues ({int(status in ("unknown","critical"))})',exact=True).count()==1


@pytest.mark.parametrize('state,decimals,expected', [('12.345',2,'12.35 °C'),('12.6',0,'13 °C'),('-1.25',1,'-1.3 °C'),('1.2',6,'1.200000 °C'),('1.20',None,'1.2 °C'),('1e2',None,'100 °C')])
def test_number_formatting(page,state,decimals,expected):
    column={'type':'number'}
    if decimals is not None: column['decimals']=decimals
    mount(page,config(**column),state,{'unit_of_measurement':'°C'})
    assert reading(page).inner_text()==expected
    assert reading(page).evaluate('(e)=>e.classList.contains("neutral")')


@pytest.mark.parametrize('state,width',[('-10','0%'),('10','0%'),('20','50%'),('30','100%'),('40','100%')])
def test_bar_clamping(page,state,width):
    mount(page,config(type='number',bar={'min':10,'max':30}),state)
    assert page.locator('device-health-card .bar-fill').evaluate('(e)=>e.style.width')==width
    assert page.get_by_role('button',name='Issues (0)',exact=True).count()==1


def test_format_entity_state_callback_and_fallback(page):
    mount(page,config(type='value'),'12.5',{'unit_of_measurement':'W'})
    assert reading(page).inner_text()=='12.5 W'
    page.evaluate('card.hass={...h,formatEntityState:s=>"12,5 watt"}')
    assert reading(page).inner_text()=='12,5 watt'
    page.evaluate('card.hass={...h,formatEntityState:s=>null}')
    assert reading(page).inner_text()=='12.5 W'


def test_registry_entry_without_state(page):
    mount(page,config(type='number'),states={})
    assert reading(page).inner_text()=='Unavailable'
    assert page.get_by_role('button',name='Unknown (1)',exact=True).count()==1


@pytest.mark.parametrize('required',[False,True])
def test_disabled_entity_is_absent(page,required):
    mount(page,config(type='number',required=required),entities={'sensor.reading':{'device_id':'d','disabled_by':'user'}})
    assert reading(page).inner_text()==('Missing' if required else '—')
    assert page.get_by_role('button',name=f'Unknown ({int(required)})',exact=True).count()==1
