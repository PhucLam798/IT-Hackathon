#!/usr/bin/env node
// PHASE 3 — Tầng 1: tối ưu tham số offline (random search + successive halving, cùng tinh thần irace/SMAC).
// Mục tiêu: Σ n trên tập train (không dùng file validation), hoà → tổng thời gian nhỏ hơn.
// node phase3_ai_controller/t1_tune.mjs [--configs 9] [--files 4] [--time 15] [--rungs 2] [--seed 5]
import { makeRng } from '../core/geometry.js';
import { parseArgs, selectFiles, mdTable, writeResults } from '../common/util.mjs';
import { runGrid } from '../common/experiment.mjs';

const args = parseArgs(process.argv.slice(2), { configs: 9, files: 4, time: 15, rungs: 2, seed: 5, eta: 3 });
const rng = makeRng(args.seed);
const SPACE = {
  'search.sepGlobal': ['int', 10, 60],
  'search.sepLocal': ['int', 20, 60],
  'search.weightGrow': ['real', 1.1, 1.6],
  'search.shrinkInit': ['log', 0.005, 0.04],
  'search.continuousProb': ['real', 0.1, 0.8],
  'search.localFine': ['log', 0.05, 1],
  maxK: ['int', 2, 8],
  blockFrac: ['real', 0.35, 0.8],
  refineSlice: ['real', 2, 10],
  simplify: ['choice', [0, 24, 18]],
};
function sample() {
  const p = {};
  for (const [k, [type, a, b]] of Object.entries(SPACE)) {
    let v;
    if (type === 'int') v = Math.floor(a + (b - a + 1) * rng());
    else if (type === 'real') v = +(a + (b - a) * rng()).toFixed(3);
    else if (type === 'log') v = +Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * rng()).toFixed(4);
    else v = a[Math.floor(rng() * a.length)];
    p[k] = v;
  }
  return p;
}
function toParams(flat) {
  const out = { algo: 'bkr', search: {} };
  for (const [k, v] of Object.entries(flat)) {
    if (k.startsWith('search.')) out.search[k.slice(7)] = v; else out[k] = v;
  }
  return out;
}
let cands = [{ name: 'default', flat: {} }];
for (let i = 1; i < args.configs; i++) cands.push({ name: `c${i}`, flat: sample() });
const allFiles = selectFiles({ split: 'train' });
const history = [];
let nFiles = args.files;
for (let rung = 0; rung < args.rungs; rung++) {
  const files = selectFiles({ files: nFiles, offset: rung * 3 }, allFiles);
  const res = await runGrid(files, cands.map((c) => ({ name: c.name, params: toParams(c.flat) })), { time: args.time, threads: args.threads, label: `T1 rung ${rung}` });
  for (const c of cands) {
    const R = res.filter((r) => r.config === c.name && !r.error);
    c.sumN = R.reduce((s, r) => s + r.nValid, 0);
    c.sumT = R.reduce((s, r) => s + r.time, 0);
    c.invalid = R.filter((r) => !r.valid).length + (res.filter((r) => r.config === c.name).length - R.length);
    c.score = c.sumN - 1e-3 * c.sumT - 100 * c.invalid;
    history.push({ rung, files: files.length, name: c.name, sumN: c.sumN, sumT: c.sumT, invalid: c.invalid, flat: c.flat });
  }
  cands.sort((a, b) => b.score - a.score);
  console.log(`rung ${rung}: ` + cands.map((c) => `${c.name}=${c.sumN}`).join(' '));
  if (rung < args.rungs - 1) {
    const keep = Math.max(2, Math.ceil(cands.length / args.eta));
    // luôn giữ 'default' để có đối chứng ở rung cuối
    const def = cands.find((c) => c.name === 'default');
    cands = cands.slice(0, keep);
    if (!cands.includes(def)) cands.push(def);
    nFiles *= 2;
  }
}
const best = cands[0];
const def = cands.find((c) => c.name === 'default');
const out = { params: toParams(best.flat), flat: best.flat, sumN: best.sumN, defaultSumN: def?.sumN, history };
const md = [
  `# T1 — Tối ưu tham số offline`, '',
  `Random search ${args.configs} cấu hình × ${args.rungs} rung (successive halving, η = ${args.eta}), ${args.time} s/lượt, chỉ dùng file train.`, '',
  mdTable(['Rung', 'Cấu hình', 'File', 'Σ n', 'Σ t (s)', 'Lỗi'], history.map((h) => [h.rung, h.name, h.files, h.sumN, h.sumT, h.invalid])), '',
  `**Tốt nhất:** ${best.name} (Σn ${best.sumN}) so với default (Σn ${def?.sumN}) ở rung cuối.`, '',
  '```json', JSON.stringify(out.params, null, 1), '```', '',
  'Dùng: `node solver_cli.mjs in.json out.json --params results/phase3/t1_best_params.json`',
].join('\n');
writeResults('phase3', 't1_best_params', { json: out, md });
console.log(md);
