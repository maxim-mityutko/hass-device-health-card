import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glob, globCache, matches, resolve } from '../../src/core/matching.ts';
import { selector, normalize, displayOptions } from '../../src/config.ts';
import { deviceInfo } from '../../src/services/device-registry.ts';
import { evaluate, evaluateCell, primaryValue } from '../../src/core/diagnostics.ts';
import { predicates, matchesSearch } from '../../src/core/filtering.ts';
import { sortRows } from '../../src/core/sorting.ts';
import type { Row, Status } from '../../src/types.ts';
const L = {
    glob,
    globCache,
    matches,
    resolve,
    selector,
    normalize,
    displayOptions,
    deviceInfo,
    evaluate,
    evaluateCell,
    primaryValue,
};
const plain = (x) => JSON.parse(JSON.stringify(x));
const config = (fields) => ({
    devices: { include: ['*'] },
    columns: [{ name: 'Reading', entity: 'sensor.r', type: 'number', ...fields }],
});
for (const [value, pattern, expected] of [
    ['Sensor.FOO', 'sensor.*', true],
    ['a.b', 'a.b', true],
    ['axb', 'a.b', false],
    ['a[b]', 'a[b]', true],
    ['a(b)', 'a(b)', true],
    ['a+b', 'a+b', true],
    ['a|b', 'a|b', true],
    ['a\\b', 'a\\b', true],
    ['ab', 'a?', true],
    ['abc', 'a?', false],
    ['prefix', 'fix', false],
    [null, '*', false],
]) {
    test(`glob ${JSON.stringify(value)} ~ ${pattern}`, () =>
        assert.equal(L.glob(value, pattern), expected));
}
for (const [label, fields] of [
    ['NaN warning', { thresholds: { warning: NaN, critical: 80 } }],
    ['infinite critical', { thresholds: { warning: 10, critical: Infinity } }],
    ['infinite bar max', { bar: { min: 0, max: Infinity } }],
    ['NaN bar min', { bar: { min: NaN, max: 100 } }],
    ['NaN decimals', { decimals: NaN }],
]) {
    test(`reject ${label}`, () => assert.throws(() => L.normalize(config(fields))));
}
test('normalize assigns stable defaults and does not mutate input', () => {
    const c = config({});
    const before = JSON.stringify(c);
    const n = L.normalize(c);
    assert.equal(JSON.stringify(c), before);
    assert.equal(n.columns[0].id, 'column_0');
    assert.equal(n.columns[0].match_mode, 'single');
    assert.equal(n.columns[0].multi_layout, 'horizontal');
    assert.equal(n.default_filter, 'all');
    assert.deepEqual(plain(n.columns[0].match), [{ entity: 'sensor.r' }]);
});
test('same-field alternatives and different-field conjunction', () => {
    const h = {
        devices: {
            a: { name: 'Rack A', manufacturer: 'Shelly' },
            b: { name: 'Rack B', manufacturer: 'Other' },
            c: { name: 'Kitchen', manufacturer: 'Shelly' },
            d: { name: 'Rack D', manufacturer: 'Shelly', disabled_by: 'user' },
        },
        entities: {},
    };
    const cfg = L.normalize({
        devices: {
            include: [{ name: ['Rack *', 'Kitchen'], manufacturer: 'Shelly' }],
            exclude: [{ name: 'Kitchen' }],
        },
        columns: [{ name: 'Reading', entity: 'sensor.*' }],
    });
    assert.deepEqual(plain(L.deviceInfo(h, cfg).map((d) => d.id)), ['a']);
});
test('single mode stops at ambiguous first match instead of choosing a fallback', () => {
    const entries = [{ entity_id: 'sensor.a' }, { entity_id: 'sensor.b' }];
    const col = { match: [{ entity: 'sensor.*' }, { entity: 'sensor.a' }], match_mode: 'single' };
    assert.deepEqual(plain(L.resolve(entries, col, {})), { ambiguous: ['sensor.a', 'sensor.b'] });
});
test('multiple mode unions matches without duplicates, preserving rule order', () => {
    const entries = [{ entity_id: 'sensor.a' }, { entity_id: 'sensor.b' }];
    const col = { match: [{ entity: 'sensor.b' }, { entity: 'sensor.*' }], match_mode: 'multiple' };
    assert.deepEqual(plain(L.resolve(entries, col, {}).entries.map((x) => x.entity_id)), [
        'sensor.b',
        'sensor.a',
    ]);
});
test('representative selection respects severity before numeric value', () => {
    const ok = { status: 'ok', sort: 100 },
        unknown = { status: 'unknown', sort: null },
        warning = { status: 'warning', sort: 60 },
        critical = { status: 'critical', sort: 80 },
        critical2 = { status: 'critical', sort: 81 };
    assert.equal(
        L.primaryValue([ok, unknown, warning, critical, critical2], { type: 'number' }),
        critical2,
    );
    assert.equal(L.primaryValue([ok, unknown], { type: 'number' }), unknown);
});
test('duplicate labels are disambiguated by entity ID', () => {
    const entries = [
        { entity_id: 'sensor.a', name: 'Chip' },
        { entity_id: 'sensor.b', name: 'Chip' },
    ];
    const col = { match: [{ entity: 'sensor.*' }], match_mode: 'multiple', type: 'number' };
    const h = { states: { 'sensor.a': { state: '5' }, 'sensor.b': { state: '7' } } };
    const cell = L.evaluateCell(entries, col, h);
    assert.deepEqual(plain(cell.values.map((v) => v.label)), ['sensor.a', 'sensor.b']);
    assert.equal(cell.sort, 7);
});
test('normalizing selectors does not accept unknown keys or empty alternative lists', () => {
    assert.throws(() => L.selector({ bogus: 'x' }, ['name'], 'name', 'test'));
    assert.throws(() => L.selector({ name: [] }, ['name'], 'name', 'test'));
});
test('compiled glob cache stays bounded and evicted patterns still match', () => {
    for (let i = 0; i < 700; i++) assert.equal(L.glob(`cache-${i}.suffix`, `cache-${i}.*`), true);
    assert.ok(L.globCache.size <= 512);
    assert.equal(L.glob('cache-0.suffix', 'cache-0.*'), true);
    assert.equal(L.glob('cache-1.suffix', 'cache-0.*'), false);
});
const row = (name: string, status: Status, sort: number | null, id = name): Row => ({
    id,
    name,
    area: 'Office',
    integrations: [{ name: 'MQTT', domain: 'mqtt' }],
    cells: [
        {
            values: [
                {
                    status,
                    text: 'test',
                    title: 'test',
                    sort,
                    id: 'sensor.' + id,
                    label: 'Core chip',
                },
            ],
            sort,
        },
    ],
});
test('Issues is the union of warning, critical and unknown findings', () => {
    const rows = [
        row('A', 'warning', 60),
        row('B', 'critical', 80),
        row('C', 'unknown', null),
        row('D', 'missing', null),
        row('E', 'ok', 10),
    ];
    assert.deepEqual(
        rows.filter(predicates.issues).map((r) => r.id),
        ['A', 'B', 'C'],
    );
    assert.deepEqual(
        rows.filter(predicates.critical).map((r) => r.id),
        ['B'],
    );
    assert.deepEqual(
        rows.filter(predicates.unknown).map((r) => r.id),
        ['C'],
    );
});
test('Search matches registry metadata and labels', () => {
    const r = row('Rack', 'ok', 10, 'rack');
    for (const query of ['rack', 'office', 'mqtt', 'core chip', 'sensor.rack', ''])
        assert.equal(matchesSearch(r, query), true);
    assert.equal(matchesSearch(r, 'other'), false);
});
test('Sorting keeps missing values last and ties deterministic', () => {
    const rows = [
        row('Missing', 'missing', null),
        row('Beta', 'ok', 10),
        row('Alpha', 'ok', 10),
        row('High', 'warning', 60),
    ];
    const cols = normalize({
        devices: { include: ['*'] },
        columns: [{ id: 'r', name: 'Reading', entity: 'sensor.*', type: 'number' }],
    }).columns;
    sortRows(rows, cols, { by: 'r', direction: 'desc' });
    assert.deepEqual(
        rows.map((r) => r.name),
        ['High', 'Alpha', 'Beta', 'Missing'],
    );
    sortRows(rows, cols, { by: 'r', direction: 'asc' });
    assert.deepEqual(
        rows.map((r) => r.name),
        ['Alpha', 'Beta', 'High', 'Missing'],
    );
});
