import assert from 'node:assert/strict';
import { isDeepStrictEqual as equal } from 'node:util';
import { test, config, mount, reading, browserExpression } from './support.ts';
for (const params of [
    { state: '-1', status: 'ok', issues: 0, critical: 0 },
    { state: '59.999', status: 'ok', issues: 0, critical: 0 },
    { state: '60', status: 'warning', issues: 1, critical: 0 },
    { state: '60.001', status: 'warning', issues: 1, critical: 0 },
    { state: '79.999', status: 'warning', issues: 1, critical: 0 },
    { state: '80', status: 'critical', issues: 1, critical: 1 },
    { state: '80.001', status: 'critical', issues: 1, critical: 1 },
]) {
    test('test_threshold_boundary' + ' ' + JSON.stringify(params), async ({ page }) => {
        const { state, status, issues, critical } = params;
        await mount(page, config({ type: 'number', thresholds: { warning: 60, critical: 80 } }), {
            state: state,
        });
        assert.ok(
            await reading(page).evaluate(
                browserExpression('(e)=>e.classList.contains(' + JSON.stringify(status) + ')'),
            ),
            "reading(page).evaluate('(e)=>e.classList.contains(' + repr(status) + ')')",
        );
        assert.deepEqual(
            await page
                .getByRole('button', { name: 'Issues (' + String(issues) + ')', exact: true })
                .count(),
            1,
        );
        assert.deepEqual(
            await page
                .getByRole('button', { name: 'Critical (' + String(critical) + ')', exact: true })
                .count(),
            1,
        );
    });
}

for (const params of [
    { state: 'NaN', text: 'Invalid value' },
    { state: 'Infinity', text: 'Invalid value' },
    { state: '-Infinity', text: 'Invalid value' },
    { state: '1e309', text: 'Invalid value' },
    { state: '', text: 'Invalid value' },
    { state: '  ', text: 'Invalid value' },
    { state: '12 °C', text: 'Invalid value' },
    { state: 'nope', text: 'Invalid value' },
    { state: 42, text: 'Invalid value' },
    { state: null, text: 'Invalid value' },
    { state: 'unavailable', text: 'Unavailable' },
    { state: 'unknown', text: 'Unknown' },
]) {
    test('test_invalid_number' + ' ' + JSON.stringify(params), async ({ page }) => {
        const { state, text } = params;
        await mount(page, config({ type: 'number' }), { state: state });
        assert.deepEqual((await reading(page).innerText()).trim(), text);
        assert.ok(
            await reading(page).evaluate(browserExpression('(e)=>e.classList.contains("unknown")')),
            'reading(page).evaluate(\'(e)=>e.classList.contains("unknown")\')',
        );
        assert.deepEqual(
            await page.getByRole('button', { name: 'Issues (1)', exact: true }).count(),
            1,
        );
        assert.deepEqual(
            await page.getByRole('button', { name: 'Unknown (1)', exact: true }).count(),
            1,
        );
        assert.deepEqual(
            await page.getByRole('button', { name: 'Critical (0)', exact: true }).count(),
            1,
        );
    });
}

for (const params of [
    { polarity: 'on', state: 'on', text: 'Fault', status: 'critical' },
    { polarity: 'on', state: 'off', text: 'OK', status: 'ok' },
    { polarity: 'off', state: 'on', text: 'OK', status: 'ok' },
    { polarity: 'off', state: 'off', text: 'Fault', status: 'critical' },
    { polarity: 'on', state: 'idle', text: 'Invalid state', status: 'unknown' },
    { polarity: 'on', state: 'true', text: 'Invalid state', status: 'unknown' },
    { polarity: 'on', state: 'ON', text: 'Invalid state', status: 'unknown' },
    { polarity: 'on', state: 'unknown', text: 'Unknown', status: 'unknown' },
    { polarity: 'on', state: 'unavailable', text: 'Unavailable', status: 'unknown' },
    { polarity: 'off', state: 'idle', text: 'Invalid state', status: 'unknown' },
    { polarity: 'off', state: 'true', text: 'Invalid state', status: 'unknown' },
    { polarity: 'off', state: 'ON', text: 'Invalid state', status: 'unknown' },
    { polarity: 'off', state: 'unknown', text: 'Unknown', status: 'unknown' },
    { polarity: 'off', state: 'unavailable', text: 'Unavailable', status: 'unknown' },
]) {
    test(
        'test_fault_polarity_and_invalid_states' + ' ' + JSON.stringify(params),
        async ({ page }) => {
            const { polarity, state, text, status } = params;
            await mount(page, config({ type: 'fault', alert_state: polarity }), { state: state });
            assert.deepEqual((await reading(page).innerText()).trim(), text);
            assert.ok(
                await reading(page).evaluate(
                    browserExpression('(e)=>e.classList.contains(' + JSON.stringify(status) + ')'),
                ),
                "reading(page).evaluate('(e)=>e.classList.contains(' + repr(status) + ')')",
            );
            assert.deepEqual(
                await page
                    .getByRole('button', {
                        name: 'Critical (' + String(Number(equal(status, 'critical'))) + ')',
                        exact: true,
                    })
                    .count(),
                1,
            );
            assert.deepEqual(
                await page
                    .getByRole('button', {
                        name: 'Unknown (' + String(Number(equal(status, 'unknown'))) + ')',
                        exact: true,
                    })
                    .count(),
                1,
            );
            assert.deepEqual(
                await page
                    .getByRole('button', {
                        name:
                            'Issues (' +
                            String(Number(['unknown', 'critical'].includes(status))) +
                            ')',
                        exact: true,
                    })
                    .count(),
                1,
            );
        },
    );
}

