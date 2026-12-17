// Phương án 0 (đối chứng): xếp hình chữ nhật bao của mảnh theo Shelf, xoay theo hướng hộp bao nhỏ nhất (+90°).
// Hợp lệ theo cấu trúc: các hộp cách nhau >= khe ⇒ đa giác bên trong cũng cách nhau >= khe.

function extent(shape, theta) {
  const c = Math.cos(theta), s = Math.sin(theta), b = shape.coll;
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  for (let i = 0; i < b.length; i += 2) {
    const x = b[i] * c - b[i + 1] * s, y = b[i] * s + b[i + 1] * c;
    if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
  }
  return [minx, miny, maxx, maxy];
}

function shelfPack(prob, n, opts) {
  const g = prob.searchGap;
  const L = prob.L, W = prob.W;
  const items = [];
  for (const sh of prob.shapes) {
    const angles = prob.rotations ?? [sh.minRectAngle, sh.minRectAngle + Math.PI / 2];
    const ors = angles.map((a) => {
      const e = extent(sh, a);
      return { theta: a, w: e[2] - e[0], h: e[3] - e[1], e };
    }).filter((o) => o.w <= L && o.h <= W);
    if (!ors.length) return null;
    for (let s = 1; s <= n; s++) for (let q = 0; q < sh.quantity; q++) items.push({ type: sh.index, set: s, ors });
  }
  items.sort((a, b) => Math.max(...b.ors.map((o) => Math.min(o.w, o.h))) - Math.max(...a.ors.map((o) => Math.min(o.w, o.h))));
  const rows = [];
  let usedH = 0;
  const out = [];
  for (const it of items) {
    let best = null, waste = Infinity;
    for (const r of rows) {
      for (const o of it.ors) {
        if (r.x + o.w > L || o.h > r.h) continue;
        const wst = (r.h - o.h) * o.w;
        if (wst < waste) { waste = wst; best = { r, o }; }
      }
    }
    if (!best) {
      const cand = it.ors.filter((o) => usedH + o.h <= W).sort((a, b) => (opts.tall ? b.h - a.h : a.h - b.h));
      if (!cand.length) return null;
      const r = { x: 0, y: usedH, h: cand[0].h };
      rows.push(r);
      usedH += cand[0].h + g;
      best = { r, o: cand[0] };
    }
    const { r, o } = best;
    out.push([it.type, o.theta, r.x - o.e[0], r.y - o.e[1], it.set]);
    r.x += o.w + g;
  }
  return out;
}

export function solveBaseline(prob, opts = {}) {
  let lo = 0, hi = prob.nMaxArea, best = [];
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const r = shelfPack(prob, mid, { tall: true }) ?? shelfPack(prob, mid, { tall: false });
    if (r) { lo = mid; best = r; } else hi = mid - 1;
  }
  void opts;
  return { n: lo, items: best };
}
