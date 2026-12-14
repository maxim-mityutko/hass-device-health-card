import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const path = join(root, 'tests', 'coverage-thresholds.json');
const threshold = JSON.parse(readFileSync(path, 'utf8'));
const summary = JSON.parse(
    readFileSync(join(root, '.artifacts', 'coverage', 'summary.json'), 'utf8'),
);
const metrics = ['statements', 'branches', 'functions', 'lines'];
const critical = ['src/config.ts', 'src/core/diagnostics.ts'];
function measured(data, metric) {
    const item = data?.[metric];
    assert.ok(
        item && Number.isFinite(item.covered) && Number.isFinite(item.total) && item.total > 0,
        `Missing/empty ${metric} coverage`,
    );
    return (100 * item.covered) / item.total;
}
const floor = (data, metric) => Math.floor(measured(data, metric) * 10) / 10;
if (process.argv.includes('--record-baseline')) {
    // Explicit action only. No test or CI run changes a committed threshold.
    threshold.minimum = Object.fromEntries(metrics.map((m) => [m, floor(summary.total, m)]));
    threshold.files = Object.fromEntries(
        critical.map((file) => [file, { branches: floor(summary.files[file], 'branches') }]),
    );
    writeFileSync(path, JSON.stringify(threshold, null, 2) + '\n');
    console.log(
        'Baseline written. Review the measured values and commit coverage-thresholds.json.',
    );
}
if (!threshold.minimum) {
    assert.ok(
        process.env.DHC_REQUIRE_COVERAGE_BASELINE !== '1',
        'Record and commit a coverage baseline before retiring Python tests',
    );
    console.warn(
        'Coverage baseline not recorded yet; reports are available. Run npm run coverage:baseline after reviewing the measurements.',
    );
} else {
    const failures = [];
    const check = (scope, data, requirements) => {
        for (const [metric, min] of Object.entries(requirements)) {
            assert.ok(
                metrics.includes(metric) && Number.isFinite(min) && min >= 0 && min <= 100,
                `Invalid threshold ${scope} ${metric}`,
            );
            const actual = measured(data, metric);
            if (actual + 1e-8 < min)
                failures.push(`${scope} ${metric}: ${actual.toFixed(2)}% < ${min}%`);
        }
    };
    for (const metric of metrics)
        assert.ok(Object.hasOwn(threshold.minimum, metric), `Missing global threshold ${metric}`);
    check('Total', summary.total, threshold.minimum);
    for (const file of critical)
        assert.ok(
            Object.hasOwn(threshold.files?.[file] ?? {}, 'branches'),
            `Missing critical branch threshold for ${file}`,
        );
    for (const [file, requirements] of Object.entries(threshold.files ?? {}))
        check(file, summary.files[file], requirements);
    assert.deepEqual(failures, [], 'Coverage fell below committed baseline');
    console.log('All committed coverage thresholds met.');
}
