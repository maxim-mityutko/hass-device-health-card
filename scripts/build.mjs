// Bundle the small, closed CommonJS module graph emitted by tsc into one IIFE.
// This is intentionally not a general-purpose bundler: all imports must be local
// compiled files. No external packages, eval, or browser module loader needed.
import { readFileSync, readdirSync, mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { relative, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, '.build');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const compilerPath=join(root,'node_modules/typescript/bin/tsc');
const local=existsSync(compilerPath);
const compiler=local?process.execPath:(process.platform==='win32'?'tsc.cmd':'tsc');
const compilerArgs=local?[compilerPath]:[];
const shell=!local&&process.platform==='win32';
const version=execFileSync(compiler,[...compilerArgs,'--version'],{cwd:root,encoding:'utf8',shell}).trim();
if(version !== `Version ${pkg.devDependencies.typescript}`) throw new Error(`Expected TypeScript ${pkg.devDependencies.typescript}; got ${version}. Run npm ci.`);
rmSync(output, {recursive:true,force:true});
execFileSync(compiler, [...compilerArgs,'-p',join(root,'tsconfig.json')], {stdio:'inherit',cwd:root,shell});
function walk(dir) {
  return readdirSync(dir, {withFileTypes:true}).flatMap(entry => entry.isDirectory() ? walk(join(dir,entry.name)) : entry.name.endsWith('.js') ? [join(dir,entry.name)] : []);
}
const files = walk(output).sort();
const modules = new Map(files.map(file => [relative(output,file).replaceAll('\\','/'), readFileSync(file,'utf8')]));
// Resolve emitted literal CommonJS require calls at build time; fail if an
// external or missing module enters the graph. The generated loader is local.
const definitions = [...modules].map(([id,code]) => {
  const rewritten = code.replace(/\brequire\((['"])([^'"\n]+)\1\)/g, (_,quote,specifier) => {
    if (!specifier.startsWith('.')) throw new Error(`Unexpected external import in ${id}: ${specifier}`);
    const target=posix.normalize(posix.join(posix.dirname(id),specifier.endsWith('.js')?specifier:specifier+'.js'));
    if (!modules.has(target)) throw new Error(`Missing import in ${id}: ${target}`);
    return `load(${JSON.stringify(target)})`;
  });
  // The card only uses static local imports. Any other require is a build error.
  if (/\brequire\s*\(/.test(rewritten)) throw new Error(`Unsupported require in ${id}`);
  return `${JSON.stringify(id)}: function(module,exports,load) {\n${rewritten}\n}`;
});
const bundle=`/* Device Health Card v${pkg.version} — generated from TypeScript. Do not edit. */\n(() => {\n'use strict';\nconst modules={\n${definitions.join(',\n')}\n};\nconst cache=Object.create(null);\nfunction load(id) {\n  if (cache[id]) return cache[id].exports;\n  const module={exports:{}}; cache[id]=module;\n  modules[id](module,module.exports,load);\n  return module.exports;\n}\nload('index.js');\n})();\n`;
mkdirSync(join(root,'dist'),{recursive:true});
writeFileSync(join(root,'dist/device-health-card.js'),bundle);
rmSync(output,{recursive:true,force:true});
console.log(`Built dist/device-health-card.js (${Buffer.byteLength(bundle)} bytes)`);
