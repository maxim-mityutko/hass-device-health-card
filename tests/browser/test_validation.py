import pytest
from test_diagnostics import config, mount

BASE=config(type='number')

def with_column(**fields):
    return {**BASE,'columns':[{**BASE['columns'][0],**fields}]}

BAD=[
 ('null-config',None,'Expected card configuration'),('array-config',[],'Expected card configuration'),
 ('missing-devices',{'columns':BASE['columns']},'devices.include'),('empty-include',{**BASE,'devices':{'include':[]}},'devices.include'),
 ('invalid-include',{**BASE,'devices':{'include':'*'}},'devices.include'),('invalid-exclude',{**BASE,'devices':{'include':['*'],'exclude':'*'}},'devices.exclude'),
 ('empty-columns',{**BASE,'columns':[]},'columns must'),('invalid-columns',{**BASE,'columns':{}},'columns must'),
 ('null-column',{**BASE,'columns':[None]},'.name'),('blank-name',with_column(name=' '),'.name'),('numeric-name',with_column(name=1),'.name'),
 ('empty-id',with_column(id=''),'.id'),('numeric-id',with_column(id=5),'.id'),('reserved-device',with_column(id='device'),'.id'),('reserved-status',with_column(id='status'),'.id'),
 ('duplicate-id',{**BASE,'columns':BASE['columns']*2},'.id'),('type',with_column(type='bad'),'.type'),('match-mode',with_column(match_mode='bad'),'.match_mode'),('layout',with_column(multi_layout='bad'),'.multi_layout'),
 ('both-selectors',with_column(match=['sensor.*']), 'use match or inline'),('empty-inline',{**BASE,'columns':[{'name':'x'}]},'.match[0]'),
 ('empty-match',{**BASE,'columns':[{'name':'x','match':[]}]},'.match'),('invalid-match',{**BASE,'columns':[{'name':'x','match':'sensor.*'}]},'.match'),
 ('equal-threshold',with_column(thresholds={'warning':2,'critical':2}),'.thresholds'),('reversed-threshold',with_column(thresholds={'warning':3,'critical':2}),'.thresholds'),('string-threshold',with_column(thresholds={'warning':'1','critical':2}),'.thresholds'),('missing-threshold',with_column(thresholds={'warning':1}),'.thresholds'),('wrong-threshold-type',with_column(type='value',thresholds={'warning':1,'critical':2}),'.thresholds'),
 ('equal-bar',with_column(bar={'min':2,'max':2}),'.bar'),('reverse-bar',with_column(bar={'min':3,'max':2}),'.bar'),('invalid-bar',with_column(bar={'min':0,'max':'2'}),'.bar'),('wrong-bar-type',with_column(type='fault',bar={'min':0,'max':2}),'.bar'),
 ('negative-decimals',with_column(decimals=-1),'.decimals'),('excess-decimals',with_column(decimals=7),'.decimals'),('fractional-decimals',with_column(decimals=1.5),'.decimals'),('string-decimals',with_column(decimals='2'),'.decimals'),('wrong-decimals-type',with_column(type='value',decimals=2),'.decimals'),
 ('wrong-alert-state',with_column(type='fault',alert_state='bad'),'.alert_state'),('yaml-boolean-alert-state',with_column(type='fault',alert_state=True),'.alert_state'),('wrong-alert-type',with_column(alert_state='on'),'.alert_state'),
 ('unknown-sort',{**BASE,'sort':{'by':'nonexistent'}},'sort:'),('invalid-sort-direction',{**BASE,'sort':{'by':'device','direction':'up'}},'sort:'),('invalid-sort-object',{**BASE,'sort':'device'},'sort:'),('invalid-filter',{**BASE,'default_filter':'none'},'default_filter'),
]
for i,r in enumerate([{},None,42,[],{'bogus':'x'},{'name':''},{'name':[]},{'name':['x','']},{'name':['x',1]},{'name':False}]):
    BAD.append((f'device-selector-{i}',{**BASE,'devices':{'include':[r]}},'devices.include[0]'))
for i,r in enumerate([{},None,42,[],{'bogus':'x'},{'entity':''},{'entity':[]},{'entity':['x','']},{'entity':['x',1]}]):
    BAD.append((f'entity-selector-{i}',{**BASE,'columns':[{'name':'x','match':[r]}]},'columns[0].match[0]'))

@pytest.mark.parametrize('case,bad,message',BAD,ids=[x[0] for x in BAD])
def test_invalid_config_retains_previous_card(page,case,bad,message):
    mount(page,BASE)
    before=page.locator('device-health-card tbody').inner_text()
    error=page.evaluate('bad=>{try{card.setConfig(bad);return null}catch(e){return e.message}}',bad)
    assert error and message in error
    page.evaluate('card.hass={...h,states:{"sensor.reading":{state:"43",attributes:{}}}}')
    assert '43' in page.locator('device-health-card tbody').inner_text()
    assert '42' in before

@pytest.mark.parametrize('flag',[False,True])
def test_legacy_visibility_and_status_sort(page,flag):
    mount(page,{**BASE,'show_controls':flag,'show_status':True,'sort':{'by':'status','direction':'desc'}})
    assert page.locator('device-health-card .search').is_visible()==flag
    assert page.locator('device-health-card .filters').is_visible()==flag
    assert page.locator('device-health-card th').first.get_attribute('aria-sort')=='descending'
    assert page.get_by_role('columnheader',name='Status',exact=True).count()==0
    page.evaluate('flag=>card.setConfig({...card._config,show_controls:flag,show_search:!flag,show_filters:flag,columns:[{name:"Reading",entity:"sensor.reading"}] ,sort:{by:"device"}})',flag)
    assert page.locator('device-health-card .search').is_visible()!=flag
    assert page.locator('device-health-card .filters').is_visible()==flag
