"""Device links use registry identity and preserve native navigation behavior."""
import pytest
from test_diagnostics import config, mount, reading


def test_duplicate_names_have_distinct_registry_links(page):
    mount(page, config(type='number'), devices={
        'id-one': {'name':'Original', 'name_by_user':'Server Rack', 'area_id':'a'},
        'id-two': {'name':'Server Rack'},
    }, areas={'a':{'name':'Study'}}, entities={
        'sensor.reading':{'device_id':'id-one'},
    })
    links=page.get_by_role('link', name='Server Rack', exact=True)
    assert links.count()==2
    assert set(links.evaluate_all('(links)=>links.map(l=>l.getAttribute("href"))'))=={
        '/config/devices/device/id-one','/config/devices/device/id-two',
    }
    assert page.locator('.area span').inner_text()=='Study'
    assert page.locator('.area a').count()==0


@pytest.mark.parametrize('activation', ['click','keyboard','new-tab'])
def test_device_link_activation(page, activation):
    # The test environment blocks page navigation. Capture the native click
    # at the document boundary, and prevent it only in the test harness.
    page.evaluate("""()=>{const base=document.createElement('base');base.href='http://ha.test/lovelace/home';document.head.append(base);
      window.activations=[];document.addEventListener('click',e=>{const link=e.composedPath()[0];if(link.matches('a.device')){activations.push({url:link.href,prevented:e.defaultPrevented,ctrl:e.ctrlKey});e.preventDefault();}});}""")
    mount(page,config(type='number'))
    link=page.get_by_role('link',name='Device',exact=True)
    assert link.get_attribute('target') is None
    if activation=='keyboard':
        link.focus()
        assert link.evaluate('(e)=>e.getRootNode().activeElement===e')
        link.press('Enter')
    else:
        link.click(modifiers=['Control'] if activation=='new-tab' else [])
    assert page.evaluate('activations')==[{'url':'http://ha.test/config/devices/device/d','prevented':False,'ctrl':activation=='new-tab'}]


def test_link_survives_incremental_updates_and_sensor_click(page):
    mount(page,config(type='number'))
    page.evaluate('''()=>{window.savedLink=card.shadowRoot.querySelector('a.device');window.events=[];card.addEventListener('hass-more-info',e=>events.push(e.detail.entityId));}''')
    page.get_by_role('link',name='Device').focus()
    page.evaluate('card.hass={...h,states:{"sensor.reading":{state:"43",attributes:{}}}}')
    assert reading(page).inner_text()=='43'
    assert page.evaluate('savedLink===card.shadowRoot.querySelector("a.device") && card.shadowRoot.activeElement===savedLink')
    reading(page).click()
    assert page.evaluate('events')==['sensor.reading']
    page.evaluate('card.hass={...h,devices:{d:{name:"Renamed"}}}')
    assert page.get_by_role('link',name='Renamed').get_attribute('href')=='/config/devices/device/d'


def test_device_link_decoration_only_on_hover(page):
    mount(page, config(type='number'))
    link = page.get_by_role('link', name='Device', exact=True)
    style = "(e)=>{const s=getComputedStyle(e);return [s.textDecorationLine,s.color,s.textDecorationColor]}"
    assert link.evaluate(style)[:2] == ['none', 'rgb(34, 34, 34)']
    link.hover()
    assert link.evaluate(style) == ['underline', 'rgb(0, 136, 170)', 'rgb(0, 136, 170)']
    page.mouse.move(1100, 750)
    assert link.evaluate(style)[:2] == ['none', 'rgb(34, 34, 34)']
    link.focus()
    assert link.evaluate('(e)=>getComputedStyle(e).outlineStyle') == 'solid'
