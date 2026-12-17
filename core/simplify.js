// Rút gọn đa giác BẢO TOÀN BAO TRÙM (đa giác mới luôn chứa đa giác gốc) — dùng cho E5.
// Hai phép toán, chọn tham lam phép tăng diện tích ít nhất:
//   (a) bỏ đỉnh lõm (reflex): thêm tam giác bên ngoài;
//   (b) gộp cạnh lồi (b,c) thành giao điểm p của hai cạnh kề kéo dài.
// Douglas–Peucker không đảm bảo bao trùm nên không dùng cho tìm kiếm.
import { signedArea, segsIntersect } from './geometry.js';

function crossAt(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function pointInTri(p, a, b, c) {
  const d1 = crossAt(a, b, p), d2 = crossAt(b, c, p), d3 = crossAt(c, a, p);
  const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}

// Cạnh mới (p,q) thay cho chuỗi đỉnh skip có cắt cạnh nào khác không.
function crossesOthers(pts, p, q, skip) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (skip.has(i) || skip.has(j)) continue;
    if (segsIntersect(p[0], p[1], q[0], q[1], pts[i][0], pts[i][1], pts[j][0], pts[j][1])) return true;
  }
  return false;
}

export function coverSimplify(flat, target, maxAddFrac = 0.05) {
  let pts = [];
  for (let i = 0; i < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
  const flip = signedArea(flat) < 0;
  if (flip) pts.reverse();
  const area0 = Math.abs(signedArea(flat));
  let added = 0;
  while (pts.length > Math.max(target, 4)) {
    const n = pts.length;
    let best = null;
    for (let i = 0; i < n; i++) {
      const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
      const cr = crossAt(a, b, c);
      if (cr <= 0) {
        // (a) đỉnh lõm hoặc thẳng hàng: bỏ b, thêm tam giác (a,b,c)
        const cost = -cr / 2;
        if (best && cost >= best.cost) continue;
        let blocked = false;
        for (let k = 0; k < n && !blocked; k++) {
          if (k === i || k === (i - 1 + n) % n || k === (i + 1) % n) continue;
          if (pointInTri(pts[k], a, b, c)) blocked = true;
        }
        if (blocked) continue;
        if (crossesOthers(pts, a, c, new Set([(i - 1 + n) % n, i, (i + 1) % n]))) continue;
        best = { cost, kind: 'drop', i };
      } else {
        // (b) b và c cùng lồi: gộp thành giao điểm p của đường (a→b) và (d→c)
        const d = pts[(i + 2) % n];
        if (crossAt(b, c, d) <= 0) continue;
        const r = [b[0] - a[0], b[1] - a[1]], s = [c[0] - d[0], c[1] - d[1]];
        const den = r[0] * s[1] - r[1] * s[0];
        if (Math.abs(den) < 1e-12) continue;
        const t = ((c[0] - b[0]) * s[1] - (c[1] - b[1]) * s[0]) / den;
        const u = ((c[0] - b[0]) * r[1] - (c[1] - b[1]) * r[0]) / den;
        if (t <= 0 || u <= 0) continue;
        const p = [b[0] + t * r[0], b[1] + t * r[1]];
        const cost = Math.abs(crossAt(b, p, c)) / 2;
        if (best && cost >= best.cost) continue;
        const ia = (i - 1 + n) % n, ic = (i + 1) % n, id = (i + 2) % n;
        const skip = new Set([ia, i, ic, id]);
        if (crossesOthers(pts, a, p, skip) || crossesOthers(pts, p, d, skip)) continue;
        let blocked = false;
        for (let k = 0; k < n && !blocked; k++) {
          if (skip.has(k)) continue;
          if (pointInTri(pts[k], b, p, c)) blocked = true;
        }
        if (blocked) continue;
        best = { cost, kind: 'merge', i, p };
      }
    }
    if (!best || added + best.cost > maxAddFrac * area0) break;
    added += best.cost;
    if (best.kind === 'drop') pts.splice(best.i, 1);
    else {
      const ic = (best.i + 1) % pts.length;
      pts[best.i] = best.p;
      pts.splice(ic, 1);
    }
  }
  if (flip) pts.reverse();
  const out = new Float64Array(pts.length * 2);
  pts.forEach((p, i) => { out[2 * i] = p[0]; out[2 * i + 1] = p[1]; });
  return out;
}
