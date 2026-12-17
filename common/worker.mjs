// Worker thread: nhận tác vụ từ Pool.
import { parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { solve, runBlockJob } from '../core/solver.js';
import { checkSolution } from '../core/checker.js';
import { stringifySolution } from '../core/io.js';

export async function solveFileTask({ file, params = {}, outFile = null, keepDecisions = false, problem = null }) {
  const json = problem ?? JSON.parse(fs.readFileSync(file, 'utf8'));
  const r = await solve(json, params);
  const text = stringifySolution(r.solution);
  const chk = checkSolution(json, JSON.parse(text));
  if (outFile) {
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, text);
  }
  const prob = r.prob;
  return {
    file: path.basename(file), algo: r.algo, n: r.n, nValid: chk.nValid, nMax: r.nMax, nMaxArea: r.nMaxArea,
    piecesPerSet: prob.piecesPerSet, piecesOnSheet: r.n * prob.piecesPerSet, setArea: prob.setArea,
    util: chk.utilization, WA: chk.WA, valid: chk.valid, strictValid: chk.strictValid, minGap: chk.minGap,
    violations: chk.violationCount, errors: chk.errors.length,
    time: r.totalTime / 1000, timeToBest: r.timeToBest / 1000, stopReason: r.stopReason,
    timeline: r.timeline.map(([t, n, s]) => [+(t / 1000).toFixed(3), n, s]),
    stats: r.stats, decisions: keepDecisions ? r.decisions : undefined,
  };
}

if (parentPort) {
  parentPort.on('message', async ({ id, kind, args }) => {
    try {
      let result;
      if (kind === 'block') result = runBlockJob(args.problem, args.job);
      else if (kind === 'solveFile') result = await solveFileTask(args);
      else throw new Error('unknown task ' + kind);
      parentPort.postMessage({ id, result });
    } catch (e) {
      parentPort.postMessage({ id, error: e.stack || String(e) });
    }
  });
}
