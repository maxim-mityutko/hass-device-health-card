import { test as base, expect, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

// The same compiled card is loaded by all browser projects. A coverage-only
// bundle can be supplied without touching the distribution.
export const test = base.extend<{ errors: string[] }>({
    errors: async ({}, use) => {
        await use([]);
    },
    page: async ({ page, errors }, use) => {
        page.on('pageerror', (error) => errors.push(String(error)));
        page.setDefaultTimeout(3000);
        await page.setContent(
            '<style>ha-card{display:block} body{font:14px Arial;--primary-color:#0088aa;--primary-text-color:#222;--secondary-text-color:#777}ha-icon{display:inline-block;width:16px}</style>',
        );
        await page.addScriptTag({
            path: resolve(process.env.DHC_TEST_BUNDLE ?? 'dist/device-health-card.js'),
        });
        await use(page);
        if (process.env.DHC_ISTANBUL_DIR) {
            const coverage = await page.evaluate('globalThis.__coverage__');
            assert.ok(coverage, 'Instrumented bundle did not expose coverage');
            mkdirSync(process.env.DHC_ISTANBUL_DIR, { recursive: true });
            writeFileSync(
                resolve(process.env.DHC_ISTANBUL_DIR, `${randomUUID()}.json`),
                JSON.stringify(coverage),
            );
        }
        assert.deepEqual(errors, [], 'Browser emitted uncaught exceptions');
    },
});
export { expect };
export const config = (column: Record<string, unknown> = {}) => ({
    devices: { include: ['*'] },
    columns: [{ name: 'Reading', id: 'reading', entity: 'sensor.reading', ...column }],
});
export const reading = (page: Page) => page.locator('device-health-card tbody .value');
export async function mount(
    page: Page,
    cfg: unknown,
    { state = '42', attrs = {}, ...options }: Record<string, unknown> = {},
) {
    await page.evaluate(
        browserExpression(`({cfg,state,attrs,options})=>{
    const h={devices:{d:{name:'Device'}},entities:{'sensor.reading':{device_id:'d'}},states:{'sensor.reading':{state,attributes:attrs}},...options};
    window.h=h;window.card=document.createElement('device-health-card');card.setConfig(cfg);card.hass=h;document.body.append(card);
  }`),
        { cfg, state, attrs, options },
    );
}
// These are fixed synthetic test expressions, not untrusted input. Playwright
// serializes this function to the page, preserving the original fixture logic.
export function browserExpression(source: string): (arg: any) => any {
    return new Function('arg', `return (${source})(arg)`) as (arg: any) => any;
}
