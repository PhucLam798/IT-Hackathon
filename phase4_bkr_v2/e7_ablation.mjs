#!/usr/bin/env node
// PHASE 4 — E7: Ablation kiến trúc mới ở ngân sách thi đấu (mặc định 120 s) trên validation + OOD.
//   A Quy tắc · B +T1 chung · C +T1 theo từng mẫu · D +T2 contextual (LinUCB) · E +refine v2 (biên + nối khối + D&R do AI chọn)
// node phase4_bkr_v2/e7_ablation.mjs [--files 40] [--ood 24] [--time 120]
import path from 'node:path';
import fs from 'node:fs';
import { parseArgs, selectFiles, listTrain, mdTable, writeResults, quantile, ROOT } from '../common/util.mjs';
import { runGrid } from '../common/experiment.mjs';
import { t1Global, loadSelector, loadOpPrior } from './configs.mjs';

const args = parseArgs(process.argv.slice(2), { files: 40, ood: 24, time: 120 });
const val = selectFiles({ files: args.files, split: 'val' });
const oodDir = path.join(ROOT, 'data', 'ood');
const ood = fs.existsSync(oodDir) ? selectFiles({ files: args.ood }, listTrain(oodDir)) : [];
const g = t1Global();
const sel = loadSelector();
if (!sel) throw new Error('Chưa có results/phase4/selector.json — chạy t1_portfolio.mjs trước');
const configs = [
  { name: 'A Quy tắc', params: { algo: 'bkr' } },
  { name: 'B +T1 chung', params: { ...g } },
  { name: 'C +T1 từng mẫu', params: { ...g, selector: sel } },
  { name: 'D +T2 contextual', params: { ...g, selector: sel, controller: 'linucb' } },
  { name: 'E +Refine v2 (D&R)', params: { ...g, selector: sel, controller: 'linucb', refineMode: 'v2', opPrior: loadOpPrior() } },
];
const files = val.concat(ood);
const res = await runGrid(files, configs, { time: args.time, threads: args.threads, label: 'E7' });
const isOod = (r) => !/^set_/.test(r.file);
const rows = [];
const sum = (R, f) => R.reduce((s, r) => s + f(r), 0);
for (const subset of ['validation', 'OOD', 'tổng']) {
  const A = res.filter((r) => r.config === configs[0].name && !r.error && (subset === 'tổng' || (subset === 'OOD') === isOod(r)));
  for (const c of configs) {
    const R = res.filter((r) => r.config === c.name && (subset === 'tổng' || (subset === 'OOD') === isOod(r)));
    if (!R.length) continue;
    const ok = R.filter((r) => !r.error);
    const n = sum(ok, (r) => r.nValid), nA = sum(A, (r) => r.nValid);
    rows.push([subset, c.name, n, `${n - nA >= 0 ? '+' : ''}${n - nA} (${(((n - nA) / nA) * 100).toFixed(2)}%)`,
      (sum(ok, (r) => r.util) / ok.length * 100).toFixed(2), quantile(ok.map((r) => r.time), 0.5),
      ok.filter((r) => !r.valid).length, ok.filter((r) => r.time > args.time).length, R.length - ok.length]);
  }
}
const sels = {};
for (const r of res.filter((r) => r.config.startsWith('C') && r.stats?.selected)) sels[r.stats.selected] = (sels[r.stats.selected] ?? 0) + 1;
const opsAgg = {};
for (const r of res.filter((r) => r.config.startsWith('E'))) for (const [k, v] of Object.entries(r.stats?.ops?.counts ?? {})) { opsAgg[k] ??= [0, 0]; opsAgg[k][0] += v; opsAgg[k][1] += r.stats.ops.success[k] ?? 0; }
const md = [
  `# E7 — Ablation kiến trúc mới (${val.length} validation + ${ood.length} OOD, ${args.time} s/file, 1 luồng)`, '',
  mdTable(['Tập', 'Cấu hình', 'Σ n', 'So với A', 'Sử dụng TB (%)', 'Trung vị t (s)', 'Không hợp lệ', 'Quá giờ', 'Lỗi chạy'], rows), '',
  `- Cấu hình T1 theo từng mẫu đã chọn (C): ${Object.entries(sels).map(([k, v]) => `${k} × ${v}`).join(', ')}`,
  `- Thao tác refine v2 (E): ${Object.entries(opsAgg).map(([k, [n, ok]]) => `${k} ${ok}/${n}`).join(', ')}`,
].join('\n');
const csv = res.map((r) => ({ file: r.file, config: r.config, n: r.nValid, nMax: r.nMax, util: r.util, time: r.time, valid: r.valid, selected: r.stats?.selected ?? '', ood: isOod(r) }));
writeResults('phase4', 'e7_ablation', { json: res.map(({ stats, timeline, decisions, ...r }) => ({ ...r, selected: stats?.selected, ops: stats?.ops?.counts, opsOk: stats?.ops?.success })), md, csv });
console.log(md);
