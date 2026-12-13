"""Exercise editor actions that the original smoke tests did not use."""


def test_card_picker_and_layout_contract(page):
    info=page.evaluate('''()=>{const C=customElements.get('device-health-card');const cfg=C.getStubConfig(), second=C.getStubConfig();cfg.columns[0].name='Changed';const c=document.createElement('device-health-card');c.setConfig(second);document.body.append(c);const before=c.getCardSize();const h={devices:{},entities:{},states:{}};for(let i=0;i<8;i++){h.devices[i]={name:'Device '+i,manufacturer:'Shelly'};}c.hass=h;return {before,after:c.getCardSize(),grid:c.getGridOptions(),name:second.columns[0].name,entries:window.customCards.filter(x=>x.type==='device-health-card').length,rows:c.shadowRoot.querySelectorAll('tbody tr').length};}''')
    assert info=={'before':3,'after':11,'grid':{'columns':12,'min_columns':6,'rows':'auto'},'name':'Temperature','entries':1,'rows':8}


def test_editor_configuration_actions(page):
    page.evaluate('''()=>{
      window.cfg={devices:{include:[{id:'d'},{name:'*'}],exclude:[{name:'Unused'}]},columns:[{id:'temp',name:'Temp',type:'number',match:[{entity:'sensor.r'},{entity:'sensor.*'}],bar:{min:0,max:100},decimals:1},{id:'fault',name:'Fault',type:'fault',entity:'binary_sensor.f'}]};
      window.h={devices:{d:{name:'Device'}},entities:{'sensor.r':{device_id:'d'},'binary_sensor.f':{device_id:'d'}},states:{'sensor.r':{state:'42',attributes:{}},'binary_sensor.f':{state:'off',attributes:{}}}};
      window.ed=customElements.get('device-health-card').getConfigElement();ed.setConfig(cfg);ed.hass=h;document.body.append(ed);window.changes=[];ed.addEventListener('config-changed',e=>changes.push(e.detail.config));
    }''')
    ed=page.locator('device-health-card-editor')
    ed.get_by_text('General',exact=True).click()
    ed.get_by_label('Default sort column').select_option('fault')
    ed.get_by_label('Sort direction').select_option('desc')
    assert page.evaluate('changes.at(-1).sort')=={'by':'fault','direction':'desc'}
    ed.get_by_text('Devices',exact=True).click()
    ed.get_by_text('Include devices',exact=True).click()
    ed.get_by_role('button',name='Remove device',exact=True).click()
    assert page.evaluate('changes.at(-1).devices.include')==[{'name':'*'}]
    ed.get_by_text('Exclude devices',exact=True).click()
    panel=ed.locator('details:has(> summary:text-is("Exclude devices"))')
    panel.get_by_role('button',name='Remove rule',exact=True).click()
    assert page.evaluate('changes.at(-1).devices.exclude')==[]
    ed.get_by_text('Columns',exact=True).click()
    col=ed.locator('.column').first;col.locator('summary').click()
    col.get_by_label('Required sensor (flag if missing)').check()
    assert page.evaluate('changes.at(-1).columns[0].required') is True
    decimal=col.get_by_label('Decimal places (blank = HA default)');decimal.fill('3');decimal.press('Tab')
    assert page.evaluate('changes.at(-1).columns[0].decimals')==3
    decimal.fill('');decimal.press('Tab');assert page.evaluate('!("decimals" in changes.at(-1).columns[0])')
    bar=col.get_by_label('Bar maximum');bar.fill('120');bar.press('Tab')
    assert page.evaluate('changes.at(-1).columns[0].bar.max')==120
    col.locator('.rule').first.get_by_role('button',name='↓',exact=True).click()
    assert page.evaluate('changes.at(-1).columns[0].match[0].entity')=='sensor.*'
    col.locator('.rule').first.get_by_role('button',name='Remove rule').click()
    assert page.evaluate('changes.at(-1).columns[0].match')==[{'entity':'sensor.r'}]
    col.get_by_label('Display type').select_option('fault')
    assert page.evaluate('!("bar" in changes.at(-1).columns[0])')
    col.get_by_label('Fault when state is').select_option('off')
    assert page.evaluate('changes.at(-1).columns[0].alert_state')=='off'
    col.get_by_label('Display type').select_option('value')
    assert page.evaluate('!("alert_state" in changes.at(-1).columns[0])')
    second=ed.locator('.column').last;second.locator('summary').click()
    second.get_by_role('button',name='↑ Move up').click()
    assert page.evaluate('changes.at(-1).columns.map(c=>c.id)')==['fault','temp']
    ed.locator('.column').first.get_by_role('button',name='Remove',exact=True).click()
    assert page.evaluate('changes.at(-1).sort.by')=='device'
