// Hình học vector cơ bản cho bài toán xếp rập (dùng chung Node + trình duyệt).
// Quy ước: đa giác phẳng hoá thành Float64Array [x0,y0,x1,y1,...], không lặp đỉnh đầu.

export const DEFAULT_GAP = 1.0;
export const CHECK_EPS = 1e-6;

export function toFlat(vertices) {
  const f = new Float64Array(vertices.length * 2);
  for (let i = 0; i < vertices.length; i++) {
    f[2 * i] = vertices[i][0];
    f[2 * i + 1] = vertices[i][1];
  }
  return f;
}

export function fromFlat(f) {
  const out = [];
  for (let i = 0; i < f.length; i += 2) out.push([f[i], f[i + 1]]);
  return out;
}

export function signedArea(f) {
  let s = 0;
  const n = f.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    s += f[i] * f[j + 1] - f[j] * f[i + 1];
  }
  return s / 2;
}

export function polyArea(f) {
  return Math.abs(signedArea(f));
}

export function polyPerimeter(f) {
  let s = 0;
  const n = f.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    s += Math.hypot(f[j] - f[i], f[j + 1] - f[i + 1]);
  }
  return s;
}

export function polyCentroid(f) {
  let a = 0, cx = 0, cy = 0;
  const n = f.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    const c = f[i] * f[j + 1] - f[j] * f[i + 1];
    a += c;
    cx += (f[i] + f[j]) * c;
    cy += (f[i + 1] + f[j + 1]) * c;
  }
  if (Math.abs(a) < 1e-12) {
    let sx = 0, sy = 0;
    for (let i = 0; i < n; i += 2) { sx += f[i]; sy += f[i + 1]; }
    return [sx / (n / 2), sy / (n / 2)];
  }
  return [cx / (3 * a), cy / (3 * a)];
}

export function aabbOf(f) {
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  for (let i = 0; i < f.length; i += 2) {
    const x = f[i], y = f[i + 1];
    if (x < minx) minx = x;
    if (x > maxx) maxx = x;
    if (y < miny) miny = y;
    if (y > maxy) maxy = y;
  }
  return [minx, miny, maxx, maxy];
}

// out = R(theta)·base + (tx, ty). Trả về out (Float64Array cùng độ dài).
export function transformFlat(base, cos, sin, tx, ty, out) {
  for (let i = 0; i < base.length; i += 2) {
    const x = base[i], y = base[i + 1];
    out[i] = x * cos - y * sin + tx;
    out[i + 1] = x * sin + y * cos + ty;
  }
  return out;
}

export function convexHull(f) {
  const pts = [];
  for (let i = 0; i < f.length; i += 2) pts.push([f[i], f[i + 1]]);
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return toFlat(pts);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return toFlat(lower.concat(upper));
}

// Quét các góc cạnh bao lồi: hình chữ nhật bao nhỏ nhất + bề rộng hẹp nhất (calipers).
export function rotatingCalipers(f) {
  const h = convexHull(f);
  const n = h.length / 2;
  let bestArea = Infinity, bestAngle = 0, minWidth = Infinity, minWidthAngle = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ex = h[2 * j] - h[2 * i], ey = h[2 * j + 1] - h[2 * i + 1];
    const len = Math.hypot(ex, ey);
    if (len < 1e-12) continue;
    const ux = ex / len, uy = ey / len;
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (let k = 0; k < n; k++) {
      const x = h[2 * k], y = h[2 * k + 1];
      const u = x * ux + y * uy, v = -x * uy + y * ux;
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    const area = (maxU - minU) * (maxV - minV);
    // góc xoay để cạnh này nằm ngang
    const angle = -Math.atan2(uy, ux);
    if (area < bestArea) { bestArea = area; bestAngle = angle; }
    const width = maxV - minV;
    if (width < minWidth) { minWidth = width; minWidthAngle = angle; }
  }
  return { hull: h, hullArea: polyArea(h), minRectArea: bestArea, minRectAngle: bestAngle, minWidth, minWidthAngle };
}

export function pointInPoly(px, py, f) {
  let inside = false;
  const n = f.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const xi = f[i], yi = f[i + 1], xj = f[j], yj = f[j + 1];
    if ((yi > py) !== (yj > py) && px < xi + (xj - xi) * (py - yi) / (yj - yi)) inside = !inside;
  }
  return inside;
}

export function pointSegDist2(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  const qx = ax + t * dx - px, qy = ay + t * dy - py;
  return qx * qx + qy * qy;
}

