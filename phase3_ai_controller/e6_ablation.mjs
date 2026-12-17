#!/usr/bin/env node
// PHASE 3 — E6: Ablation AI + OOD. Quy tắc / +T1 / +T1+T2 / +T1+T2+T3 trên file validation và bộ OOD.
// Bắt buộc: 0 lỗi khe, 0 lần quá giờ, không tụt so với bộ điều phối quy tắc.
// node phase3_ai_controller/e6_ablation.mjs [--files 8] [--ood 8] [--time 30]
import path from 'node:path';
import fs from 'node:fs';
import { parseArgs, selectFiles, listTrain, readJson, mdTable, writeResults, quantile, RESULTS_DIR, ROOT } from '../common/util.mjs';
import { runGrid } from '../common/experiment.mjs';

const args = parseArgs(process.argv.slice(2), { files: 8, ood: 8, time: 30, utilStop: 0.9, stall: 0.25 });
const val = selectFiles({ files: args.files, split: 'val' });
const oodDir = path.join(ROOT, 'data', 'ood');
const ood = fs.existsSync(oodDir) ? selectFiles({ files: args.ood }, listTrain(oodDir)) : [];
if (!ood.length) console.error('(Chưa có data/ood — chạy gen_ood.mjs để có tập OOD)');
const T = args.time;
const rule = { algo: 'bkr', controller: 'rule', utilStop: args.utilStop, stallSec: args.stall * T };
const t1Path = path.join(RESULTS_DIR, 'phase3', 't1_best_params.json');
const t3Path = path.join(RESULTS_DIR, 'phase3', 't3_model.json');
const t1 = fs.existsSync(t1Path) ? readJson(t1Path).params : null;
const t3raw = fs.existsSync(t3Path) ? readJson(t3Path) : null;
const t3 = t3raw && !t3raw.degenerate ? t3raw : null;
const notes = [];
if (t3raw?.degenerate) notes.push(`- T3 bị bỏ qua: mô hình suy biến (${t3raw.positives}/${t3raw.rows} nhãn dương) — xem results/phase3/t3_model.md.`);
const configs = [{ name: 'Quy tắc', params: rule }];
if (t1) configs.push({ name: '+T1', params: { ...rule, ...t1, utilStop: rule.utilStop, stallSec: rule.stallSec } });
const base2 = t1 ? configs[1].params : rule;
configs.push({ name: (t1 ? '+T1' : '') + '+T2', params: { ...base2, controller: 'bandit' } });
if (t3) configs.push({ name: (t1 ? '+T1' : '') + '+T2+T3', params: { ...base2, controller: 'bandit', stopModel: t3.model, stopThreshold: t3.threshold } });
if (!t1) console.error('(Chưa có T1 — chạy t1_tune.mjs)');
if (!t3raw) console.error('(Chưa có T3 — chạy t3_collect.mjs + t3_train.mjs)');
if (t3raw?.degenerate) console.error('(T3 suy biến — bỏ qua trong E6)');

const files = val.concat(ood);
const res = await runGrid(files, configs, { time: T, threads: args.threads, label: 'E6' });
const isOod = (r) => !/^set_/.test(r.file);
const rows = [];
for (const subset of ['validation', 'OOD']) {
  for (const c of configs) {
    const R = res.filter((r) => r.config === c.name && (subset === 'OOD') === isOod(r));
    if (!R.length) continue;
    const ok = R.filter((r) => !r.error);
    rows.push([subset, c.name, ok.reduce((s, r) => s + r.nValid, 0), (ok.reduce((s, r) => s + r.WA, 0) / 1e6).toFixed(3),
      quantile(ok.map((r) => r.time), 0.5), quantile(ok.map((r) => r.time), 0.9),
      ok.filter((r) => !r.valid).length, ok.filter((r) => r.time > T).length, R.length - ok.length]);
  }
}
// Quyết định giữ/bỏ từng module so với cấu hình liền trước
const verdicts = [];
for (let i = 1; i < configs.length; i++) {
  const A = res.filter((r) => r.config === configs[i - 1].name && !r.error), B = res.filter((r) => r.config === configs[i].name && !r.error);
  const dN = B.reduce((s, r) => s + r.nValid, 0) - A.reduce((s, r) => s + r.nValid, 0);
  const tA = quantile(A.map((r) => r.time), 0.5), tB = quantile(B.map((r) => r.time), 0.5);
  const bad = B.filter((r) => !r.valid || r.time > T).length;
  const keep = bad === 0 && (dN > 0 || (dN === 0 && tB <= tA * 0.8));
  verdicts.push(`- ${configs[i].name} so với ${configs[i - 1].name}: Δ Σn = ${dN >= 0 ? '+' : ''}${dN}, thời gian trung vị ${tA.toFixed(1)} → ${tB.toFixed(1)} s, lỗi/quá giờ ${bad} → **${keep ? 'GIỮ' : 'CHƯA ĐẠT'}**`);
}
const md = [
  `# E6 — Ablation AI + OOD (${val.length} file validation + ${ood.length} file OOD, ${T} s)`, '',
  mdTable(['Tập', 'Cấu hình', 'Σ n', 'Σ WA (m²)', 'Trung vị t (s)', 'P90 t (s)', 'Không hợp lệ', 'Quá giờ', 'Lỗi chạy'], rows), '',
  ...verdicts, ...notes, '',
  `Lưu ý nhiễu: solver cắt lát theo đồng hồ thật nên hai lần chạy cùng seed có thể lệch vài bộ; nên dùng nhiều file/seed trước khi kết luận.`, '',
  'Tiêu chí: tổng WA không tệ hơn; nếu bằng n thì thời gian trung vị phải giảm ≥ 20%; 0 lỗi khe, 0 lần quá giờ.',
].join('\n');
writeResults('phase3', 'e6_ablation', { json: res.map(({ stats, timeline, ...r }) => r), md });
console.log(md);
