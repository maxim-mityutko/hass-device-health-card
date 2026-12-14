import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, transform } from 'esbuild';
import libInstrument from 'istanbul-lib-instrument';
import libCoverage from 'istanbul-lib-coverage';
import libSourceMaps from 'istanbul-lib-source-maps';
import libReport from 'istanbul-lib-report';
import reports from 'istanbul-reports';

const root = fileURLToPath(new URL('../', import.meta.url));
const work = join(root, '.artifacts', 'coverage-work');
const rawDir = join(work, 'raw');
const reportDir = join(root, '.artifacts', 'coverage');
const browserBundle = join(work, 'device-health-card.js');
const unitDir = join(root, 'tests', 'unit');
const compilerOptions = JSON.parse(
    readFileSync(join(root, 'tsconfig.json'), 'utf8'),
).compilerOptions;
const files = (dir, predicate) =>
    readdirSync(dir, { withFileTypes: true })
        .sort((a, b) => a.name.localeCompare(b.name))
        .flatMap((entry) => {
            const path = join(dir, entry.name);
            return entry.isDirectory() ? files(path, predicate) : predicate(path) ? [path] : [];
        });
function execute(args, env = {}) {
    const result = spawnSync(process.execPath, args, {
        cwd: root,
        env: { ...process.env, ...env },
        stdio: 'inherit',
    });
    if (result.error) throw result.error;
    if (result.status !== 0)
        throw new Error(
            `Test command failed (${result.status ?? result.signal}): ${args.join(' ')}`,
        );
}

// Only generated, ignored locations are removed. A failed run cannot reuse an
// older coverage report or stale raw data.
rmSync(work, { recursive: true, force: true });
rmSync(reportDir, { recursive: true, force: true });
mkdirSync(rawDir, { recursive: true });
mkdirSync(reportDir, { recursive: true });

const initial = libCoverage.createCoverageMap({});
const instrumented = new Map();
const executable = new Set();
// Instrument each module once, BEFORE bundling. Both unit and browser bundles
// contain identical counter IDs. Include zero-hit modules in the denominator.
for (const filename of files(join(root, 'src'), (p) => p.endsWith('.ts') && !p.endsWith('.d.ts'))) {
    const input = readFileSync(filename, 'utf8');
    const compiled = await transform(input, {
        loader: 'ts',
        target: 'es2022',
        format: 'esm',
        sourcemap: 'external',
        sourcefile: filename,
        sourcesContent: true,
        charset: 'utf8',
        tsconfigRaw: { compilerOptions },
    });
    const sourceMap = JSON.parse(compiled.map);
    const id = `${filename}.coverage.js`;
    const instrumenter = libInstrument.createInstrumenter({
        esModules: true,
        coverageVariable: '__coverage__',
        compact: false,
    });
    const contents = instrumenter.instrumentSync(compiled.code, id, sourceMap);
    const zero = instrumenter.lastFileCoverage();
    assert.ok(zero, `Could not instrument ${filename}`);
    // Types-only modules have no runtime counters and are not executable code.
    if (Object.keys(zero.s).length + Object.keys(zero.f).length + Object.keys(zero.b).length > 0) {
        zero.inputSourceMap = sourceMap;
        initial.addFileCoverage(zero);
        executable.add(resolve(filename));
    }
    instrumented.set(resolve(filename), contents);
}
assert.ok(executable.size > 0, 'No executable source modules instrumented');
const plugin = {
    name: 'istanbul-application-only',
    setup(builder) {
        builder.onLoad({ filter: /\.ts$/ }, (args) => {
            const contents = instrumented.get(resolve(args.path));
            return contents === undefined
                ? undefined
                : { contents, loader: 'js', resolveDir: dirname(args.path) };
        });
    },
};
const common = {
    absWorkingDir: root,
    tsconfig: join(root, 'tsconfig.json'),
    bundle: true,
    target: 'es2022',
    charset: 'utf8',
    minify: false,
    plugins: [plugin],
};
await build({
    ...common,
    entryPoints: ['src/index.ts'],
    outfile: browserBundle,
    platform: 'browser',
    format: 'iife',
});
const unitEntries = files(unitDir, (p) => p.endsWith('.test.ts'));
assert.ok(unitEntries.length, 'No unit tests found');
const unitOut = join(work, 'unit');
await build({
    ...common,
    entryPoints: unitEntries,
    outdir: unitOut,
    outbase: unitDir,
    outExtension: { '.js': '.mjs' },
    platform: 'node',
    format: 'esm',
    packages: 'external',
    banner: {
        js: `import { writeFileSync as __dhcWrite } from 'node:fs';
import { randomUUID as __dhcId } from 'node:crypto';
import { join as __dhcJoin } from 'node:path';
process.once('exit', () => {
  if (!globalThis.__coverage__) return;
  __dhcWrite(__dhcJoin(${JSON.stringify(rawDir)}, 'unit-' + __dhcId() + '.json'), JSON.stringify(globalThis.__coverage__));
});`,
    },
});
execute(['--test', ...files(unitOut, (p) => p.endsWith('.mjs'))]);
// Browser coverage works with any engine, but Chromium runs the seven legacy
// suites too. The uninstrumented matrix and performance jobs run separately.
const projects = process.argv.includes('--all-browsers')
    ? ['--project=chromium', '--project=firefox', '--project=webkit']
    : ['--project=chromium'];
