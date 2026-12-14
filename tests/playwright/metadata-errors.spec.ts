import { test, browserExpression, expect } from './support.ts';

const scenarios = [
    {
        tag: 'device-health-card',
        method: '_update',
        message: 'Device Health Card: Failed to update integration metadata',
    },
    {
        tag: 'device-health-card-editor',
        method: '_render',
        message: 'Device Health Card: Failed to refresh editor integration metadata',
    },
];

for (const scenario of scenarios) {
    test(`${scenario.tag} handles metadata callback failure`, async ({ page }) => {
        const [message] = await Promise.all([
            page.waitForEvent('console', {
                predicate: (msg) => msg.type() === 'error' && msg.text().includes(scenario.message),
                timeout: 5000,
            }),
            page.evaluate(
                browserExpression(`({ tag, method }) => {
                    let resolve;
                    const pending = new Promise(r => { resolve = r; });
                    const element = document.createElement(tag);
                    element.setConfig({
                        devices: { include: ['*'] },
                        columns: [{ name: 'Reading', entity: 'sensor.reading' }]
                    });
                    element.hass = {
                        connection: {},
                        devices: { d: { name: 'Device' } },
                        entities: { 'sensor.reading': { device_id: 'd' } },
                        states: { 'sensor.reading': { state: '42', attributes: {} } },
                        callWS: () => pending
                    };
                    document.body.append(element);
                    const original = element[method];
                    if (typeof original !== 'function') {
                        throw new Error('Refresh method not found: ' + method);
                    }
                    element[method] = function () {
                        element[method] = original;
                        throw new Error('Synthetic refresh failure');
                    };
                    resolve([]);
                }`),
                scenario,
            ),
        ]);
        const error = await message.args()[1].evaluate((value: Error) => value.message);
        expect(error).toBe('Synthetic refresh failure');
    });
}
