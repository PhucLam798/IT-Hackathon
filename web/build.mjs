#!/usr/bin/env node
// Đóng gói core/*.js (ES module) thành MỘT file HTML độc lập: web/nesting_lab.html (mở trực tiếp bằng trình duyệt).
// node web/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../common/util.mjs';

const ORDER = ['geometry', 'simplify', 'problem', 'layout', 'search', 'blocks', 'improve', 'baseline', 'io', 'checker', 'controller', 'solver'];
const EXPORTS = ['solve', 'runBlockJob', 'resolveParams', 'DEFAULT_PARAMS', 'DEFAULT_SEARCH', 'prepareProblem', 'checkSolution',
  'stringifySolution', 'buildSolution', 'toPlacement', 'staticFeatures', 'rotatingCalipers', 'polyArea', 'pointInPoly', 'toFlat', 'coverSimplify'];

const seen = new Map();
let code = '';
for (const name of ORDER) {
  let src = fs.readFileSync(path.join(ROOT, 'core', `${name}.js`), 'utf8');
  src = src.replace(/^import[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*$/gm, '');
  src = src.replace(/^export (async function|function|const|let|class)/gm, '$1');
  for (const m of src.matchAll(/^(?:async function|function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) {
    if (seen.has(m[1])) throw new Error(`Trùng tên cấp cao nhất "${m[1]}" giữa ${seen.get(m[1])}.js và ${name}.js`);
    seen.set(m[1], name);
  }
  code += `\n// ===== core/${name}.js =====\n${src}`;
}
const bundle = `var NEST = (function () {\n'use strict';\n${code}\nreturn { ${EXPORTS.join(', ')} };\n})();\n`;

// Mẫu nhúng sẵn để mở là chạy được (không cần chọn file).
const samples = {};
for (const f of ['set_000000', 'set_000004', 'set_000611', 'set_000017']) {
  const p = path.join(ROOT, 'train', `${f}.json`);
  if (fs.existsSync(p)) samples[`${f}.json`] = JSON.parse(fs.readFileSync(p, 'utf8'));
}
for (const f of ['circles_00', 'concave256_00', 'types30_00']) {
  const p = path.join(ROOT, 'data', 'ood', `${f}.json`);
  if (fs.existsSync(p)) samples[`ood/${f}.json`] = JSON.parse(fs.readFileSync(p, 'utf8'));
}
const template = fs.readFileSync(path.join(ROOT, 'web', 'template.html'), 'utf8');
const html = template
  .replace('/*__NEST_BUNDLE__*/', () => bundle)
  .replace('/*__SAMPLES__*/', () => `const SAMPLES = ${JSON.stringify(samples)};`);
const out = path.join(ROOT, 'web', 'nesting_lab.html');
fs.writeFileSync(out, html);
console.log(`→ ${path.relative(ROOT, out)} (${(html.length / 1024).toFixed(0)} KB, ${Object.keys(samples).length} mẫu nhúng)`);
