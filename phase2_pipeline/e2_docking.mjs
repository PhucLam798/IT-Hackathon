#!/usr/bin/env node
// PHASE 2 — E2: Ghép khít khối, có/không xoay khối 180°.
// Chỉ số: ℓₖ − ℓₖ′ trung bình mỗi mối ghép; số file tăng n nhờ ghép khít.
// node phase2_pipeline/e2_docking.mjs [--files 12] [--block-time 6] [--max-k 6]
import path from 'node:path';
import { prepareProblem } from '../core/problem.js';
import { rotateBlock, dockTable, knapsack, assemble } from '../core/blocks.js';
import { now } from '../core/search.js';
import { Pool } from '../common/pool.mjs';
import { parseArgs, selectFiles, readJson, mdTable, writeResults, summarize } from '../common/util.mjs';

const args = parseArgs(process.argv.slice(2), { files: 12, blockTime: 6, maxK: 6 });
const files = selectFiles(args);
const pool = new Pool(args.threads);
const probs = new Map(files.map((f) => [f, readJson(f)]));

// 1) Thư viện khối song song (file × k)
const jobs = [];
for (const f of files) {
  const prob = prepareProblem(probs.get(f));
  const K = Math.max(1, Math.min(args.maxK, prob.nMax, Math.floor(250 / prob.piecesPerSet) || 1));
  for (let k = 1; k <= K; k++) jobs.push({ f, k });
}
console.error(`E2: ${jobs.length} khối × ${args.blockTime}s trên ${pool.size} luồng`);
let done = 0;
const blocks = await Promise.all(jobs.map(({ f, k }) =>
  pool.run('block', { problem: probs.get(f), job: { k, timeMs: args.blockTime * 1000, seed: 1, params: {} } })
    .then((r) => { process.stderr.write(`\r  ${++done}/${jobs.length}`); return { f, ...r }; })));
process.stderr.write('\n');
await pool.close();

// 2) So sánh 3 chế độ ghép trên cùng thư viện khối
const rows = [];
const gainsT = [], gainsR = [];
for (const f of files) {
  const json = probs.get(f);
  const prob = prepareProblem(json);
  const bl = blocks.filter((b) => b.f === f && b.ok && b.bestLength <= prob.L);
  const plain = bl.map((b) => ({ k: b.k, len: b.bestLength, snap: b.best, rot: false }));
  const withRot = plain.flatMap((v) => [v, { ...v, snap: rotateBlock(v.snap, v.len, prob.W), rot: true }]);
  const zero = (vs) => vs.map(() => new Float64Array(vs.length));
  const t1 = now();
  const gT = dockTable(prob, plain);
  const t2 = now();
  const gR = dockTable(prob, withRot);
  const t3 = now();
  for (let a = 0; a < plain.length; a++) for (let b = 0; b < plain.length; b++) gainsT.push(gT[a][b]);
  for (let a = 0; a < withRot.length; a++) for (let b = 0; b < withRot.length; b++) gainsR.push(gR[a][b]);
  const evalMode = (vars, gain, dock = true) => {
    const ks = knapsack(vars, gain, prob.L, prob.searchGap, prob.nMax);
    const asm = assemble(prob, vars, ks.sequence, { dock });
    return { n: asm.valid ? asm.n : 0, len: asm.length, seq: ks.sequence.map((i) => vars[i].k + (vars[i].rot ? 'R' : '')).join('+'), joins: asm.joins };
  };
  const m0 = evalMode(plain, zero(plain), false), m1 = evalMode(plain, gT), m2 = evalMode(withRot, gR);
  const meanJoin = (m) => (m.joins.length ? m.joins.reduce((s, x) => s + x, 0) / m.joins.length : 0);
  rows.push({
    file: path.basename(f), nMax: prob.nMax, blocks: bl.map((b) => `${b.k}:${b.bestLength.toFixed(0)}`).join(' '),
    n_noDock: m0.n, n_dock: m1.n, n_dockRot: m2.n, len_noDock: m0.len, len_dock: m1.len, len_dockRot: m2.len,
    joinGain_dock: meanJoin(m1), joinGain_dockRot: meanJoin(m2), seq: m2.seq, dockMs: t2 - t1, dockRotMs: t3 - t2,
  });
}
const sum = (k) => rows.reduce((s, r) => s + r[k], 0);
const sT = summarize(gainsT), sR = summarize(gainsR);
const md = [
  `# E2 — Ghép khít khối (${rows.length} file, khối ${args.blockTime}s/khối, k ≤ ${args.maxK})`, '',
  mdTable(['Chế độ', 'Σ n', 'Số file tăng n so với không ghép', 'Lợi ích TB mỗi mối ghép trong nghiệm (mm)', 'Thời gian tính bảng (ms, TB)'], [
    ['Không ghép (nối thẳng + khe)', sum('n_noDock'), '—', 0, 0],
    ['Ghép khít (tịnh tiến)', sum('n_dock'), rows.filter((r) => r.n_dock > r.n_noDock).length, sum('joinGain_dock') / rows.length, sum('dockMs') / rows.length],
    ['Ghép khít + xoay khối 180°', sum('n_dockRot'), rows.filter((r) => r.n_dockRot > r.n_noDock).length, sum('joinGain_dockRot') / rows.length, sum('dockRotMs') / rows.length],
  ]), '',
  `Phân bố ℓₖ − ℓₖ′ trên mọi cặp khối (mm): tịnh tiến trung vị ${sT.median.toFixed(2)}, P90 ${sT.p90.toFixed(2)}, max ${sT.max.toFixed(2)} · có xoay trung vị ${sR.median.toFixed(2)}, P90 ${sR.p90.toFixed(2)}, max ${sR.max.toFixed(2)}.`, '',
  '## Chi tiết', '',
  mdTable(['File', 'n_max', 'Khối k:ℓ (mm)', 'n không ghép', 'n ghép', 'n ghép+xoay', 'Chuỗi knapsack'], rows.map((r) => [r.file, r.nMax, r.blocks, r.n_noDock, r.n_dock, r.n_dockRot, r.seq])),
].join('\n');
writeResults('phase2', 'e2_docking', { json: rows, md, csv: rows });
console.log(md);
