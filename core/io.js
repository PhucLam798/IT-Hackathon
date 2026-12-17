// Xuất nghiệm JSON. Quy ước (giả định, sửa ở đây nếu BTC công bố định dạng khác):
//   mỗi placement: { set_id, id, rotation (độ, ngược chiều kim đồng hồ quanh gốc toạ độ của đỉnh gốc),
//                    x, y (tịnh tiến T), vertices (đỉnh cuối Q = T + R(θ)·P) }
// Số in với 9 chữ số thập phân.

export const DECIMALS = 9;

// Đổi (type, θ, cx, cy) nội bộ (quay quanh trọng tâm) sang T của công thức Q = T + R(θ)·P trên đỉnh gốc.
export function toPlacement(prob, type, theta, cx, cy, setId) {
  const sh = prob.shapes[type];
  const c = Math.cos(theta), s = Math.sin(theta);
  const [gx, gy] = sh.center;
  const tx = cx - (gx * c - gy * s), ty = cy - (gx * s + gy * c);
  let deg = (theta * 180) / Math.PI;
  deg = ((deg % 360) + 360) % 360;
  const rad = (deg * Math.PI) / 180;
  const c2 = Math.cos(rad), s2 = Math.sin(rad);
  const vertices = sh.vertices.map(([px, py]) => [tx + px * c2 - py * s2, ty + px * s2 + py * c2]);
  return { set_id: setId, id: sh.id, rotation: deg, x: tx, y: ty, vertices };
}

// Gán set_id: mỗi loại mảnh có n×qty bản; chia tuần tự để mỗi bộ đủ loại, đúng số lượng.
export function buildSolution(prob, items, n, meta = {}) {
  const byType = prob.shapes.map(() => []);
  for (const it of items) byType[it[0]].push(it);
  const placements = [];
  for (const sh of prob.shapes) {
    const list = byType[sh.index];
    // ưu tiên giữ set gốc khi có (để tô màu theo khối), sau đó chia đều
    list.sort((a, b) => (a[4] ?? 0) - (b[4] ?? 0));
    for (let i = 0; i < Math.min(list.length, n * sh.quantity); i++) {
      const [t, th, x, y] = list[i];
      placements.push(toPlacement(prob, t, th, x, y, Math.floor(i / sh.quantity) + 1));
    }
  }
  const setArea = prob.setArea;
  return {
    L: prob.L, W: prob.W, n, set_area: setArea, WA: prob.L * prob.W - n * setArea,
    utilization: (n * setArea) / (prob.L * prob.W), ...meta, placements,
  };
}

function num(v) {
  return Number.isFinite(v) ? v.toFixed(DECIMALS) : 'null';
}

// JSON với số in cố định 9 chữ số thập phân cho toạ độ.
export function stringifySolution(sol) {
  const head = Object.entries(sol).filter(([k]) => k !== 'placements')
    .map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',');
  const rows = sol.placements.map((p) =>
    `{"set_id":${p.set_id},"id":${JSON.stringify(p.id)},"rotation":${num(p.rotation)},"x":${num(p.x)},"y":${num(p.y)},` +
    `"vertices":[${p.vertices.map(([a, b]) => `[${num(a)},${num(b)}]`).join(',')}]}`);
  return `{${head},"placements":[\n${rows.join(',\n')}\n]}`;
}
