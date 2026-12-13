"""Synthetic workloads, with measurements rather than hardware-specific speed gates."""
import json
import os
from pathlib import Path
import pytest

@pytest.mark.performance
@pytest.mark.parametrize('devices,entities',[(25,250),(100,2000),(500,10000),(1000,25000)])
def test_registry_and_update_workload(page,devices,entities):
    result=page.evaluate('''({devices,entities})=>{
      const h={devices:{},entities:{},states:{}};const kinds=['temp','overheat','overpower','overvoltage','overcurrent'];const per=entities/devices;
      for(let i=0;i<devices;i++){h.devices['d'+i]={name:'Device '+i,manufacturer:'Synthetic'};for(let j=0;j<per;j++){const kind=kinds[j]||'other'+j;const id=(j===0||j>=5?'sensor.':'binary_sensor.')+'d'+i+'_'+kind;h.entities[id]={device_id:'d'+i};h.states[id]={state:j===0?'40':j<5?'off':'10',attributes:{}};}}
      const cfg={devices:{include:['*']},columns:kinds.map((k,i)=>({name:k,entity:'*_'+k,type:i?'fault':'number'}))};const c=document.createElement('device-health-card');c.setConfig(cfg);document.body.append(c);const t=performance.now();c.hass=h;const root=c.shadowRoot;const count=root.querySelectorAll('tbody tr').length;root.querySelector('tbody').getBoundingClientRect();const initial=performance.now()-t;
      const first=root.querySelector('tbody tr');const u=performance.now();c.hass={...h,states:{...h.states,'sensor.d0_other5':{state:'999',attributes:{}}}};const unchanged=performance.now()-u;const preserved=first===root.querySelector('tbody tr');const updates=[];
      for(let i=0;i<5;i++){const state=String(41+i);const n=performance.now();c.hass={...h,states:{...h.states,'sensor.d0_temp':{state,attributes:{}}}};root.querySelector('tbody').getBoundingClientRect();updates.push(performance.now()-n);}
      const final=root.querySelector('tbody .value').textContent;c.remove();return {devices,entities,initial_ms:initial,unchanged_ms:unchanged,updates_ms:updates,rows:count,preserved,final};
    }''',{'devices':devices,'entities':entities})
    assert result['rows']==devices
    assert result['preserved'], 'Unrelated state change rebuilt table'
    assert result['final']=='45'
    print(json.dumps(result))
    if os.getenv('DHC_PERF_DIR'):
        d=Path(os.environ['DHC_PERF_DIR']);d.mkdir(parents=True,exist_ok=True);(d/f'{devices}.json').write_text(json.dumps(result,indent=2))

@pytest.mark.performance
def test_repeated_mount_heap_sample(page,request):
    if request.config.getoption('--engine')!='chromium': pytest.skip('CDP heap metrics require Chromium')
    cdp=page.context.new_cdp_session(page)
    cdp.send('HeapProfiler.collectGarbage');before=cdp.send('Runtime.getHeapUsage')['usedSize']
    page.evaluate('''()=>{const h={devices:{d:{name:'Device'}},entities:{'sensor.r':{device_id:'d'}},states:{'sensor.r':{state:'42',attributes:{}}}};const cfg={devices:{include:['*']},columns:[{name:'Reading',entity:'sensor.r'}]};for(let i=0;i<100;i++){const c=document.createElement('device-health-card');c.setConfig(cfg);c.hass=h;document.body.append(c);c.remove();}}''')
    cdp.send('HeapProfiler.collectGarbage');after=cdp.send('Runtime.getHeapUsage')['usedSize'];cdp.detach()
    assert page.locator('device-health-card').count()==0
    result={'cycles':100,'heap_before_bytes':before,'heap_after_bytes':after,'delta_bytes':after-before}
    print(json.dumps(result))
    if os.getenv('DHC_PERF_DIR'):
        d=Path(os.environ['DHC_PERF_DIR']);d.mkdir(parents=True,exist_ok=True);(d/'heap.json').write_text(json.dumps(result,indent=2))
