import assert from 'node:assert/strict';
import { isDeepStrictEqual as equal } from 'node:util';
import { test, config, mount, reading, browserExpression } from './support.ts';
test('test_duplicate_names_have_distinct_registry_links', async ({ page }) => {
    await mount(page, config({ type: 'number' }), {
        devices: {
            'id-one': { name: 'Original', name_by_user: 'Server Rack', area_id: 'a' },
            'id-two': { name: 'Server Rack' },
        },
        areas: { a: { name: 'Study' } },
        entities: { 'sensor.reading': { device_id: 'id-one' } },
    });
    let links = page.getByRole('link', { name: 'Server Rack', exact: true });
    assert.deepEqual(await links.count(), 2);
    assert.deepEqual(
        new Set(
            await links.evaluateAll(
                browserExpression('(links)=>links.map(l=>l.getAttribute("href"))'),
            ),
        ),
        new Set(['/config/devices/device/id-one', '/config/devices/device/id-two']),
    );
    assert.deepEqual((await page.locator('.area span').innerText()).trim(), 'Study');
    assert.deepEqual(await page.locator('.area a').count(), 0);
});

for (const params of [
    { activation: 'click' },
    { activation: 'keyboard' },
    { activation: 'new-tab' },
]) {
    test('test_device_link_activation' + ' ' + JSON.stringify(params), async ({ page }) => {
        const { activation } = params;
        await page.evaluate(
            browserExpression(`()=>{const base=document.createElement('base');base.href='http://ha.test/lovelace/home';document.head.append(base);
      window.activations=[];document.addEventListener('click',e=>{const link=e.composedPath()[0];if(link.matches('a.device')){activations.push({url:link.href,prevented:e.defaultPrevented,ctrl:e.ctrlKey});e.preventDefault();}});}`),
        );
        await mount(page, config({ type: 'number' }), {});
        let link = page.getByRole('link', { name: 'Device', exact: true });
        assert.ok(
            (await link.getAttribute('target')) === null,
            "link.get_attribute('target') is None",
        );
        if (equal(activation, 'keyboard')) {
            await link.focus();
            assert.ok(
                await link.evaluate(browserExpression('(e)=>e.getRootNode().activeElement===e')),
                "link.evaluate('(e)=>e.getRootNode().activeElement===e')",
            );
            await link.press('Enter');
        } else {
            await link.click({ modifiers: equal(activation, 'new-tab') ? ['Control'] : [] });
        }
        assert.deepEqual(await page.evaluate('activations'), [
            {
                url: 'http://ha.test/config/devices/device/d',
                prevented: false,
                ctrl: equal(activation, 'new-tab'),
            },
        ]);
    });
}

test('test_link_survives_incremental_updates_and_sensor_click', async ({ page }) => {
    await mount(page, config({ type: 'number' }), {});
    await page.evaluate(
        browserExpression(
            "()=>{window.savedLink=card.shadowRoot.querySelector('a.device');window.events=[];card.addEventListener('hass-more-info',e=>events.push(e.detail.entityId));}",
        ),
    );
    await page.getByRole('link', { name: 'Device' }).focus();
    await page.evaluate('card.hass={...h,states:{"sensor.reading":{state:"43",attributes:{}}}}');
    assert.deepEqual((await reading(page).innerText()).trim(), '43');
    assert.ok(
        await page.evaluate(
            'savedLink===card.shadowRoot.querySelector("a.device") && card.shadowRoot.activeElement===savedLink',
        ),
        'page.evaluate(\'savedLink===card.shadowRoot.querySelector("a.device") && card.shadowRoot.activeElement===savedLink\')',
    );
    await reading(page).click();
    assert.deepEqual(await page.evaluate('events'), ['sensor.reading']);
    await page.evaluate('card.hass={...h,devices:{d:{name:"Renamed"}}}');
    assert.deepEqual(
        await page.getByRole('link', { name: 'Renamed' }).getAttribute('href'),
        '/config/devices/device/d',
    );
});

test('test_device_link_decoration_only_on_hover', async ({ page }) => {
    await mount(page, config({ type: 'number' }), {});
    let link = page.getByRole('link', { name: 'Device', exact: true });
    let style =
        '(e)=>{const s=getComputedStyle(e);return [s.textDecorationLine,s.color,s.textDecorationColor]}';
    assert.deepEqual((await link.evaluate(browserExpression(style))).slice(0, 2), [
        'none',
        'rgb(34, 34, 34)',
    ]);
    await link.hover();
    assert.deepEqual(await link.evaluate(browserExpression(style)), [
        'underline',
        'rgb(0, 136, 170)',
        'rgb(0, 136, 170)',
    ]);
    await page.mouse.move(1100, 750);
    assert.deepEqual((await link.evaluate(browserExpression(style))).slice(0, 2), [
        'none',
        'rgb(34, 34, 34)',
    ]);
    await link.focus();
    assert.deepEqual(
        await link.evaluate(browserExpression('(e)=>getComputedStyle(e).outlineStyle')),
        'solid',
    );
});
