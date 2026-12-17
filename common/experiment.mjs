// Chạy lưới (file × cấu hình × seed) song song trên Pool, mỗi lần giải dùng 1 luồng.
import path from 'node:path';
import { Pool, runFiles, defaultThreads } from './pool.mjs';
import { RESULTS_DIR } from './util.mjs';

/**
 * configs: [{ name, params }], files: [path], opts: { time, seeds:[..], threads, saveDir, keepDecisions }
 * Trả về mảng kết quả (mỗi phần tử có thêm config, seed).
 */
export async function runGrid(files, configs, { time = 20, seeds = [1], threads = defaultThreads(), saveDir = null, keepDecisions = false, label = '' } = {}) {
  const pool = new Pool(threads);
  const tasks = [];
  for (const cfg of configs) {
    for (const seed of seeds) {
      for (const file of files) {
        const params = { timeLimit: time, ...cfg.params, seed, threads: 1 };
        const outFile = saveDir ? path.join(RESULTS_DIR, saveDir, cfg.name, `${path.basename(file, '.json')}_s${seed}.json`) : null;
        tasks.push({ file, params, outFile, keepDecisions, _cfg: cfg.name, _seed: seed });
      }
    }
  }
  const est = (tasks.length * time) / threads;
  console.error(`${label} ${tasks.length} lượt chạy × ≤${time}s trên ${threads} luồng ≈ ${(est / 60).toFixed(1)} phút`);
  const res = await runFiles(pool, tasks.map(({ _cfg, _seed, ...t }) => t), { label });
  await pool.close();
  return res.map((r, i) => ({ ...r, config: tasks[i]._cfg, seed: tasks[i]._seed }));
}
