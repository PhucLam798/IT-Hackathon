#!/usr/bin/env node
// PHASE 4 — E1 mở rộng: GLS toàn tấm vs BKR v2 ở 120 s, nhiều file mỗi nhóm quy mô.
// node phase4_bkr_v2/e1_scale.mjs [--per-group 10] [--time 120]
import path from 'node:path';
import { prepareProblem } from '../core/problem.js';
import { parseArgs, listTrain, readJson, mdTable, writeResults, quantile } from '../common/util.mjs';
import { runGrid } from '../common/experiment.mjs';
import { finalParams } from './configs.mjs';

const args = parseArgs(process.argv.slice(2), { perGroup: 10, time: 120 });
const GROUPS = [['~150 mảnh', 150], ['~400 mảnh', 410], ['~1.200 mảnh', 1150]];
const all = listTrain().map((f) => { const p = prepareProblem(readJson(f)); return { f, pieces85: Math.floor((0.85 * p.L * p.W) / p.setArea) * p.piecesPerSet }; });
const pick = new Map();
for (const [gname, target] of GROUPS) {
  for (const c of all.slice().sort((a, b) => Math.abs(a.pieces85 - target) - Math.abs(b.pieces85 - target)).slice(0, args.perGroup)) pick.set(c.f, { group: gname, pieces85: c.pieces85 });
}
const files = [...pick.keys()];
const res = await runGrid(files, [{ name: 'full', params: { algo: 'full' } }, { name: 'bkr', params: finalParams() }], { time: args.time, threads: args.threads, label: 'E1 mở rộng' });
for (const r of res) Object.assign(r, pick.get(files.find((f) => path.basename(f) === r.file)));
const rows = [];
for (const [gname] of GROUPS) {
  const by = (c) => res.filter((r) => r.group === gname && r.config === c && !r.error);
  const F = by('full'), B = by('bkr');
  let w = 0, t = 0, l = 0;
  for (const b of B) { const f = F.find((x) => x.file === b.file); if (!f) continue; if (b.nValid > f.nValid) w++; else if (b.nValid < f.nValid) l++; else t++; }
  for (const [name, R] of [['GLS toàn tấm', F], ['BKR v2', B]]) {
    rows.push([gname, name, R.length, R.reduce((s, r) => s + r.nValid, 0), R.reduce((s, r) => s + r.nMax, 0), (R.reduce((s, r) => s + r.util, 0) / (R.length || 1)) * 100, quantile(R.map((r) => r.timeToBest), 0.5), R.filter((r) => r.valid).length + '/' + R.length, name === 'BKR v2' ? `${w}/${t}/${l}` : '']);
  }
}
const md = [`# E1 mở rộng — GLS toàn tấm vs BKR v2 (${files.length} file, ${args.time} s, 1 luồng)`, '',
  mdTable(['Nhóm', 'Thuật toán', 'File', 'Σ n', 'Σ n_max', 'Sử dụng TB (%)', 'Trung vị t đến nghiệm cuối (s)', 'Hợp lệ', 'BKR thắng/hoà/thua'], rows)].join('\n');
writeResults('phase4', 'e1_scale', { json: res.map(({ stats, timeline, decisions, ...r }) => r), md, csv: res.map(({ stats, timeline, decisions, ...r }) => r) });
console.log(md);
