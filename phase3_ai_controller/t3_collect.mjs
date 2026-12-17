#!/usr/bin/env node
// PHASE 3 — Tầng 3 (bước 1): thu nhãn quỹ đạo cho mô hình dừng sớm.
// Mỗi file chạy BKR KHÔNG dừng sớm (hết ngân sách) với vài seed; ghi đặc trưng tại mỗi điểm quyết định (mỗi lần thử n+1).
// Nhãn y = 1 nếu về sau lượt chạy đó vẫn đạt n lớn hơn n tại thời điểm quyết định.
// node phase3_ai_controller/t3_collect.mjs [--files 40] [--time 30] [--seeds 1,2] [--params results/phase3/t1_best_params.json]
import path from 'node:path';
import fs from 'node:fs';
import { parseArgs, selectFiles, readJson, writeResults, RESULTS_DIR } from '../common/util.mjs';
import { runGrid } from '../common/experiment.mjs';
import { FEATURE_NAMES } from '../core/controller.js';

const args = parseArgs(process.argv.slice(2), { files: 40, time: 30, seeds: '1,2' });
const files = selectFiles({ files: args.files });
const tuned = args.params ?? path.join(RESULTS_DIR, 'phase3', 't1_best_params.json');
const base = fs.existsSync(tuned) ? readJson(tuned).params : { algo: 'bkr' };
console.error(`Tham số: ${fs.existsSync(tuned) ? tuned : 'mặc định'}`);
const res = await runGrid(files, [{ name: 'collect', params: { ...base, algo: 'bkr', utilStop: 1, stallSec: 1e9, stopModel: null } }], {
  time: args.time, seeds: String(args.seeds).split(',').map(Number), threads: args.threads, keepDecisions: true, label: 'T3 collect',
});
const rows = [];
for (const r of res) {
  if (r.error || !r.decisions) continue;
  for (const d of r.decisions) {
    rows.push({ file: r.file, seed: r.seed, t: d.t / 1000, n: d.n, finalN: r.nValid, total: r.time, x: d.x, y: r.nValid > d.n ? 1 : 0 });
  }
}
const pos = rows.filter((r) => r.y === 1).length;
writeResults('phase3', 't3_dataset', { json: { features: FEATURE_NAMES, timeLimit: args.time, rows } });
console.log(`${rows.length} điểm quyết định từ ${res.length} lượt chạy · nhãn dương (còn tăng n) ${pos} (${((100 * pos) / (rows.length || 1)).toFixed(1)}%)`);