function orient(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

export function segsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const d1 = orient(cx, cy, dx, dy, ax, ay);
  const d2 = orient(cx, cy, dx, dy, bx, by);
  const d3 = orient(ax, ay, bx, by, cx, cy);
  const d4 = orient(ax, ay, bx, by, dx, dy);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

export function segSegDist2(ax, ay, bx, by, cx, cy, dx, dy) {
  if (segsIntersect(ax, ay, bx, by, cx, cy, dx, dy)) return 0;
  return Math.min(
    pointSegDist2(ax, ay, cx, cy, dx, dy),
    pointSegDist2(bx, by, cx, cy, dx, dy),
    pointSegDist2(cx, cy, ax, ay, bx, by),
    pointSegDist2(dx, dy, ax, ay, bx, by)
  );
}

// Lọc cạnh của f nằm trong hộp [x0,y0,x1,y1] → mảng chỉ số đỉnh đầu cạnh (dùng buffer tái sử dụng).
const edgeBufA = new Int32Array(4096);
const edgeBufB = new Int32Array(4096);
function edgesInBox(f, x0, y0, x1, y1, buf) {
  let k = 0;
  const n = f.length;
  for (let i = 0; i < n; i += 2) {
    const j = i + 2 === n ? 0 : i + 2;
    const ax = f[i], ay = f[i + 1], bx = f[j], by = f[j + 1];
    if ((ax < x0 && bx < x0) || (ax > x1 && bx > x1) || (ay < y0 && by < y0) || (ay > y1 && by > y1)) continue;
    buf[k++] = i;
  }
  return k;
}

// true nếu khoảng cách giữa hai đa giác (kể cả lồng nhau / chồng nhau) < g.
// ba, bb: AABB [minx,miny,maxx,maxy] của fa, fb.
export function polysTooClose(fa, ba, fb, bb, g) {
  if (ba[0] - bb[2] >= g || bb[0] - ba[2] >= g || ba[1] - bb[3] >= g || bb[1] - ba[3] >= g) return false;
  const x0 = Math.max(ba[0], bb[0]) - g, y0 = Math.max(ba[1], bb[1]) - g;
  const x1 = Math.min(ba[2], bb[2]) + g, y1 = Math.min(ba[3], bb[3]) + g;
  const na = edgesInBox(fa, x0, y0, x1, y1, edgeBufA);
  const nb = edgesInBox(fb, x0, y0, x1, y1, edgeBufB);
  const g2 = g * g;
  const la = fa.length, lb = fb.length;
  for (let p = 0; p < na; p++) {
    const i = edgeBufA[p], i2 = i + 2 === la ? 0 : i + 2;
    const ax = fa[i], ay = fa[i + 1], bx = fa[i2], by = fa[i2 + 1];
    const sx0 = Math.min(ax, bx) - g, sx1 = Math.max(ax, bx) + g;
    const sy0 = Math.min(ay, by) - g, sy1 = Math.max(ay, by) + g;
    for (let q = 0; q < nb; q++) {
      const j = edgeBufB[q], j2 = j + 2 === lb ? 0 : j + 2;
      const cx = fb[j], cy = fb[j + 1], dx = fb[j2], dy = fb[j2 + 1];
      if ((cx < sx0 && dx < sx0) || (cx > sx1 && dx > sx1) || (cy < sy0 && dy < sy0) || (cy > sy1 && dy > sy1)) continue;
      if (segSegDist2(ax, ay, bx, by, cx, cy, dx, dy) < g2) return true;
    }
  }
  // Không cạnh nào gần nhau: chỉ còn trường hợp đa giác này nằm trọn trong đa giác kia.
  if (ba[0] >= bb[0] && ba[2] <= bb[2] && ba[1] >= bb[1] && ba[3] <= bb[3] && pointInPoly(fa[0], fa[1], fb)) return true;
  if (bb[0] >= ba[0] && bb[2] <= ba[2] && bb[1] >= ba[1] && bb[3] <= ba[3] && pointInPoly(fb[0], fb[1], fa)) return true;
  return false;
}

// Khoảng cách nhỏ nhất giữa 2 đa giác (0 nếu chồng/lồng). Chỉ tính chính xác khi < cutoff, ngược lại trả cutoff.
export function polyDistance(fa, ba, fb, bb, cutoff) {
  if (ba[0] - bb[2] >= cutoff || bb[0] - ba[2] >= cutoff || ba[1] - bb[3] >= cutoff || bb[1] - ba[3] >= cutoff) return cutoff;
  const la = fa.length, lb = fb.length;
  let best2 = cutoff * cutoff;
  for (let i = 0; i < la; i += 2) {
    const i2 = i + 2 === la ? 0 : i + 2;
    const ax = fa[i], ay = fa[i + 1], bx = fa[i2], by = fa[i2 + 1];
    for (let j = 0; j < lb; j += 2) {
      const j2 = j + 2 === lb ? 0 : j + 2;
      const d2 = segSegDist2(ax, ay, bx, by, fb[j], fb[j + 1], fb[j2], fb[j2 + 1]);
      if (d2 < best2) { best2 = d2; if (d2 === 0) return 0; }
    }
  }
  if (pointInPoly(fa[0], fa[1], fb) || pointInPoly(fb[0], fb[1], fa)) return 0;
  return Math.sqrt(best2);
}

// Khoảng cách từ điểm tới biên đa giác.
export function distToBoundary(px, py, f) {
  let best = Infinity;
  const n = f.length;
  for (let i = 0; i < n; i += 2) {
    const j = i + 2 === n ? 0 : i + 2;
    const d = pointSegDist2(px, py, f[i], f[i + 1], f[j], f[j + 1]);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

export function isSimplePolygon(f) {
  const n = f.length / 2;
  for (let i = 0; i < n; i++) {
    const i2 = (i + 1) % n;
    for (let j = i + 1; j < n; j++) {
      const j2 = (j + 1) % n;
      if (j === i2 || j2 === i) continue;
      if (segsIntersect(f[2 * i], f[2 * i + 1], f[2 * i2], f[2 * i2 + 1], f[2 * j], f[2 * j + 1], f[2 * j2], f[2 * j2 + 1])) return false;
    }
  }
  return true;
}

// Mulberry32: RNG có seed, tái lập được.
export function makeRng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
