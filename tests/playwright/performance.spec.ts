import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, browserExpression } from './support.ts';

function report(name: string, result: unknown) {
    console.log(JSON.stringify(result));
    if (process.env.DHC_PERF_DIR) {
        mkdirSync(process.env.DHC_PERF_DIR, { recursive: true });
        writeFileSync(
            resolve(process.env.DHC_PERF_DIR, `${name}.json`),
            JSON.stringify(result, null, 2),
        );
    }
}

for (const [devices, entities] of [
    [25, 250],
    [100, 2000],
    [500, 10000],
    [1000, 25000],
]) {
    test(`@performance registry and update workload ${devices}/${entities}`, async ({
        page,
        browserName,
    }) => {
        test.skip(browserName !== 'chromium', 'Performance baseline uses Chromium');
        const result = await page.evaluate(
            browserExpression(`({devices,entities})=>{
      const h={devices:{},entities:{},states:{}};const kinds=['temp','overheat','overpower','overvoltage','overcurrent'];const per=entities/devices;
      for(let i=0;i<devices;i++){h.devices['d'+i]={name:'Device '+i,manufacturer:'Synthetic'};for(let j=0;j<per;j++){const kind=kinds[j]||'other'+j;const id=(j===0||j>=5?'sensor.':'binary_sensor.')+'d'+i+'_'+kind;h.entities[id]={device_id:'d'+i};h.states[id]={state:j===0?'40':j<5?'off':'10',attributes:{}};}}
      const cfg={devices:{include:['*']},columns:kinds.map((k,i)=>({name:k,entity:'*_'+k,type:i?'fault':'number'}))};const c=document.createElement('device-health-card');c.setConfig(cfg);document.body.append(c);const t=performance.now();c.hass=h;const root=c.shadowRoot;const count=root.querySelectorAll('tbody tr').length;root.querySelector('tbody').getBoundingClientRect();const initial=performance.now()-t;
      const first=root.querySelector('tbody tr');const u=performance.now();c.hass={...h,states:{...h.states,'sensor.d0_other5':{state:'999',attributes:{}}}};const unchanged=performance.now()-u;const preserved=first===root.querySelector('tbody tr');const updates=[];
      for(let i=0;i<5;i++){const state=String(41+i);const n=performance.now();c.hass={...h,states:{...h.states,'sensor.d0_temp':{state,attributes:{}}}};root.querySelector('tbody').getBoundingClientRect();updates.push(performance.now()-n);}
      const final=root.querySelector('tbody .value').textContent;c.remove();return {devices,entities,initial_ms:initial,unchanged_ms:unchanged,updates_ms:updates,rows:count,preserved,final};
    }`),
            { devices, entities },
        );
        assert.equal(result.rows, devices);
        assert.ok(result.preserved, 'Unrelated state change rebuilt table');
        assert.equal(result.final, '45');
        report(String(devices), result);
    });
}

test('@performance repeated mount heap sample', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP heap metrics require Chromium');
    const cdp = await page.context().newCDPSession(page);
    try {
        await cdp.send('HeapProfiler.collectGarbage');
        const before = (await cdp.send('Runtime.getHeapUsage')).usedSize;
        await page.evaluate(
            "()=>{const h={devices:{d:{name:'Device'}},entities:{'sensor.r':{device_id:'d'}},states:{'sensor.r':{state:'42',attributes:{}}}};const cfg={devices:{include:['*']},columns:[{name:'Reading',entity:'sensor.r'}]};for(let i=0;i<100;i++){const c=document.createElement('device-health-card');c.setConfig(cfg);c.hass=h;document.body.append(c);c.remove();}}",
        );
        await cdp.send('HeapProfiler.collectGarbage');
        const after = (await cdp.send('Runtime.getHeapUsage')).usedSize;
        assert.equal(await page.locator('device-health-card').count(), 0);
        report('heap', {
            cycles: 100,
            heap_before_bytes: before,
            heap_after_bytes: after,
            delta_bytes: after - before,
        });
    } finally {
        await cdp.detach();
    }
});
