#!/usr/bin/env node
// PHASE 2 — E5: Rút gọn đa giác. Đánh đổi số đỉnh ↔ diện tích phình ↔ tốc độ va chạm ↔ tổng n.
// So sánh: đa giác gốc · rút gọn BAO TRÙM (core/simplify.js) ở nhiều mức · ước lượng "Douglas–Peucker + phồng".
// node phase2_pipeline/e5_simplify.mjs [--geo-files 200] [--files 6] [--time 20] [--targets 32,24,18,14]
import { prepareProblem } from '../core/problem.js';
import { coverSimplify } from '../core/simplify.js';
import { polyArea, polyPerimeter, polysTooClose, aabbOf, transformFlat, makeRng, isSimplePolygon, pointInPoly } from '../core/geometry.js';
import { parseArgs, selectFiles, readJson, mdTable, writeResults, summarize } from '../common/util.mjs';
import { runGrid } from '../common/experiment.mjs';

const args = parseArgs(process.argv.slice(2), { geoFiles: 200, files: 6, time: 20, targets: '32,24,18,14', solverTargets: '24,18' });
const targets = String(args.targets).split(',').map(Number);

// Douglas–Peucker (không bảo đảm bao trùm) để so sánh: phải phồng thêm tol để an toàn → ước lượng diện tích ≈ A_dp + chu vi·tol.
function dp(points, tol) {
  if (points.length <= 2) return points;
  const [a, b] = [points[0], points[points.length - 1]];
  let idx = -1, dmax = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / (Math.hypot(dx, dy) || 1);
    if (d > dmax) { dmax = d; idx = i; }
  }
  if (dmax <= tol) return [a, b];
  return dp(points.slice(0, idx + 1), tol).slice(0, -1).concat(dp(points.slice(idx), tol));
}
function dpTarget(flat, target) {
  const pts = [];
  for (let i = 0; i < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
  let far = 1, fd = -1;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > fd) { fd = d; far = i; } }
  let lo = 0, hi = 50, best = null;
  for (let it = 0; it < 30; it++) {
    const tol = (lo + hi) / 2;
    // đa giác kín: tách tại đỉnh xa đỉnh 0 nhất thành hai xích rồi DP từng xích
    const s = dp(pts.slice(0, far + 1), tol).slice(0, -1).concat(dp(pts.slice(far).concat([pts[0]]), tol).slice(0, -1));
    if (s.length > target) lo = tol; else { hi = tol; best = { s, tol }; }
  }
  const f = new Float64Array(best.s.flat());
  return { areaEst: polyArea(f) + polyPerimeter(f) * best.tol, tol: best.tol };
}