for (const params of [
    { state: '12.345', decimals: 2, expected: '12.35 °C' },
    { state: '12.6', decimals: 0, expected: '13 °C' },
    { state: '-1.25', decimals: 1, expected: '-1.3 °C' },
    { state: '1.2', decimals: 6, expected: '1.200000 °C' },
    { state: '1.20', decimals: null, expected: '1.2 °C' },
    { state: '1e2', decimals: null, expected: '100 °C' },
]) {
    test('test_number_formatting' + ' ' + JSON.stringify(params), async ({ page }) => {
        const { state, decimals, expected } = params;
        let column = { type: 'number' };
        if (decimals !== null) {
            column['decimals'] = decimals;
        }
        await mount(page, config({ ...column }), {
            state: state,
            attrs: { unit_of_measurement: '°C' },
        });
        assert.deepEqual((await reading(page).innerText()).trim(), expected);
        assert.ok(
            await reading(page).evaluate(browserExpression('(e)=>e.classList.contains("neutral")')),
            'reading(page).evaluate(\'(e)=>e.classList.contains("neutral")\')',
        );
    });
}

for (const params of [
    { state: '-10', width: '0%' },
    { state: '10', width: '0%' },
    { state: '20', width: '50%' },
    { state: '30', width: '100%' },
    { state: '40', width: '100%' },
]) {
    test('test_bar_clamping' + ' ' + JSON.stringify(params), async ({ page }) => {
        const { state, width } = params;
        await mount(page, config({ type: 'number', bar: { min: 10, max: 30 } }), { state: state });
        assert.deepEqual(
            await page
                .locator('device-health-card .bar-fill')
                .evaluate(browserExpression('(e)=>e.style.width')),
            width,
        );
        assert.deepEqual(
            await page.getByRole('button', { name: 'Issues (0)', exact: true }).count(),
            1,
        );
    });
}

test('test_format_entity_state_callback_and_fallback', async ({ page }) => {
    await mount(page, config({ type: 'value' }), {
        state: '12.5',
        attrs: { unit_of_measurement: 'W' },
    });
    assert.deepEqual((await reading(page).innerText()).trim(), '12.5 W');
    await page.evaluate('card.hass={...h,formatEntityState:s=>"12,5 watt"}');
    assert.deepEqual((await reading(page).innerText()).trim(), '12,5 watt');
    await page.evaluate('card.hass={...h,formatEntityState:s=>null}');
    assert.deepEqual((await reading(page).innerText()).trim(), '12.5 W');
});

test('test_registry_entry_without_state', async ({ page }) => {
    await mount(page, config({ type: 'number' }), { states: {} });
    assert.deepEqual((await reading(page).innerText()).trim(), 'Unavailable');
    assert.deepEqual(
        await page.getByRole('button', { name: 'Unknown (1)', exact: true }).count(),
        1,
    );
});

for (const params of [{ required: false }, { required: true }]) {
    test('test_disabled_entity_is_absent' + ' ' + JSON.stringify(params), async ({ page }) => {
        const { required } = params;
        await mount(page, config({ type: 'number', required: required }), {
            entities: { 'sensor.reading': { device_id: 'd', disabled_by: 'user' } },
        });
        assert.deepEqual((await reading(page).innerText()).trim(), required ? 'Missing' : '—');
        assert.deepEqual(
            await page
                .getByRole('button', {
                    name: 'Unknown (' + String(Number(required)) + ')',
                    exact: true,
                })
                .count(),
            1,
        );
    });
}
