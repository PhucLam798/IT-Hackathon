#!/usr/bin/env node
// PHASE 4 — T1 theo từng mẫu: chạy danh mục cấu hình trên file train, học kNN (đặc trưng tĩnh → cấu hình tốt nhất).
// Đồng thời gom nhật ký thao tác refine v2 (ngữ cảnh, thao tác, phần thưởng) làm prior LinUCB cho Destroy & Repair.
// node phase4_bkr_v2/t1_portfolio.mjs [--files 88] [--time 60]
import { parseArgs, selectFiles, readJson, mdTable, writeResults } from '../common/util.mjs';
import { runGrid } from '../common/experiment.mjs';
import { prepareProblem } from '../core/problem.js';
import { staticFeatures, selectorVector, SELECT_FEATURES, linucbPrior } from '../core/controller.js';
import { portfolio, V2 } from './configs.mjs';

const args = parseArgs(process.argv.slice(2), { files: 88, time: 60, k: 7 });
const files = selectFiles({ files: args.files, split: 'train', offset: 1 });
const cfgs = portfolio().map((c) => ({ name: c.name, params: { ...c.params, ...V2 } }));
const res = await runGrid(files, cfgs, { time: args.time, threads: args.threads, label: 'T1 danh mục' });

const byFile = new Map();
for (const r of res) {
  if (r.error) continue;
  if (!byFile.has(r.file)) byFile.set(r.file, {});
  byFile.get(r.file)[r.config] = r;
}
const names = cfgs.map((c) => c.name);
const points = [], scores = [], fileNames = [];
for (const f of files) {
  const base = f.split('/').pop();
  const row = byFile.get(base);
  if (!row || names.some((n) => !row[n])) continue;
  const stat = staticFeatures(prepareProblem(readJson(f)));
  points.push(selectorVector(stat));
  scores.push(names.map((n) => row[n].nValid / Math.max(1, row[n].nMax)));
  fileNames.push(base);
}
const d = SELECT_FEATURES.length;
const mean = new Array(d).fill(0), std = new Array(d).fill(0);
for (const p of points) p.forEach((v, i) => { mean[i] += v / points.length; });
for (const p of points) p.forEach((v, i) => { std[i] += (v - mean[i]) ** 2 / points.length; });
for (let i = 0; i < d; i++) std[i] = Math.sqrt(std[i]) || 1;
const Z = points.map((p) => p.map((v, i) => (v - mean[i]) / std[i]));
const sumN = names.map((n) => fileNames.reduce((s, f) => s + byFile.get(f)[n].nValid, 0));
const fallback = sumN.indexOf(Math.max(...sumN));

// Đánh giá chéo leave-one-out: chọn theo kNN so với luôn dùng một cấu hình.
let looN = 0, oracleN = 0;
for (let i = 0; i < Z.length; i++) {
  const dist = Z.map((z, j) => [j === i ? Infinity : z.reduce((s, v, k) => s + (v - Z[i][k]) ** 2, 0), j]).sort((a, b) => a[0] - b[0]).slice(0, args.k);
  const acc = names.map(() => 0);
  for (const [dd, j] of dist) { const w = 1 / (1 + Math.sqrt(dd)); scores[j].forEach((s, c) => { acc[c] += w * s; }); }
  let best = fallback;
  acc.forEach((v, c) => { if (v > acc[best] + 1e-12) best = c; });
  const row = byFile.get(fileNames[i]);
  looN += row[names[best]].nValid;
  oracleN += Math.max(...names.map((n) => row[n].nValid));
}
const selector = { features: SELECT_FEATURES, mean, std, k: args.k, points: Z, scores, files: fileNames, fallback, configs: portfolio().map((c) => ({ name: c.name, params: c.params })) };
const logs = res.filter((r) => !r.error).flatMap((r) => r.stats?.ops?.log ?? []);
const prior = linucbPrior(logs, 5, 5, 0.25);
const opStats = {};
for (const r of res) for (const [k, v] of Object.entries(r.stats?.ops?.counts ?? {})) { opStats[k] ??= { n: 0, ok: 0 }; opStats[k].n += v; opStats[k].ok += r.stats.ops.success[k] ?? 0; }

const md = [
  `# T1 theo từng mẫu — danh mục ${names.length} cấu hình × ${fileNames.length} file train × ${args.time} s`, '',
  mdTable(['Cấu hình', 'Σ n', 'Số file thắng (kể cả hoà)'], names.map((n, c) => [n, sumN[c], fileNames.filter((f) => byFile.get(f)[n].nValid === Math.max(...names.map((m) => byFile.get(f)[m].nValid))).length])), '',
  `- Luôn dùng cấu hình tốt nhất chung (${names[fallback]}): Σ n = ${sumN[fallback]}`,
  `- Chọn theo kNN (k = ${args.k}, leave-one-out): Σ n = ${looN} (${looN - sumN[fallback] >= 0 ? '+' : ''}${looN - sumN[fallback]})`,
  `- Oracle (biết trước cấu hình tốt nhất từng file): Σ n = ${oracleN}`, '',
  `## Thao tác refine v2 (${logs.length} lượt)`, '',
  mdTable(['Thao tác', 'Số lượt', 'Thành công'], Object.entries(opStats).map(([k, v]) => [k, v.n, v.ok])),
].join('\n');
writeResults('phase4', 'selector', { json: selector, md });
writeResults('phase4', 'op_prior', { json: { prior, logs: logs.length, opStats } });
writeResults('phase4', 't1_portfolio_runs', { json: res.map(({ stats, timeline, decisions, ...r }) => ({ ...r, selected: stats?.selected, ops: stats?.ops?.counts })) });
console.log(md);