// ---- Phần A: hình học trên nhiều file ----
const geoFiles = selectFiles({ files: args.geoFiles });
const acc = Object.fromEntries(targets.map((t) => [t, { cover: [], dp: [], verts: [], simple: 0, covers: 0, total: 0 }]));
for (const f of geoFiles) {
  const prob = prepareProblem(readJson(f));
  for (const t of targets) {
    let addCover = 0, addDp = 0, verts = 0;
    for (const s of prob.shapes) {
      const c = coverSimplify(s.base, t, 1);
      addCover += (polyArea(c) - s.area) * s.quantity;
      addDp += (dpTarget(s.base, t).areaEst - s.area) * s.quantity;
      verts += c.length / 2;
      acc[t].total++;
      if (isSimplePolygon(c)) acc[t].simple++;
      // bao trùm: mọi đỉnh gốc nằm trong hoặc trên biên đa giác rút gọn
      let ok = true;
      for (let i = 0; i < s.base.length; i += 2) {
        if (!pointInPoly(s.base[i], s.base[i + 1], c)) {
          // cho phép nằm trên biên (sai số)
          let onEdge = false;
          for (let j = 0; j < c.length && !onEdge; j += 2) {
            const k = (j + 2) % c.length;
            const cr = (c[k] - c[j]) * (s.base[i + 1] - c[j + 1]) - (c[k + 1] - c[j + 1]) * (s.base[i] - c[j]);
            if (Math.abs(cr) < 1e-6 * Math.hypot(c[k] - c[j], c[k + 1] - c[j + 1])) onEdge = true;
          }
          if (!onEdge) { ok = false; break; }
        }
      }
      if (ok) acc[t].covers++;
    }
    acc[t].cover.push((addCover / prob.setArea) * 100);
    acc[t].dp.push((addDp / prob.setArea) * 100);
    acc[t].verts.push(verts / prob.shapes.length);
  }
}
// Tốc độ kiểm tra va chạm: polysTooClose trên cặp ngẫu nhiên gần nhau
function speed(probOpts) {
  const prob = prepareProblem(readJson(geoFiles[0]), probOpts);
  const rng = makeRng(3);
  const N = 40000;
  const pairs = [];
  for (let i = 0; i < 400; i++) {
    const A = prob.shapes[Math.floor(rng() * prob.shapes.length)], B = prob.shapes[Math.floor(rng() * prob.shapes.length)];
    const ta = rng() * 6.28, tb = rng() * 6.28;
    const fa = transformFlat(A.coll, Math.cos(ta), Math.sin(ta), 0, 0, new Float64Array(A.coll.length));
    const fb = transformFlat(B.coll, Math.cos(tb), Math.sin(tb), (rng() - 0.5) * (A.radius + B.radius), (rng() - 0.5) * (A.radius + B.radius), new Float64Array(B.coll.length));
    pairs.push([fa, aabbOf(fa), fb, aabbOf(fb)]);
  }
  const t0 = performance.now();
  let c = 0;
  for (let i = 0; i < N; i++) { const p = pairs[i % pairs.length]; if (polysTooClose(p[0], p[1], p[2], p[3], 1)) c++; }
  return ((performance.now() - t0) * 1000) / N;
}
const speedRows = [['Gốc', speed({})], ...targets.map((t) => [`Bao trùm ≤${t} đỉnh`, speed({ simplify: t })])];

// ---- Phần B: ảnh hưởng tới n ----
const solverTargets = String(args.solverTargets).split(',').map(Number);
const files = selectFiles({ files: args.files, split: 'val' });
const configs = [{ name: 'goc', params: { algo: 'bkr' } }, ...solverTargets.map((t) => ({ name: `bao_${t}`, params: { algo: 'bkr', simplify: t } }))];
const res = args.files > 0 ? await runGrid(files, configs, { time: args.time, threads: args.threads, label: 'E5' }) : [];

const md = [
  `# E5 — Rút gọn đa giác`, '',
  `## A. Diện tích phình (% diện tích bộ) — ${geoFiles.length} file`, '',
  mdTable(['Số đỉnh mục tiêu', 'Đỉnh TB thực tế', 'Bao trùm: trung vị', 'Bao trùm: P90', 'DP + phồng (ước lượng): trung vị', 'DP + phồng: P90', 'Đa giác đơn', 'Bao trùm đỉnh gốc'],
    targets.map((t) => {
      const a = acc[t], sc = summarize(a.cover), sd = summarize(a.dp);
      return [t, summarize(a.verts).mean, sc.median, sc.p90, sd.median, sd.p90, `${a.simple}/${a.total}`, `${a.covers}/${a.total}`];
    })), '',
  '## B. Tốc độ kiểm tra khe (µs / cặp, polysTooClose)', '',
  mdTable(['Đa giác', 'µs/cặp'], speedRows), '',
  `## C. Ảnh hưởng tới tổng n (${files.length} file validation, ${args.time} s)`, '',
  res.length ? mdTable(['Cấu hình', 'Σ n', 'Sử dụng TB (%)', 'Hợp lệ (checker trên đa giác GỐC)'], configs.map((c) => {
    const R = res.filter((r) => r.config === c.name && !r.error);
    return [c.name, R.reduce((s, r) => s + r.nValid, 0), (R.reduce((s, r) => s + r.util, 0) / (R.length || 1)) * 100, `${R.filter((r) => r.valid).length}/${R.length}`];
  })) : '(bỏ qua: --files 0)', '',
  'Kết luận cần đọc theo tổng n, không chỉ tốc độ va chạm (đúng nguyên tắc E5).',
].join('\n');
writeResults('phase2', 'e5_simplify', { json: { acc: Object.fromEntries(targets.map((t) => [t, { cover: summarize(acc[t].cover), dp: summarize(acc[t].dp) }])), speedRows, runs: res.map(({ stats, timeline, ...r }) => r) }, md });
console.log(md);
