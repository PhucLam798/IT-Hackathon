// Pool worker_threads: chạy song song các tác vụ 'block' (một khối k bộ) hoặc 'solveFile' (giải + kiểm tra một file).
import { Worker } from 'node:worker_threads';
import os from 'node:os';

const WORKER_URL = new URL('./worker.mjs', import.meta.url);

export function defaultThreads() {
  return Math.max(1, (os.availableParallelism?.() ?? os.cpus().length) - 1);
}

export class Pool {
  constructor(size = defaultThreads()) {
    this.size = size;
    this.workers = [];
    this.idle = [];
    this.queue = [];
    this.pending = new Map();
    this.seq = 0;
    for (let i = 0; i < size; i++) this.spawn();
  }

  spawn() {
    const w = new Worker(WORKER_URL);
    w.on('message', ({ id, result, error }) => {
      const p = this.pending.get(id);
      this.pending.delete(id);
      this.idle.push(w);
      this.pump();
      if (!p) return;
      if (error) p.reject(new Error(error)); else p.resolve(result);
    });
    w.on('error', (e) => {
      for (const [id, p] of this.pending) if (p.worker === w) { p.reject(e); this.pending.delete(id); }
    });
    this.workers.push(w);
    this.idle.push(w);
  }

  run(kind, args) {
    return new Promise((resolve, reject) => {
      this.queue.push({ id: ++this.seq, kind, args, resolve, reject });
      this.pump();
    });
  }

  pump() {
    while (this.idle.length && this.queue.length) {
      const w = this.idle.pop();
      const t = this.queue.shift();
      this.pending.set(t.id, { resolve: t.resolve, reject: t.reject, worker: w });
      w.postMessage({ id: t.id, kind: t.kind, args: t.args });
    }
  }

  async close() {
    await Promise.all(this.workers.map((w) => w.terminate()));
  }
}

// env cho solve(): chạy các block job trên pool.
export function poolEnv(pool, problemJson) {
  return {
    runJobs: (jobs, onResult) => Promise.all(jobs.map((job) =>
      pool.run('block', { problem: problemJson, job }).then((r) => { onResult?.(r); return r; }))),
  };
}

// Chạy danh sách tác vụ solveFile với thanh tiến trình đơn giản.
export async function runFiles(pool, tasks, { label = '' } = {}) {
  let done = 0;
  const t0 = Date.now();
  const out = await Promise.all(tasks.map((args) => pool.run('solveFile', args).then((r) => {
    done++;
    const eta = ((Date.now() - t0) / done) * (tasks.length - done) / 1000;
    process.stderr.write(`\r${label} ${done}/${tasks.length}  ETA ${eta.toFixed(0)}s   `);
    return r;
  }, (e) => {
    done++;
    return { file: args.file, error: String(e.message || e) };
  })));
  process.stderr.write('\n');
  return out;
}
