#!/usr/bin/env node
// PHASE 1 — Thí nghiệm E1: GLS toàn tấm ('full') vs Block–Knapsack–Refine ('bkr'), cùng ngân sách thời gian,
// trên 3 nhóm quy mô (số mảnh trên tấm ở mức 85%): ~150, ~400, ~1.200.
// node phase1_foundation/e1_full_vs_bkr.mjs [--per-group 4] [--time 30] [--seeds 1,2] [--threads N]
import path from 'node:path';
import { prepareProblem } from '../core/problem.js';
import { parseArgs, listTrain, readJson, mdTable, writeResults, quantile } from '../common/util.mjs';
import { runGrid } from '../common/experiment.mjs';

const args = parseArgs(process.argv.slice(2), { perGroup: 4, time: 30, seeds: '1' });
const seeds = String(args.seeds).split(',').map(Number);
const GROUPS = [['~150 mảnh', 150], ['~400 mảnh', 410], ['~1.200 mảnh', 1150]];

// Chọn file gần mục tiêu nhất cho từng nhóm (số mảnh trên tấm ở 85%).
const all = listTrain().map((f) => {
  const p = prepareProblem(readJson(f));
  return { f, pieces85: Math.floor((0.85 * p.L * p.W) / p.setArea) * p.piecesPerSet };
});
const pick = new Map();
for (const [g, target] of GROUPS) {
  const chosen = all.slice().sort((a, b) => Math.abs(a.pieces85 - target) - Math.abs(b.pieces85 - target)).slice(0, args.perGroup);
  for (const c of chosen) pick.set(c.f, { group: g, pieces85: c.pieces85 });
}
const files = [...pick.keys()];
const configs = [
  { name: 'full', params: { algo: 'full' } },
  { name: 'bkr', params: { algo: 'bkr' } },
];
const res = await runGrid(files, configs, { time: args.time, seeds, threads: args.threads, label: 'E1', saveDir: args.save ? 'phase1/e1_solutions' : null });
for (const r of res) Object.assign(r, pick.get(files.find((f) => path.basename(f) === r.file)));

const rows = [];
const decisions = [];
for (const [g] of GROUPS) {
  const by = (cfg) => res.filter((r) => r.group === g && r.config === cfg && !r.error);
  const F = by('full'), B = by('bkr');
  let win = 0, tie = 0, loss = 0;
  for (const b of B) {
    const f = F.find((x) => x.file === b.file && x.seed === b.seed);
    if (!f) continue;
    // Luật thi: WA trước (n lớn hơn thắng); bằng n thì chương trình kết thúc sớm hơn thắng.
    if (b.nValid > f.nValid) win++;
    else if (b.nValid < f.nValid) loss++;
    else if (Math.abs(b.time - f.time) < 0.05) tie++;
    else if (b.time < f.time) win++; else loss++;
  }
  for (const [name, R] of [['full', F], ['bkr', B]]) {
    rows.push([g, name, R.length, R.reduce((s, r) => s + r.nValid, 0), R.reduce((s, r) => s + r.nMax, 0),
      (R.reduce((s, r) => s + r.util, 0) / (R.length || 1)) * 100, quantile(R.map((r) => r.timeToBest), 0.5), quantile(R.map((r) => r.time), 0.5),
      R.filter((r) => r.valid).length + '/' + R.length]);
  }
  decisions.push(`- ${g}: BKR thắng/hoà/thua = ${win}/${tie}/${loss} (bằng n thì so tổng thời gian chạy)`);
}
const sumN = (c) => res.filter((r) => r.config === c && !r.error).reduce((s, r) => s + r.nValid, 0);
const verdict = sumN('bkr') >= sumN('full')
  ? 'BKR ≥ GLS toàn tấm về tổng n → giữ kiến trúc chốt (Phương án 8).'
  : 'GLS toàn tấm thắng tổng n → xem xét chiến lược lai theo số mảnh (đúng quy tắc E1).';
const md = [
  `# E1 — GLS toàn tấm vs Block–Knapsack–Refine`, '',
  `Ngân sách ${args.time} s/file, seeds ${seeds.join(',')}, 1 luồng/lần chạy. ${files.length} file (${args.perGroup}/nhóm).`, '',
  mdTable(['Nhóm', 'Thuật toán', 'Lượt', 'Σ n', 'Σ n_max', 'Sử dụng TB (%)', 'Trung vị t đến nghiệm cuối (s)', 'Trung vị t chạy (s)', 'Hợp lệ'], rows), '',
  ...decisions, '', `**Kết luận tự động:** ${verdict}`,
].join('\n');
writeResults('phase1', 'e1_full_vs_bkr', { json: res, md, csv: res.map(({ timeline, stats, decisions: _d, ...r }) => r) });
console.log(md);
