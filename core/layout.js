// Bố cục + engine va chạm: lưới không gian, kiểm tra khe chính xác (vector), đo chồng lấn bằng poles.
// Một mảnh đặt = (type, θ, x, y): đỉnh thế giới = R(θ)·base + (x, y), base = đỉnh gốc trừ trọng tâm.
import { transformFlat, polysTooClose } from './geometry.js';

export class Layout {
  constructor(prob, { length, width, gap, cap } = {}) {
    this.prob = prob;
    this.W = width ?? prob.W;
    this.length = length ?? prob.L;
    this.cap = Math.max(cap ?? this.length, this.length);
    this.gap = gap ?? prob.searchGap;
    this.cs = prob.cellSize;
    this.ncx = Math.ceil(this.cap / this.cs) + 2;
    this.ncy = Math.ceil(this.W / this.cs) + 2;
    this.cells = new Array(this.ncx * this.ncy);
    for (let i = 0; i < this.cells.length; i++) this.cells[i] = [];
    this.items = [];
    this.stamp = new Int32Array(64);
    this.stampId = 0;
    this.nbBuf = new Int32Array(256);
    // Ứng viên (scratch) theo từng loại mảnh để khỏi cấp phát lại.
    this.cand = prob.shapes.map((s) => ({
      flat: new Float64Array(s.coll.length), aabb: new Float64Array(4), poles: new Float64Array(s.poles.length),
      x: 0, y: 0, R: s.radius, r0: s.poles.length ? s.poles[2] : 1,
    }));
    this.evals = 0;
    // phạt nền cho cặp va chạm (kể cả chỉ chạm mép): baseK × min(bán kính pole lớn nhất)
    this.baseK = prob.baseK ?? 1;
  }

  // ---- lưới không gian ----
  cellRange(aabb, pad) {
    const cs = this.cs;
    const x0 = Math.max(0, Math.floor((aabb[0] - pad) / cs) + 1), x1 = Math.min(this.ncx - 1, Math.floor((aabb[2] + pad) / cs) + 1);
    const y0 = Math.max(0, Math.floor((aabb[1] - pad) / cs) + 1), y1 = Math.min(this.ncy - 1, Math.floor((aabb[3] + pad) / cs) + 1);
    return [x0, y0, x1, y1];
  }