execute(
    [
        join(root, 'node_modules', '@playwright', 'test', 'cli.js'),
        'test',
        '--config=tests/playwright.config.ts',
        ...projects,
        '--grep-invert',
        '@performance',
    ],
    {
        DHC_TEST_BUNDLE: browserBundle,
        DHC_ISTANBUL_DIR: rawDir,
        DHC_JUNIT_PATH: join(reportDir, 'browser-results.xml'),
    },
);

const raw = files(rawDir, (p) => p.endsWith('.json'));
assert.ok(
    raw.some((p) => p.split(/[\\/]/).at(-1).startsWith('unit-')),
    'Unit coverage files missing',
);
assert.ok(
    raw.some((p) => !p.split(/[\\/]/).at(-1).startsWith('unit-')),
    'Browser coverage files missing',
);
const coverage = initial;
for (const path of raw) {
    const report = JSON.parse(readFileSync(path, 'utf8'));
    for (const [id, data] of Object.entries(report)) {
        if (!coverage.files().includes(id)) {
            // Type-only modules can have an empty initialization record.
            assert.equal(
                Object.keys(data.s).length +
                    Object.keys(data.f).length +
                    Object.keys(data.b).length,
                0,
                `Unexpected instrumented module ${id}`,
            );
            continue;
        }
        const expected = coverage.fileCoverageFor(id).toJSON();
        for (const key of ['statementMap', 'fnMap', 'branchMap']) {
            // Normalize metadata to match the JSON-serialized coverage counters.
            const normalizedExpected = JSON.parse(JSON.stringify(expected[key]));

            assert.deepEqual(
                data[key],
                normalizedExpected,
                `Coverage counter definitions differ for ${id}`,
            );
        }
        coverage.merge({ [id]: data });
    }
}
const mapStore = libSourceMaps.createSourceMapStore();
const mapped = await mapStore.transformCoverage(coverage);
const mappedFiles = new Set(mapped.files().map((p) => resolve(p)));
// Fail rather than report inflated coverage if a runtime file disappears during
// remapping or if the reported counters still refer to generated JavaScript.
for (const filename of executable)
    assert.ok(mappedFiles.has(filename), `Source-map coverage missing ${filename}`);
for (const filename of mappedFiles)
    assert.ok(executable.has(filename), `Unexpected mapped coverage path ${filename}`);
const context = libReport.createContext({
    dir: reportDir,
    coverageMap: mapped,
    sourceFinder: (path) => readFileSync(path, 'utf8'),
});
for (const name of ['text', 'html', 'lcovonly', 'json', 'json-summary'])
    reports.create(name).execute(context);
const summary = { total: mapped.getCoverageSummary().toJSON(), files: {} };
for (const filename of mapped.files()) {
    const key = relative(root, filename).replaceAll('\\', '/');
    summary.files[key] = mapped.fileCoverageFor(filename).toSummary().toJSON();
}
assert.ok(
    summary.total.statements.total > 0 && summary.total.branches.total > 0,
    'Empty coverage counters',
);
writeFileSync(join(reportDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(`TypeScript coverage reports: ${relative(root, reportDir)}`);
