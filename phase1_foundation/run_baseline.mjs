#!/usr/bin/env node
// PHASE 1 — Phương án 0 (Bounding Box + Shelf) trên toàn bộ train: mốc đối chứng cho mọi thí nghiệm sau.
// node phase1_foundation/run_baseline.mjs [--files N]
import path from 'node:path';
import { prepareProblem } from '../core/problem.js';
import { solveBaseline } from '../core/baseline.js';
import { buildSolution, stringifySolution } from '../core/io.js';
import { checkSolution } from '../core/checker.js';
import { parseArgs, selectFiles, readJson, summarize, mdTable, writeResults, fmt } from '../common/util.mjs';

const args = parseArgs(process.argv.slice(2));
const files = selectFiles(args);
const rows = [];
let invalid = 0;
const t0 = Date.now();
for (const file of files) {
  const json = readJson(file);
  const ts = performance.now();
  const prob = prepareProblem(json);
  const r = solveBaseline(prob);
  const ms = performance.now() - ts;
  const sol = JSON.parse(stringifySolution(buildSolution(prob, r.items, r.n)));
  const chk = checkSolution(json, sol);
  if (!chk.valid) invalid++;
  rows.push({
    file: path.basename(file), n: chk.nValid, nMax: prob.nMax, util: chk.utilization * 100, WA: chk.WA,
    gap: prob.nMax - chk.nValid, ms, valid: chk.valid,
  });
}
const S = (k) => summarize(rows.map((r) => r[k]));
const md = [
  `# Phase 1 — Baseline BBox + Shelf (${rows.length} file, ${((Date.now() - t0) / 1000).toFixed(1)} s)`, '',
  mdTable(['Chỉ số', 'Min', 'Trung vị', 'Trung bình', 'P90', 'Max'],
    [['n', 'n'], ['n_max (cận diện tích)', 'nMax'], ['Tỉ lệ sử dụng (%)', 'util'], ['n_max − n', 'gap'], ['Thời gian (ms)', 'ms']]
      .map(([l, k]) => { const s = S(k); return [l, s.min, s.median, s.mean, s.p90, s.max]; })),
  '',
  `- Tổng n = **${rows.reduce((s, r) => s + r.n, 0)}**, tổng WA = ${fmt(rows.reduce((s, r) => s + r.WA, 0) / 1e6, 1)} m² (= mm² / 10⁶).`,
  `- Hợp lệ theo checker: ${rows.length - invalid}/${rows.length}.`,
  `- Trần mật độ của baseline bị khóa bởi tỉ lệ lấp hình chữ nhật bao (trung vị ~72%, xem phase0).`,
].join('\n');
writeResults('phase1', 'baseline', { json: rows, md, csv: rows });
console.log(md);
