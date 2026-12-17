#!/usr/bin/env node
// Solver dòng lệnh: node solver_cli.mjs <input.json> [output.json] [--algo bkr|full|baseline] [--time 120] [--threads 8]
//                   [--seed 1] [--controller rule|bandit] [--stop-model results/phase3/t3_model.json] [--params params.json]
import fs from 'node:fs';
import { solve } from './core/solver.js';
import { checkSolution } from './core/checker.js';
import { stringifySolution } from './core/io.js';
import { Pool, poolEnv, defaultThreads } from './common/pool.mjs';
import { parseArgs, readJson } from './common/util.mjs';

const args = parseArgs(process.argv.slice(2), { algo: 'bkr', time: 120, threads: defaultThreads(), seed: 1 });
const [input, output] = args._;
if (!input) {
  console.error('Cách dùng: node solver_cli.mjs <input.json> [output.json] [--algo bkr|full|baseline] [--time 120] [--threads N]');
  process.exit(1);
}
const json = readJson(input);
const params = {
  ...(args.params ? (readJson(args.params).params ?? readJson(args.params)) : {}),
  algo: args.algo, timeLimit: args.time, threads: args.threads, seed: args.seed,
};
if (args.controller) params.controller = args.controller;
if (args.stopModel) params.stopModel = readJson(args.stopModel).model ?? readJson(args.stopModel);
if (args.stopThreshold) params.stopThreshold = args.stopThreshold;

const pool = params.threads > 1 && params.algo === 'bkr' ? new Pool(params.threads) : null;
const t0 = Date.now();
const r = await solve(json, params, (ev) => {
  if (args.quiet) return;
  const t = (ev.t / 1000 || 0).toFixed(1);
  if (ev.type === 'best') console.error(`[${t}s] n = ${ev.n} (${ev.stage})`);
  else if (ev.type === 'stage' && ev.stage === 'assembled') console.error(`[${t}s] knapsack: ${ev.sequence.join(' + ')} → n = ${ev.n}, dài ${ev.length.toFixed(1)} mm`);
  else if (ev.type === 'stage' && ev.stage === 'refine') console.error(`[${t}s] refine n+1: ${ev.ok ? 'OK' : 'thất bại'} (${ev.mode}, cửa sổ ${Math.round(ev.window)} mm)`);
}, pool ? poolEnv(pool, json) : {});
if (pool) await pool.close();
const text = stringifySolution(r.solution);
const chk = checkSolution(json, JSON.parse(text));
if (output) fs.writeFileSync(output, text);
const wall = (Date.now() - t0) / 1000;
console.error(`n = ${r.n} / n_max ${r.nMax} · sử dụng ${(chk.utilization * 100).toFixed(2)}% · WA = ${chk.WA.toFixed(3)} mm² · ` +
  `checker: ${chk.valid ? 'HỢP LỆ' : 'LỖI'} (khe nhỏ nhất ${chk.minGap?.toFixed(6)} mm) · ${wall.toFixed(2)} s · dừng: ${r.stopReason}`);
if (!output) process.stdout.write(text + '\n');
process.exit(chk.valid ? 0 : 2);
