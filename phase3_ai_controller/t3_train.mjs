#!/usr/bin/env node
// PHASE 3 — Tầng 3 (bước 2): huấn luyện GBDT P(đạt n+1), chia theo FILE (không rò rỉ), chọn ngưỡng
// sao cho tỉ lệ dừng nhầm ≤ 1% trên validation. So với bộ điều phối quy tắc (ngưỡng tỉ lệ sử dụng).
// node phase3_ai_controller/t3_train.mjs [--max-false-stop 0.01] [--trees 80]
import path from 'node:path';
import { gbdtTrain, gbdtPredict, FEATURE_NAMES } from '../core/controller.js';
import { parseArgs, readJson, mdTable, writeResults, RESULTS_DIR } from '../common/util.mjs';

const args = parseArgs(process.argv.slice(2), { maxFalseStop: 0.01, trees: 80, depth: 3 });
const data = readJson(path.join(RESULTS_DIR, 'phase3', 't3_dataset.json'));
const rows = data.rows;
if (rows.length < 20) { console.error('Quá ít dữ liệu — chạy t3_collect.mjs với nhiều file/seed hơn.'); process.exit(1); }
// chia theo file: băm tên file
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const isVal = (r) => hash(r.file) % 5 === 0;
const tr = rows.filter((r) => !isVal(r)), va = rows.filter(isVal);
const nPos = rows.filter((r) => r.y === 1).length;
const degenerate = nPos === 0 || nPos === rows.length;
const model = gbdtTrain(tr.map((r) => r.x), tr.map((r) => r.y), { trees: args.trees, maxDepth: args.depth, minLeaf: Math.max(3, Math.floor(tr.length / 60)) });

function auc(set) {
  const s = set.map((r) => [gbdtPredict(model, r.x), r.y]).sort((a, b) => a[0] - b[0]);
  let rank = 0, sumPos = 0, nPos = 0;
  for (const [, y] of s) { rank++; if (y) { sumPos += rank; nPos++; } }
  const nNeg = s.length - nPos;
  return nPos && nNeg ? (sumPos - (nPos * (nPos + 1)) / 2) / (nPos * nNeg) : NaN;
}
// Mô phỏng chính sách dừng trên từng lượt chạy: dừng tại điểm quyết định đầu tiên thoả cond.
function simulate(set, cond) {
  const runs = new Map();
  for (const r of set) { const k = `${r.file}|${r.seed}`; if (!runs.has(k)) runs.set(k, []); runs.get(k).push(r); }
  let falseStops = 0, saved = 0, total = 0, stops = 0;
  for (const list of runs.values()) {
    list.sort((a, b) => a.t - b.t);
    total += list[0].total;
    const hit = list.find(cond);
    if (!hit) continue;
    stops++;
    if (hit.y === 1) falseStops++;
    saved += hit.total - hit.t;
  }
  return { runs: runs.size, stops, falseStops, falseRate: falseStops / (runs.size || 1), savedFrac: saved / (total || 1) };
}
const P = (r) => gbdtPredict(model, r.x);
let best = { thr: 0, sim: simulate(va, () => false) };
for (let thr = 0.01; thr <= 0.95; thr += 0.01) {
  const sim = simulate(va, (r) => P(r) < thr);
  if (sim.falseRate <= args.maxFalseStop && sim.savedFrac >= best.sim.savedFrac) best = { thr: +thr.toFixed(2), sim };
}
// Đối chứng quy tắc: dừng khi tỉ lệ sử dụng cần cho n+1 > u
const iU = FEATURE_NAMES.indexOf('utilNext');
const ruleRows = [0.75, 0.8, 0.85, 0.9].map((u) => {
  const s = simulate(va, (r) => r.x[iU] > u);
  return [`Quy tắc utilNext > ${u}`, s.stops, s.falseStops, (s.falseRate * 100).toFixed(1) + '%', (s.savedFrac * 100).toFixed(1) + '%'];
});
const m = best.sim;
const imp = FEATURE_NAMES.map((f, i) => [f, 0, i]);
(function walk(trees) { for (const t of trees) (function rec(n) { if (n.leaf !== undefined) return; imp[n.f][1]++; rec(n.l); rec(n.r); })(t); })(model.trees);
const md = [
  `# T3 — Mô hình dừng sớm P(đạt n+1)`, '',
  ...(degenerate ? [`> ⚠️ **Mô hình SUY BIẾN**: mọi nhãn đều = ${nPos ? 1 : 0}. ${nPos ? '' : 'Ở ngân sách này bước refine chưa từng thêm được bộ nào, nên "mô hình" chỉ tương đương quy tắc "dừng ngay sau knapsack". '}Cần chạy t3_collect với ngân sách dài hơn / nhiều file hơn. E6 sẽ bỏ qua T3 cho tới khi có nhãn cả hai lớp.`, ''] : []),
  `Dữ liệu: ${rows.length} điểm quyết định (train ${tr.length} · validation ${va.length}, chia theo file). Dương: ${rows.filter((r) => r.y).length}.`, '',
  `- AUC train ${auc(tr).toFixed(3)} · AUC validation **${Number.isNaN(auc(va)) ? 'không tính được (validation thiếu nhãn dương/âm — cần thêm dữ liệu)' : auc(va).toFixed(3)}**`,
  `- Ngưỡng chọn: dừng khi P < **${best.thr}** (ràng buộc dừng nhầm ≤ ${(args.maxFalseStop * 100).toFixed(1)}%)`, '',
  mdTable(['Chính sách (validation)', 'Số lượt dừng sớm', 'Dừng nhầm', 'Tỉ lệ dừng nhầm', 'Thời gian tiết kiệm'], [
    [`GBDT, P < ${best.thr}`, m.stops, m.falseStops, (m.falseRate * 100).toFixed(1) + '%', (m.savedFrac * 100).toFixed(1) + '%'],
    ...ruleRows,
  ]), '',
  '## Số lần đặc trưng được dùng để chia nhánh', '',
  mdTable(['Đặc trưng', 'Số lần'], imp.sort((a, b) => b[1] - a[1]).map(([f, c]) => [f, c])), '',
  'Tiêu chí giữ T3 (E6): tổng WA không tệ hơn, thời gian trung vị giảm ≥ 20%, dừng nhầm ≤ 1%.',
].join('\n');
writeResults('phase3', 't3_model', { json: { model, threshold: best.thr, features: FEATURE_NAMES, validation: m, degenerate, positives: nPos, rows: rows.length }, md });
console.log(md);
