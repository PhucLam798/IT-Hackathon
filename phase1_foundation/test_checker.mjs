#!/usr/bin/env node
// PHASE 1 — Kiểm thử checker vector & I/O (mốc 1). Chạy: node phase1_foundation/test_checker.mjs
// Mục tiêu: checker bắt đúng mọi loại lỗi, và engine tìm kiếm (polysTooClose) khớp với checker (polyDistance).
import path from 'node:path';
import { checkSolution } from '../core/checker.js';
import { prepareProblem } from '../core/problem.js';
import { solveBaseline } from '../core/baseline.js';
import { buildSolution, stringifySolution } from '../core/io.js';
import { polysTooClose, polyDistance, aabbOf, toFlat, makeRng, transformFlat } from '../core/geometry.js';
import { TRAIN_DIR, readJson, writeResults } from '../common/util.mjs';

const results = [];
function test(name, fn) {
  try {
    const detail = fn();
    results.push({ name, ok: true, detail: detail ?? '' });
    console.log(`  ✓ ${name}${detail ? ' — ' + detail : ''}`);
  } catch (e) {
    results.push({ name, ok: false, detail: e.message });
    console.log(`  ✗ ${name} — ${e.message}`);
  }
}
const assert = (c, m) => { if (!c) throw new Error(m); };

// Đề nhỏ tự dựng: 2 hình vuông 10×10 + 1 mảnh lõm hình chữ U.
const square = { id: 'sq', quantity: 2, vertices: [[0, 0], [10, 0], [10, 10], [0, 10]] };
const ushape = { id: 'u', quantity: 1, vertices: [[0, 0], [60, 0], [60, 60], [45, 60], [45, 15], [15, 15], [15, 60], [0, 60]] };
const tiny = { L: 200, W: 100, pieces: [square, ushape] };
const pl = (set_id, id, rotation, x, y) => ({ set_id, id, rotation, x, y });

console.log('Checker — đề tự dựng');
test('nghiệm hợp lệ, khe đúng 1,0001 mm', () => {
  const r = checkSolution(tiny, { placements: [pl(1, 'sq', 0, 0, 0), pl(1, 'sq', 0, 11.0001, 0), pl(1, 'u', 0, 22.0002, 0)] });
  assert(r.valid && r.nValid === 1, JSON.stringify(r.errors.concat(r.violations)));
  return `minGap = ${r.minGap.toFixed(6)}`;
});
test('khe 0,9999 mm bị bắt', () => {
  const r = checkSolution(tiny, { placements: [pl(1, 'sq', 0, 0, 0), pl(1, 'sq', 0, 10.9999, 0), pl(1, 'u', 0, 30, 0)] });
  assert(!r.valid && r.violationCount === 1 && r.nValid === 0, 'không phát hiện vi phạm');
});
test('khe đúng 1 mm − 1e-7 được chấp nhận theo ε = 1e-6', () => {
  const r = checkSolution(tiny, { placements: [pl(1, 'sq', 0, 0, 0), pl(1, 'sq', 0, 11 - 1e-7, 0), pl(1, 'u', 0, 30, 0)] });
  assert(r.valid && !r.strictValid, 'sai luật ε');
  return 'hợp lệ nhưng nằm trong vùng an toàn cảnh báo (< 1,0001)';
});
test('mảnh nằm trọn trong chỗ lõm chữ U, cách 1,5 mm', () => {
  // khoang chữ U: x 15..45, y 15..60 → hình vuông 10×10 đặt tại (16.5, 16.5)
  const r = checkSolution(tiny, { placements: [pl(1, 'u', 0, 0, 0), pl(1, 'sq', 0, 16.5, 16.5), pl(1, 'sq', 0, 100, 0)] });
  assert(r.valid, JSON.stringify(r.violations));
  return `minGap = ${r.minGap.toFixed(4)}`;
});
test('mảnh lồng hoàn toàn trong mảnh khác (không cạnh nào gần) bị bắt', () => {
  const big = { L: 200, W: 100, pieces: [{ id: 'b', quantity: 1, vertices: [[0, 0], [80, 0], [80, 80], [0, 80]] }, square] };
  const r = checkSolution(big, { placements: [pl(1, 'b', 0, 0, 0), pl(1, 'sq', 0, 30, 30), pl(1, 'sq', 0, 100, 0)] });
  assert(!r.valid && r.violationCount >= 1, 'không phát hiện lồng nhau');
});
test('thiếu mảnh → bộ không đủ', () => {
  const r = checkSolution(tiny, { placements: [pl(1, 'sq', 0, 0, 0), pl(1, 'u', 0, 30, 0)] });
  assert(!r.valid && r.errors.some((e) => e.kind === 'incomplete_set'), 'không phát hiện thiếu');
});
test('ra ngoài khổ vải', () => {
  const r = checkSolution(tiny, { placements: [pl(1, 'sq', 0, 195, 0), pl(1, 'sq', 0, 0, 0), pl(1, 'u', 0, 30, 0)] });
  assert(!r.valid && r.errors.some((e) => e.kind === 'outside'), 'không phát hiện');
});
test('xoay 90° quanh gốc: Q = T + R(θ)·P', () => {
  // vuông xoay 90° → chiếm x ∈ [-10, 0]; T = (10, 0) đưa về [0, 10]
  const r = checkSolution(tiny, { placements: [pl(1, 'sq', 90, 10, 0), pl(1, 'sq', 0, 11.5, 0), pl(1, 'u', 0, 30, 0)] });
  assert(r.valid, JSON.stringify(r.errors));
});
test('vertices in ra lệch với rotation/x/y bị bắt', () => {
  const p = pl(1, 'sq', 0, 0, 0);
  p.vertices = [[0, 0], [10, 0], [10, 10], [0, 10.01]];
  const r = checkSolution(tiny, { placements: [p, pl(1, 'sq', 0, 11.5, 0), pl(1, 'u', 0, 30, 0)] });
  assert(r.errors.some((e) => e.kind === 'vertices_mismatch'), 'không phát hiện');
});
test('id lạ', () => {
  const r = checkSolution(tiny, { placements: [pl(1, 'zz', 0, 0, 0)] });
  assert(r.errors.some((e) => e.kind === 'unknown_id'), 'không phát hiện');
});

