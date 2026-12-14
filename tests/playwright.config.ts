import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

export default defineConfig({
    testDir: './playwright',
    timeout: 45_000,
    expect: { timeout: 3000 },
    workers: 1,
    retries: 0,
    outputDir: '../.artifacts/playwright',
    reporter: [
        ['list'],
        [
            'junit',
            { outputFile: resolve(process.env.DHC_JUNIT_PATH ?? '.artifacts/results-ts.xml') },
        ],
    ],
    use: { viewport: { width: 1150, height: 800 }, headless: true },
    projects: [
        {
            name: 'chromium',
            use: {
                browserName: 'chromium',
                launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
            },
        },
        { name: 'firefox', use: { browserName: 'firefox' } },
        { name: 'webkit', use: { browserName: 'webkit' } },
    ],
});
