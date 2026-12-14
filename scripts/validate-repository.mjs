import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));
const hacs = JSON.parse(read('hacs.json'));
assert.equal(lock.version, pkg.version);
assert.equal(lock.packages[''].version, pkg.version);
assert.equal(hacs.filename, `${pkg.name}.js`);
assert.equal(hacs.name, 'Device Health Card');
assert.deepEqual(readdirSync(join(root, 'dist')), [hacs.filename]);
assert.ok(read(`dist/${hacs.filename}`).startsWith(`/* Device Health Card v${pkg.version} `));
assert.ok(read('LICENSE').includes('MIT License'));
assert.ok(
    !read(`dist/${hacs.filename}`).includes(read('LICENSE')),
    'Keep license text in LICENSE, not in the generated bundle',
);
assert.doesNotMatch(
    read(`dist/${hacs.filename}`),
    /Copyright \(c\)|MIT License|Permission is hereby granted/,
);
if (process.argv[2])
    assert.equal(process.argv[2], `v${pkg.version}`, 'Release tag must match package version');
console.log('Repository packaging checks passed.');
