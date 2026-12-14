import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const outfile = `dist/${pkg.name}.js`;

// Type checking is performed by npm run build before invoking this script.
const result = await build({
    absWorkingDir: root,
    entryPoints: ['src/index.ts'],
    tsconfig: 'tsconfig.json',
    outfile,
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'es2022',
    charset: 'utf8',
    minify: false,
    sourcemap: false,
    legalComments: 'none',
    banner: {
        js: `/* Device Health Card v${pkg.version} — generated from TypeScript. Do not edit. */\n'use strict';`,
    },
    metafile: true,
    write: false,
});

// Keep the runtime dependency-free and the HACS distribution a single file.
for (const input of Object.keys(result.metafile.inputs)) {
    if (!input.startsWith('src/')) {
        throw new Error(`Unexpected bundle input: ${input}`);
    }
}
const outputs = Object.values(result.metafile.outputs);
if (outputs.length !== 1 || outputs[0].imports.length !== 0 || result.outputFiles.length !== 1) {
    throw new Error('Expected one self-contained JavaScript bundle');
}

mkdirSync(join(root, 'dist'), { recursive: true });
const output = result.outputFiles[0];
writeFileSync(join(root, outfile), output.contents);
console.log(`Built ${outfile} (${output.contents.byteLength} bytes)`);
