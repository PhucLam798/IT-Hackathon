// Checker vector ĐỘC LẬP với bộ tìm kiếm: chỉ dùng đỉnh gốc của đề + rotation/x/y (và vertices nếu có).
// Luật: đủ bộ (đúng loại, đúng số lượng), nằm trong vải, khe giữa hai mảnh bất kỳ >= gap (sai số eps).
// Một vi phạm khe → loại các bộ chứa hai mảnh đó.
import { toFlat, aabbOf, polyArea, polyDistance } from './geometry.js';
import { pieceVertices } from './problem.js';

export function checkSolution(problemJson, sol, { gap = 1, eps = 1e-6, strictGap = 1.0001, vertexTol = 1e-6 } = {}) {
  const L = problemJson.L ?? 6000, W = problemJson.W ?? 1500;
  const errors = [];
  const pieces = new Map();
  let setArea = 0;
  for (const p of problemJson.pieces) {
    const v = pieceVertices(p);
    const f = toFlat(v);
    pieces.set(p.id, { v, qty: p.quantity ?? 1, area: polyArea(f) });
    setArea += polyArea(f) * (p.quantity ?? 1);
  }
  const placements = sol.placements ?? [];
  const polys = [];
  const counts = new Map();
  let maxVertexDev = 0;
  for (const [i, pl] of placements.entries()) {
    const pc = pieces.get(pl.id);
    if (!pc) { errors.push({ kind: 'unknown_id', index: i, id: pl.id }); continue; }
    const key = `${pl.set_id}|${pl.id}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    const rad = ((pl.rotation ?? 0) * Math.PI) / 180;
    const c = Math.cos(rad), s = Math.sin(rad);
    const calc = pc.v.map(([x, y]) => [pl.x + x * c - y * s, pl.y + x * s + y * c]);
    let used = calc;
    if (Array.isArray(pl.vertices)) {
      if (pl.vertices.length !== calc.length) errors.push({ kind: 'vertex_count', index: i, id: pl.id });
      else {
        for (let k = 0; k < calc.length; k++) {
          maxVertexDev = Math.max(maxVertexDev, Math.hypot(calc[k][0] - pl.vertices[k][0], calc[k][1] - pl.vertices[k][1]));
        }
        used = pl.vertices; // kiểm tra trên toạ độ thật sự được in ra
      }
    }
    const f = toFlat(used);
    const bb = aabbOf(f);
    if (bb[0] < -eps || bb[1] < -eps || bb[2] > L + eps || bb[3] > W + eps) {
      errors.push({ kind: 'outside', index: i, id: pl.id, set_id: pl.set_id, aabb: Array.from(bb) });
    }
    polys.push({ i, set: pl.set_id, id: pl.id, f, bb });
  }
  if (maxVertexDev > vertexTol) errors.push({ kind: 'vertices_mismatch', maxDeviation: maxVertexDev });
  // Đủ bộ
  const setIds = [...new Set(placements.map((p) => p.set_id))].sort((a, b) => a - b);
  const badSets = new Set();
  for (const sid of setIds) {
    for (const [id, pc] of pieces) {
      const got = counts.get(`${sid}|${id}`) ?? 0;
      if (got !== pc.qty) { errors.push({ kind: 'incomplete_set', set_id: sid, id, expected: pc.qty, got }); badSets.add(sid); }
    }
  }
  for (const e of errors) if (e.kind === 'outside') badSets.add(e.set_id);
  // Khe: lưới thô + khoảng cách đa giác chính xác
  const cs = 100;
  const grid = new Map();
  polys.forEach((p, k) => {
    // phồng 5 mm để hai mảnh gần nhau luôn chung ít nhất một ô
    for (let cx = Math.floor((p.bb[0] - 5) / cs); cx <= Math.floor((p.bb[2] + 5) / cs); cx++) {
      for (let cy = Math.floor((p.bb[1] - 5) / cs); cy <= Math.floor((p.bb[3] + 5) / cs); cy++) {
        const key = cx * 1000 + cy;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(k);
      }
    }
  });
  let minGap = Infinity;
  let pairsChecked = 0;
  const violations = [];
  const nearMiss = [];
  const seen = new Set();
  for (const cell of grid.values()) {
    for (let a = 0; a < cell.length; a++) {
      for (let b = a + 1; b < cell.length; b++) {
        const i = Math.min(cell[a], cell[b]), j = Math.max(cell[a], cell[b]);
        const key = i * 100000 + j;
        if (seen.has(key)) continue;
        seen.add(key);
        const A = polys[i], B = polys[j];
        if (A.bb[0] - B.bb[2] > 5 || B.bb[0] - A.bb[2] > 5 || A.bb[1] - B.bb[3] > 5 || B.bb[1] - A.bb[3] > 5) continue;
        pairsChecked++;
        const d = polyDistance(A.f, A.bb, B.f, B.bb, 5);
        if (d < minGap) minGap = d;
        if (d < gap - eps) {
          violations.push({ a: A.i, b: B.i, ids: [A.id, B.id], sets: [A.set, B.set], distance: d });
          badSets.add(A.set); badSets.add(B.set);
        } else if (d < strictGap) nearMiss.push({ a: A.i, b: B.i, distance: d });
      }
    }
  }
  const nDeclared = setIds.length;
  const nValid = setIds.filter((s) => !badSets.has(s)).length;
  const valid = errors.length === 0 && violations.length === 0;
  return {
    valid, strictValid: valid && nearMiss.length === 0, nDeclared, nValid, setArea,
    WA: L * W - nValid * setArea, utilization: (nValid * setArea) / (L * W),
    minGap: Number.isFinite(minGap) ? minGap : null, pairsChecked, maxVertexDev,
    errors, violations: violations.slice(0, 200), violationCount: violations.length, nearMiss: nearMiss.slice(0, 50),
    badSets: [...badSets],
  };
}