console.log('I/O — train/set_000000.json');
const json = readJson(path.join(TRAIN_DIR, 'set_000000.json'));
const prob = prepareProblem(json);
const base = solveBaseline(prob);
const sol = buildSolution(prob, base.items, base.n);
const text = stringifySolution(sol);
test('xuất 9 chữ số thập phân và đọc lại vẫn hợp lệ', () => {
  const back = JSON.parse(text);
  const r = checkSolution(json, back);
  assert(/\.\d{9}[,\]]/.test(text), 'không đủ 9 chữ số');
  assert(r.valid && r.nValid === base.n, JSON.stringify(r.errors.slice(0, 3)));
  return `n = ${r.nValid}, lệch đỉnh tối đa ${r.maxVertexDev.toExponential(2)} mm`;
});
test('đổi set_id (không ràng buộc vị trí) vẫn hợp lệ', () => {
  const back = JSON.parse(text);
  const byId = new Map();
  for (const p of back.placements) { if (!byId.has(p.id)) byId.set(p.id, []); byId.get(p.id).push(p); }
  for (const list of byId.values()) {
    const sids = list.map((p) => p.set_id).reverse();
    list.forEach((p, i) => { p.set_id = sids[i]; });
  }
  assert(checkSolution(json, back).valid, 'sai');
});
test('làm hỏng 1 mảnh → chỉ các bộ liên quan bị loại', () => {
  const back = JSON.parse(text);
  const a = back.placements[0], b = back.placements[1];
  const dx = b.vertices[0][0] - a.vertices[0][0], dy = b.vertices[0][1] - a.vertices[0][1];
  a.x += dx; a.y += dy;
  a.vertices = a.vertices.map(([x, y]) => [x + dx, y + dy]);
  const r = checkSolution(json, back);
  assert(!r.valid && r.nValid >= base.n - 2 && r.nValid < base.n, `nValid = ${r.nValid}`);
  return `nValid ${base.n} → ${r.nValid}`;
});

console.log('Đối chiếu engine tìm kiếm ↔ checker (fuzz trên mảnh thật)');
test('polysTooClose ≡ (polyDistance < g) trên 20.000 cặp ngẫu nhiên', () => {
  const rng = makeRng(7);
  const shapes = prob.shapes;
  let mism = 0, close = 0;
  for (let k = 0; k < 20000; k++) {
    const A = shapes[Math.floor(rng() * shapes.length)], B = shapes[Math.floor(rng() * shapes.length)];
    const ta = rng() * 6.283;
    const fa = transformFlat(A.base, Math.cos(ta), Math.sin(ta), 0, 0, new Float64Array(A.base.length));
    const th = rng() * 6.283;
    const fb = transformFlat(B.base, Math.cos(th), Math.sin(th), (rng() - 0.5) * (A.radius + B.radius) * 1.6, (rng() - 0.5) * (A.radius + B.radius) * 1.6, new Float64Array(B.base.length));
    const ba = aabbOf(fa), bb = aabbOf(fb);
    const tc = polysTooClose(fa, ba, fb, bb, 1);
    const d = polyDistance(fa, ba, fb, bb, 5);
    if (Math.abs(d - 1) < 1e-9) continue;
    if (tc !== d < 1) mism++;
    if (tc) close++;
  }
  assert(mism === 0, `${mism} cặp lệch`);
  return `0 lệch, ${close} cặp quá gần`;
});
test('đa giác dạng mảng ↔ phẳng', () => {
  const f = toFlat([[1, 2], [3, 4]]);
  assert(f[0] === 1 && f[3] === 4, 'sai');
});

const ok = results.filter((r) => r.ok).length;
console.log(`\n${ok}/${results.length} kiểm thử đạt`);
writeResults('phase1', 'checker_tests', {
  json: results,
  md: `# Phase 1 — Kiểm thử checker & I/O\n\n${ok}/${results.length} đạt\n\n` + results.map((r) => `- ${r.ok ? '✅' : '❌'} ${r.name}${r.detail ? ` — ${r.detail}` : ''}`).join('\n') + '\n',
});
process.exit(ok === results.length ? 0 : 1);