  register(idx) {
    const it = this.items[idx];
    const [x0, y0, x1, y1] = this.cellRange(it.aabb, 0);
    it.cx0 = x0; it.cy0 = y0; it.cx1 = x1; it.cy1 = y1;
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) this.cells[cx * this.ncy + cy].push(idx);
  }

  unregister(idx) {
    const it = this.items[idx];
    for (let cx = it.cx0; cx <= it.cx1; cx++) {
      for (let cy = it.cy0; cy <= it.cy1; cy++) {
        const cell = this.cells[cx * this.ncy + cy];
        const k = cell.indexOf(idx);
        if (k >= 0) { cell[k] = cell[cell.length - 1]; cell.pop(); }
      }
    }
  }

  // Các mảnh có AABB cách aabb < gap. Trả về số phần tử trong this.nbBuf.
  neighbors(aabb, exclude = -1) {
    if (this.stamp.length < this.items.length) {
      const s = new Int32Array(this.items.length * 2);
      this.stamp = s;
      this.stampId = 0;
    }
    const sid = ++this.stampId;
    const g = this.gap;
    const [x0, y0, x1, y1] = this.cellRange(aabb, g);
    let n = 0;
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const cell = this.cells[cx * this.ncy + cy];
        for (let k = 0; k < cell.length; k++) {
          const j = cell[k];
          if (j === exclude || this.stamp[j] === sid) continue;
          this.stamp[j] = sid;
          const b = this.items[j].aabb;
          if (aabb[0] - b[2] >= g || b[0] - aabb[2] >= g || aabb[1] - b[3] >= g || b[1] - aabb[3] >= g) continue;
          if (n >= this.nbBuf.length) { const nb = new Int32Array(this.nbBuf.length * 2); nb.set(this.nbBuf); this.nbBuf = nb; }
          this.nbBuf[n++] = j;
        }
      }
    }
    return n;
  }

  // ---- biến đổi hình ----
  static fill(shape, theta, x, y, flat, aabb, poles) {
    const c = Math.cos(theta), s = Math.sin(theta);
    transformFlat(shape.coll, c, s, x, y, flat);
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    for (let i = 0; i < flat.length; i += 2) {
      const px = flat[i], py = flat[i + 1];
      if (px < minx) minx = px; if (px > maxx) maxx = px; if (py < miny) miny = py; if (py > maxy) maxy = py;
    }
    aabb[0] = minx; aabb[1] = miny; aabb[2] = maxx; aabb[3] = maxy;
    const P = shape.poles;
    for (let i = 0; i < P.length; i += 3) {
      poles[i] = P[i] * c - P[i + 1] * s + x;
      poles[i + 1] = P[i] * s + P[i + 1] * c + y;
      poles[i + 2] = P[i + 2];
    }
  }

  // Khoảng AABB của mảnh quay θ quanh tâm (để lấy mẫu vị trí nằm trong vùng vải).
  rotatedExtent(type, theta) {
    const sh = this.prob.shapes[type];
    const c = Math.cos(theta), s = Math.sin(theta);
    const b = sh.coll;
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    for (let i = 0; i < b.length; i += 2) {
      const px = b[i] * c - b[i + 1] * s, py = b[i] * s + b[i + 1] * c;
      if (px < minx) minx = px; if (px > maxx) maxx = px; if (py < miny) miny = py; if (py > maxy) maxy = py;
    }
    return [minx, miny, maxx, maxy];
  }

  // ---- thao tác mảnh ----
  addItem(type, theta, x, y, set = 0) {
    const sh = this.prob.shapes[type];
    const it = {
      type, set, theta, x, y, R: sh.radius, r0: sh.poles.length ? sh.poles[2] : 1,
      flat: new Float64Array(sh.coll.length), aabb: new Float64Array(4), poles: new Float64Array(sh.poles.length),
      cx0: 0, cy0: 0, cx1: -1, cy1: -1,
    };
    Layout.fill(sh, theta, x, y, it.flat, it.aabb, it.poles);
    this.items.push(it);
    this.register(this.items.length - 1);
    return this.items.length - 1;
  }

  moveItem(idx, theta, x, y) {
    const it = this.items[idx];
    this.unregister(idx);
    it.theta = theta; it.x = x; it.y = y;
    Layout.fill(this.prob.shapes[it.type], theta, x, y, it.flat, it.aabb, it.poles);
    this.register(idx);
  }

  // Xoá các mảnh có chỉ số >= count (dùng khi huỷ một bộ thêm thất bại).
  truncate(count) {
    while (this.items.length > count) {
      this.unregister(this.items.length - 1);
      this.items.pop();
    }
  }

  snapshot() {
    return this.items.map((it) => [it.type, it.theta, it.x, it.y, it.set]);
  }

  restore(snap) {
    for (const cell of this.cells) cell.length = 0;
    this.items = [];
    for (const [t, th, x, y, set] of snap) this.addItem(t, th, x, y, set);
  }

  usedLength() {
    let m = 0;
    for (const it of this.items) if (it.aabb[2] > m) m = it.aabb[2];
    return m;
  }

  // ---- ứng viên ----
  setCandidate(type, theta, x, y) {
    const c = this.cand[type];
    Layout.fill(this.prob.shapes[type], theta, x, y, c.flat, c.aabb, c.poles);
    c.x = x; c.y = y;
    return c;
  }

  insideContainer(c) {
    const a = c.aabb;
    return a[0] >= 0 && a[1] >= 0 && a[2] <= this.length && a[3] <= this.W;
  }

  // Phạt chồng lấn giữa ứng viên c và mảnh it (0 nếu cách >= gap).
  pairPenalty(c, it) {
    const g = this.gap;
    const dxc = c.x - it.x, dyc = c.y - it.y;
    const reach = c.R + it.R + g;
    if (dxc * dxc + dyc * dyc >= reach * reach) return 0;
    this.evals++;
    const pa = c.poles, pb = it.poles;
    let proxy = 0;
    for (let i = 0; i < pa.length; i += 3) {
      const ax = pa[i], ay = pa[i + 1], ar = pa[i + 2];
      const ex = ax - it.x, ey = ay - it.y, er = ar + it.R + g;
      if (ex * ex + ey * ey >= er * er) continue;
      for (let j = 0; j < pb.length; j += 3) {
        const br = pb[j + 2];
        const lim = ar + br + g;
        const dx = ax - pb[j], dy = ay - pb[j + 1];
        const d2 = dx * dx + dy * dy;
        if (d2 >= lim * lim) continue;
        proxy += (lim - Math.sqrt(d2)) * (ar < br ? ar : br);
      }
    }
    const base = this.baseK * (c.r0 < it.r0 ? c.r0 : it.r0);
    if (proxy > 0) return proxy + base;
    return polysTooClose(c.flat, c.aabb, it.flat, it.aabb, g) ? base : 0;
  }

  candCollides(c, exclude = -1, ignore = null) {
    const n = this.neighbors(c.aabb, exclude);
    for (let k = 0; k < n; k++) {
      const j = this.nbBuf[k];
      if (ignore && ignore[j]) continue;
      const it = this.items[j];
      this.evals++;
      if (polysTooClose(c.flat, c.aabb, it.flat, it.aabb, this.gap)) return true;
    }
    return false;
  }

  // Tổng phạt có trọng số GLS; dừng sớm khi vượt bound.
  candCost(c, exclude, weightFn, bound = Infinity) {
    const n = this.neighbors(c.aabb, exclude);
    let cost = 0;
    for (let k = 0; k < n; k++) {
      const j = this.nbBuf[k];
      const p = this.pairPenalty(c, this.items[j]);
      if (p > 0) {
        cost += p * weightFn(j);
        if (cost >= bound) return cost;
      }
    }
    return cost;
  }

  // Danh sách [j, penalty] các mảnh đang va chạm với mảnh idx.
  collisionsOf(idx) {
    const it = this.items[idx];
    const n = this.neighbors(it.aabb, idx);
    const out = [];
    const nb = this.nbBuf.slice(0, n);
    for (const j of nb) {
      const p = this.pairPenalty(it, this.items[j]);
      if (p > 0) out.push([j, p]);
    }
    return out;
  }

  // Kiểm tra toàn bộ (dùng sau tìm kiếm). Trả về số cặp vi phạm.
  countViolations() {
    let bad = 0;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      const n = this.neighbors(it.aabb, i);
      for (let k = 0; k < n; k++) {
        const j = this.nbBuf[k];
        if (j < i) continue;
        const o = this.items[j];
        if (polysTooClose(it.flat, it.aabb, o.flat, o.aabb, this.gap)) bad++;
      }
      const a = it.aabb;
      if (a[0] < 0 || a[1] < 0 || a[2] > this.length || a[3] > this.W) bad++;
    }
    return bad;
  }
}
