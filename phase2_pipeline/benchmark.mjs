#!/usr/bin/env node
// PHASE 2 — Benchmark đầy đủ (mục B3 hồ sơ): n, tỉ lệ sử dụng, thời gian trên N file; so với baseline và cận trên.
// node phase2_pipeline/benchmark.mjs [--algo bkr] [--files 1000] [--time 120] [--threads N] [--params p.json] [--save]
import path from 'node:path';
import fs from 'node:fs';
import { parseArgs, selectFiles, readJson, mdTable, writeResults, summarize, RESULTS_DIR } from '../common/util.mjs';
import { runGrid } from '../common/experiment.mjs';

const args = parseArgs(process.argv.slice(2), { algo: 'bkr', files: 50, time: 30, name: '' });
const files = selectFiles(args);
const extra = args.params ? readJson(args.params).params ?? readJson(args.params) : {};
const name = args.name || `benchmark_${args.algo}_${files.length}f_${args.time}s`;
const res = await runGrid(files, [{ name: args.algo, params: { ...extra, algo: args.algo } }], {
  time: args.time, threads: args.threads, label: 'Benchmark', saveDir: args.save ? `phase2/solutions_${args.algo}` : null,
});
// Baseline từ phase1 (nếu đã chạy) để so sánh
const basePath = path.join(RESULTS_DIR, 'phase1', 'baseline.json');
const base = fs.existsSync(basePath) ? new Map(readJson(basePath).map((r) => [r.file, r])) : new Map();
const ok = res.filter((r) => !r.error);
const S = (f) => summarize(ok.map(f));
const sumN = ok.reduce((s, r) => s + r.nValid, 0);
const sumMax = ok.reduce((s, r) => s + r.nMax, 0);
const sumBase = ok.reduce((s, r) => s + (base.get(r.file)?.n ?? NaN), 0);
const md = [
  `# Benchmark — ${args.algo} · ${ok.length} file · ${args.time} s/file (1 luồng/lần chạy)`, '',
  mdTable(['Chỉ số', 'Min', 'Trung vị', 'Trung bình', 'P90', 'Max'], [
    ['n', (r) => r.nValid], ['n_max − n', (r) => r.nMax - r.nValid], ['Tỉ lệ sử dụng (%)', (r) => r.util * 100],
    ['Thời gian chạy (s)', (r) => r.time], ['Thời gian đến nghiệm cuối (s)', (r) => r.timeToBest], ['Khe nhỏ nhất (mm)', (r) => r.minGap],
  ].map(([l, f]) => { const s = S(f); return [l, s.min, s.median, s.mean, s.p90, s.max]; })), '',
  `- Σ n = **${sumN}** · Σ n_max = ${sumMax} (đạt ${((100 * sumN) / sumMax).toFixed(1)}% cận trên)` + (Number.isFinite(sumBase) ? ` · baseline Σ n = ${sumBase} (+${sumN - sumBase})` : ''),
  `- Σ WA = ${(ok.reduce((s, r) => s + r.WA, 0) / 1e6).toFixed(3)} m²`,
  `- Hợp lệ theo checker: **${ok.filter((r) => r.valid).length}/${ok.length}** · vùng an toàn (khe ≥ 1,0001): ${ok.filter((r) => r.strictValid).length}/${ok.length} · lỗi chạy: ${res.length - ok.length}`,
  `- Quá ${args.time} s: ${ok.filter((r) => r.time > args.time).length}`,
].join('\n');
const rows = ok.map((r) => ({ file: r.file, n: r.nValid, nMax: r.nMax, baseline: base.get(r.file)?.n ?? '', util: r.util, WA: r.WA, time: r.time, timeToBest: r.timeToBest, valid: r.valid, minGap: r.minGap, stopReason: r.stopReason, knapsack: r.stats?.knapsack?.sequence?.join('+') ?? '' }));
writeResults('phase2', name, { json: res.map(({ stats, ...r }) => r), md, csv: rows });
console.log(md);
