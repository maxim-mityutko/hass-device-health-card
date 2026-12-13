"""Metadata cache and reconnect regressions with delayed WebSocket responses."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from quality_support import JS, launch, start_coverage, stop_coverage

with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content('<style>ha-card{display:block}</style>')
    coverage = start_coverage(page)
    page.add_script_tag(path=str(JS))
    page.evaluate('''() => {
      window.calls=0; window.entries=[{entry_id:'s',domain:'shelly'},{entry_id:'o',domain:'tplink_omada'}];
      window.h={connection:{},devices:{a:{name:'Rack',config_entries:['s']},b:{name:'Rack',config_entries:['o']}},entities:{'sensor.rack_temp':{device_id:'a'},'sensor.omada_temp':{device_id:'b'}},states:{'sensor.rack_temp':{state:'40',attributes:{}},'sensor.omada_temp':{state:'99',attributes:{}}},callWS:async()=>{calls++;return entries}};
      window.config={devices:{include:[{integration:'shelly'}]},columns:[{name:'Temperature',type:'number',entity:'sensor.*_temp'}]};
      window.card=document.createElement('device-health-card');card.setConfig(config);card.hass=h;document.body.append(card);
    }''')
    rows=page.locator('device-health-card tbody tr')
    notice=page.locator('device-health-card .metadata-notice')
    rows.get_by_text('40',exact=True).wait_for()
    assert rows.count()==1 and page.evaluate('calls')==1
    # New registry object with identical config-entry IDs must not trigger a request.
    page.evaluate('''() => {h={...h,devices:structuredClone(h.devices),states:{...h.states,'sensor.rack_temp':{state:'41',attributes:{}}}};card.hass=h;}''')
    rows.get_by_text('41',exact=True).wait_for()
    assert page.evaluate('calls')==1 and not notice.is_visible()
    # New connection: delayed metadata, but the known membership and live values remain usable.
    page.evaluate('''() => {h={...h,connection:{},callWS:()=>{calls++;return new Promise(resolve=>window.finish=resolve)},states:{...h.states,'sensor.rack_temp':{state:'42',attributes:{}}}};card.hass=h;}''')
    notice.get_by_text('Refreshing integration metadata; using cached integration metadata.').wait_for()
    assert rows.get_by_text('42',exact=True).is_visible() and rows.count()==1
    page.evaluate('card.hass={...h,states:{...h.states}}')
    assert page.evaluate('calls')==2
    page.evaluate('finish(entries)')
    notice.wait_for(state='hidden')
    assert rows.get_by_text('42',exact=True).is_visible()
    # Hung request on a further connection: timeout, then retry on a subsequent HA update.
    page.evaluate('''() => {h={...h,connection:{},callWS:()=>{calls++;return new Promise(()=>{})}};card.hass=h;}''')
    notice.get_by_text('Integration refresh failed; using cached integration metadata.').wait_for()
    assert rows.count()==1 and rows.first.is_visible()
    page.evaluate('card.hass=h')
    assert page.evaluate('calls')==3
    # Advance only the retry clock, not the actual request timeout.
    page.evaluate('''() => {const now=Date.now;Date.now=()=>now()+6000;h={...h,callWS:async()=>{calls++;return entries}};card.hass=h;}''')
    notice.wait_for(state='hidden')
    assert page.evaluate('calls')==4 and rows.first.is_visible()
    # A genuinely new config-entry ID must invalidate the old mapping and fail closed until loaded.
    page.evaluate('''() => {h={...h,devices:{...h.devices,c:{name:'New',config_entries:['n']}},callWS:()=>{calls++;return new Promise(resolve=>window.finish=resolve)}};card.hass=h;}''')
    page.get_by_text('Loading integration metadata…',exact=True).wait_for()
    assert not rows.first.is_visible()
    page.evaluate('finish([...entries,{entry_id:"n",domain:"shelly"}])')
    page.wait_for_function('card.shadowRoot.querySelectorAll("tbody tr").length===2')
    assert rows.first.is_visible() and page.evaluate('calls')==5
    assert not errors, errors
    stop_coverage(coverage)
    browser.close()
print('PASS: registry replacement, delayed reconnect, live readings, request timeout, cooldown retry, new entry invalidation')
