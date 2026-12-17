// Thuật toán tìm kiếm trên Layout:
//  - lbfPlace: đặt tham lam một mảnh (lấy mẫu + coordinate descent), kiểu Left-Bottom-Fill liên tục.
//  - separate: Guided Local Search giảm chồng lấn về 0 (dòng Egeblad/Umetani/sparrow).
//  - StripPacker: xếp dải bề rộng W tối thiểu chiều dài (co dải + separate), anytime.
import { Layout } from './layout.js';

const TWO_PI = Math.PI * 2;
export const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export const DEFAULT_SEARCH = {
  lbfSamples: 160,       // số mẫu khi đặt tham lam một mảnh
  lbfRefine: 3,          // số ứng viên tốt nhất đem tinh chỉnh
  sepGlobal: 40,         // mẫu toàn vùng khi di chuyển mảnh đang chồng
  sepLocal: 40,          // mẫu lân cận
  sepMaxIter: 220,       // vòng lặp tối đa mỗi lần separate
  sepMaxNoImprove: 45,   // dừng khi không giảm chồng lấn
  sepStrikes: 3,         // số lần khởi động lại từ nghiệm chồng lấn tốt nhất
  weightGrow: 1.25,      // hệ số tăng trọng số GLS cho cặp đang chồng
  weightDecay: 0.95,
  shrinkInit: 0.02,      // tỉ lệ co dải ban đầu
  shrinkMin: 0.0015,
  shrinkDecay: 0.6,
  continuousProb: 0.45,  // xác suất lấy góc ngẫu nhiên liên tục (còn lại lấy góc ưu tiên)
  compact: true,         // nén trái sau mỗi lần co dải thành công
  localFine: 0.1,        // tỉ lệ vùng lân cận hẹp (1 = tắt)
};

export function pickTheta(shape, rng, prm, rotations) {
  if (rotations) return rotations[Math.floor(rng() * rotations.length)];
  if (rng() < prm.continuousProb) return rng() * TWO_PI;
  return shape.prefAngles[Math.floor(rng() * shape.prefAngles.length)];
}

function clampPos(layout, type, theta, x, y, region) {
  const e = layout.rotatedExtent(type, theta);
  const xl = Math.max(region ? region[0] : 0, 0) - e[0] + 1e-7;
  const xh = Math.min(region ? region[1] : layout.length, layout.length) - e[2] - 1e-7;
  const yl = -e[1] + 1e-7, yh = layout.W - e[3] - 1e-7;
  if (xl > xh || yl > yh) return null;
  return [Math.min(Math.max(x, xl), xh), Math.min(Math.max(y, yl), yh), xl, xh, yl, yh];
}

// Điểm Left-Bottom: ưu tiên mép phải nhỏ, sau đó mép trên nhỏ.
function lbScore(c, yWeight) {
  return c.aabb[2] + yWeight * c.aabb[3];
}

/**
 * Đặt mảnh loại `type` vào layout không va chạm. region = [x0, x1] giới hạn vùng lấy mẫu (mặc định toàn dải).
 * Trả về chỉ số mảnh mới hoặc -1.
 */
export function lbfPlace(layout, type, set, rng, prm, opts = {}) {
  const shape = layout.prob.shapes[type];
  const rotations = layout.prob.rotations;
  const yW = opts.yWeight ?? 0.08;
  const front = opts.front ?? layout.usedLength();
  const region = opts.region ?? [0, Math.min(layout.length, front + 2.5 * shape.radius + 10)];
  const top = [];
  const samples = opts.samples ?? prm.lbfSamples;
  const tryRegion = (reg, count) => {
    for (let s = 0; s < count; s++) {
      const theta = pickTheta(shape, rng, prm, rotations);
      const e = layout.rotatedExtent(type, theta);
      const xl = reg[0] - e[0] + 1e-7, xh = Math.min(reg[1], layout.length) - e[2] - 1e-7;
      const yl = -e[1] + 1e-7, yh = layout.W - e[3] - 1e-7;
      if (xl > xh || yl > yh) continue;
      const x = xl + (xh - xl) * rng(), y = yl + (yh - yl) * rng();
      const c = layout.setCandidate(type, theta, x, y);
      if (layout.candCollides(c)) continue;
      const sc = lbScore(c, yW);
      if (top.length < prm.lbfRefine || sc < top[top.length - 1].sc) {
        top.push({ sc, theta, x, y });
        top.sort((a, b) => a.sc - b.sc);
        if (top.length > prm.lbfRefine) top.pop();
      }
    }
  };
  tryRegion(region, samples);
  if (!top.length && region[1] < layout.length) tryRegion([0, layout.length], samples * 2);
  if (!top.length) return -1;
  let best = null;
  for (const t of top) {
    const r = descendLB(layout, type, t, rng, yW, rotations);
    if (!best || r.sc < best.sc) best = r;
  }
  return layout.addItem(type, best.theta, best.x, best.y, set);
}

// Coordinate descent: đẩy trái/xuống khi còn hợp lệ.
function descendLB(layout, type, start, rng, yW, rotations) {
  let { theta, x, y, sc } = start;
  const R = layout.prob.shapes[type].radius;
  let step = Math.max(R * 0.5, 2);
  const dirs = [[-1, 0], [0, -1], [-1, -1], [-1, 1], [0, 1], [1, -1]];
  while (step > 0.05) {
    let improved = false;
    for (const [dx, dy] of dirs) {
      const p = clampPos(layout, type, theta, x + dx * step, y + dy * step);
      if (!p) continue;
      const c = layout.setCandidate(type, theta, p[0], p[1]);
      if (layout.candCollides(c)) continue;
      const s = lbScore(c, yW);
      if (s < sc - 1e-9) { sc = s; x = p[0]; y = p[1]; improved = true; break; }
    }
    if (!improved && !rotations) {
      for (const dt of [step / R * 0.5, -step / R * 0.5]) {
        const p = clampPos(layout, type, theta + dt, x, y);
        if (!p) continue;
        const c = layout.setCandidate(type, theta + dt, p[0], p[1]);
        if (layout.candCollides(c)) continue;
        const s = lbScore(c, yW);
        if (s < sc - 1e-9) { sc = s; theta += dt; x = p[0]; y = p[1]; improved = true; break; }
      }
    }
    if (!improved) step *= 0.5;
  }
  return { theta, x, y, sc };
}

/**
 * Nén trái: lần lượt (theo x tăng dần) đẩy từng mảnh sang trái/xuống/lên khi còn hợp lệ, xoay nhẹ nếu được.
 * Mục tiêu từng mảnh: giảm mép phải (aabb.maxx) rồi đến x tâm. Giữ hợp lệ tuyệt đối.
 */
export function compactLeft(layout, rng, { passes = 2, deadline = Infinity, movable = null, minX = 0 } = {}) {
  const rotations = layout.prob.rotations;
  for (let pass = 0; pass < passes; pass++) {
    const order = layout.items.map((_, i) => i).filter((i) => !movable || movable[i]);
    order.sort((a, b) => layout.items[a].aabb[0] - layout.items[b].aabb[0]);
    let moved = 0;
    for (const i of order) {
      if (now() > deadline) return;
      const it = layout.items[i];
      const R = layout.prob.shapes[it.type].radius;
      let { theta, x, y } = it;
      let sc = it.aabb[2] + 0.02 * x;
      let step = Math.max(R * 0.5, 4);
      let any = false;
      while (step > 0.1) {
        let improved = false;
        const tries = [[-step, 0, 0], [-step, step * 0.5, 0], [-step, -step * 0.5, 0], [0, -step, 0], [0, step, 0], [-step, step, 0], [-step, -step, 0]];
        if (!rotations) tries.push([0, 0, step / R * 0.4], [0, 0, -step / R * 0.4], [-step, 0, step / R * 0.4], [-step, 0, -step / R * 0.4]);
        for (const [dx, dy, dt] of tries) {
          const p = clampPos(layout, it.type, theta + dt, x + dx, y + dy, [minX, layout.length]);
          if (!p) continue;
          const c = layout.setCandidate(it.type, theta + dt, p[0], p[1]);
          const s = c.aabb[2] + 0.02 * p[0];
          if (s >= sc - 1e-6) continue;
          if (layout.candCollides(c, i)) continue;
          theta += dt; x = p[0]; y = p[1]; sc = s; improved = true; any = true;
          break;
        }
        if (!improved) step *= 0.5;
      }
      if (any) { layout.moveItem(i, theta, x, y); moved++; }
    }
    if (!moved) break;
  }
}

// ---------------- Guided Local Search: tách chồng lấn ----------------
class OverlapState {
  constructor(layout, movable) {
    this.layout = layout;
    this.movable = movable; // Uint8Array hoặc null (= tất cả)
    this.pairs = new Map(); // key -> penalty
    this.of = layout.items.map(() => new Set());
    this.weights = new Map();
    for (let i = 0; i < layout.items.length; i++) {
      if (movable && !movable[i]) continue;
      this.refresh(i);
    }
  }
  key(i, j) { return i < j ? i * 65536 + j : j * 65536 + i; }
  w(i, j) { return this.weights.get(this.key(i, j)) ?? 1; }
  refresh(i) {
    for (const j of this.of[i]) { this.pairs.delete(this.key(i, j)); this.of[j].delete(i); }
    this.of[i].clear();
    for (const [j, p] of this.layout.collisionsOf(i)) {
      this.pairs.set(this.key(i, j), p);
      this.of[i].add(j);
      this.of[j].add(i);
    }
  }
  total() { let s = 0; for (const p of this.pairs.values()) s += p; return s; }
  colliding() {
    const out = [];
    for (let i = 0; i < this.of.length; i++) if (this.of[i].size && (!this.movable || this.movable[i])) out.push(i);
    return out;
  }
  updateWeights(prm) {
    let maxP = 0;
    for (const p of this.pairs.values()) if (p > maxP) maxP = p;
    for (const [k, w] of this.weights) if (!this.pairs.has(k)) {
      const nw = w * prm.weightDecay;
      if (nw <= 1) this.weights.delete(k); else this.weights.set(k, nw);
    }
    for (const [k, p] of this.pairs) {
      const w = this.weights.get(k) ?? 1;
      this.weights.set(k, w * (prm.weightGrow + 0.5 * (p / maxP)));
    }
  }
}

function moveToBest(st, i, rng, prm, region) {
  const layout = st.layout;
  const it = layout.items[i];
  const type = it.type;
  const shape = layout.prob.shapes[type];
  const rotations = layout.prob.rotations;
  const wf = (j) => (st.movable && !st.movable[j] ? 1.5 : 1) * st.w(i, j);
  let best = { theta: it.theta, x: it.x, y: it.y };
  let bestCost = layout.candCost(layout.setCandidate(type, it.theta, it.x, it.y), i, wf);
  const consider = (theta, x, y) => {
    const p = clampPos(layout, type, theta, x, y, region);
    if (!p) return;
    const c = layout.setCandidate(type, theta, p[0], p[1]);
    const cost = layout.candCost(c, i, wf, bestCost);
    if (cost < bestCost) { bestCost = cost; best = { theta, x: p[0], y: p[1] }; }
  };
  const x0 = region ? region[0] : 0, x1 = region ? region[1] : layout.length;
  for (let s = 0; s < prm.sepGlobal && bestCost > 0; s++) {
    consider(pickTheta(shape, rng, prm, rotations), x0 + (x1 - x0) * rng(), layout.W * rng());
  }
  const R = shape.radius;
  for (let s = 0; s < prm.sepLocal && bestCost > 0; s++) {
    // đa tỉ lệ: lân cận rộng (±R/2) và hẹp (±R·localFine/2) để gỡ chồng lấn nhỏ
    const sc = s % 2 === 0 ? 1 : prm.localFine;
    const th = rotations ? (rng() < 0.7 ? it.theta : pickTheta(shape, rng, prm, rotations)) : it.theta + (rng() - 0.5) * 0.6 * sc;
    consider(th, it.x + (rng() - 0.5) * R * sc, it.y + (rng() - 0.5) * R * sc);
  }
  // coordinate descent trên chi phí chồng lấn
  let step = Math.max(R * 0.25, 1);
  while (step > 0.1 && bestCost > 0) {
    const b = best;
    const before = bestCost;
    consider(b.theta, b.x + step, b.y);
    consider(b.theta, b.x - step, b.y);
    consider(b.theta, b.x, b.y + step);
    consider(b.theta, b.x, b.y - step);
    if (!rotations) { consider(b.theta + step / R * 0.3, b.x, b.y); consider(b.theta - step / R * 0.3, b.x, b.y); }
    if (bestCost >= before) step *= 0.5;
  }
  layout.moveItem(i, best.theta, best.x, best.y);
  st.refresh(i);
}

/**
 * Tách chồng lấn. movable: Uint8Array (1 = được di chuyển) hoặc null; region: [x0,x1] giới hạn vị trí mảnh di chuyển.
 * Trả về true nếu đạt 0 va chạm.
 */
export function separate(layout, rng, prm, deadline, { movable = null, region = null } = {}) {
  let st = new OverlapState(layout, movable);
  if (st.pairs.size === 0) return true;
  let bestTotal = st.total();
  let bestSnap = layout.snapshot();
  let noImp = 0, strikes = 0;
  for (let iter = 0; iter < prm.sepMaxIter * prm.sepStrikes; iter++) {
    if (now() > deadline) break;
    const list = st.colliding();
    for (let k = list.length - 1; k > 0; k--) { const r = Math.floor(rng() * (k + 1)); [list[k], list[r]] = [list[r], list[k]]; }
    for (const i of list) {
      if (st.of[i].size === 0) continue;
      moveToBest(st, i, rng, prm, region);
      if (now() > deadline) break;
    }
    if (st.pairs.size === 0) return true;
    st.updateWeights(prm);
    const tot = st.total();
    if (tot < bestTotal * 0.995) { bestTotal = tot; bestSnap = layout.snapshot(); noImp = 0; }
    else if (++noImp > prm.sepMaxNoImprove) {
      if (++strikes >= prm.sepStrikes) break;
      layout.restore(bestSnap);
      const w = st.weights;
      st = new OverlapState(layout, movable);
      st.weights = w;
      noImp = 0;
    }
  }
  return false;
}

// ---------------- Xếp dải: tối thiểu chiều dài ----------------
export class StripPacker {
  constructor(prob, types, { rng, params, width, cap, sets = null } = {}) {
    this.prob = prob;
    this.types = types;
    this.rng = rng;
    this.prm = { ...DEFAULT_SEARCH, ...(params || {}) };
    this.layout = new Layout(prob, { length: cap ?? prob.L * 2, width: width ?? prob.W, cap: cap ?? prob.L * 2 });
    this.sets = sets;
    this.best = null;
    this.bestLength = Infinity;
    this.shrink = this.prm.shrinkInit;
    this.attempts = 0;
    this.successes = 0;
    this.history = [];
  }

  // Dựng nghiệm ban đầu bằng LBF. Trả về false nếu không đặt được hết.
  init(t0 = now()) {
    const L = this.layout;
    for (let k = 0; k < this.types.length; k++) {
      const idx = lbfPlace(L, this.types[k], this.sets ? this.sets[k] : 0, this.rng, this.prm);
      if (idx < 0) return false;
    }
    if (this.prm.compact) compactLeft(L, this.rng, { passes: 3 });
    this.bestLength = L.usedLength();
    this.best = L.snapshot();
    this.history.push([now() - t0, this.bestLength]);
    return true;
  }

  // Một lần co dải + separate. Trả về true nếu chiều dài giảm.
  step(deadline, t0 = 0) {
    const L = this.layout;
    const target = this.bestLength * (1 - this.shrink);
    const delta = this.bestLength - target;
    // Cắt dải tại vị trí ngẫu nhiên, dịch phần bên phải sang trái delta (chồng lấn trải dọc nhát cắt).
    const cut = this.rng() * target;
    L.length = target;
    for (let i = 0; i < L.items.length; i++) {
      const it = L.items[i];
      let nx = it.x;
      if (it.x > cut) nx -= delta;
      const p = clampPos(L, it.type, it.theta, nx, it.y);
      if (p) L.moveItem(i, it.theta, p[0], p[1]);
    }
    this.attempts++;
    const ok = separate(L, this.rng, this.prm, deadline);
    if (ok && L.countViolations() === 0) {
      if (this.prm.compact) compactLeft(L, this.rng, { passes: 1, deadline });
      this.bestLength = L.usedLength();
      this.best = L.snapshot();
      this.successes++;
      this.history.push([now() - t0, this.bestLength]);
      L.length = this.bestLength;
      return true;
    }
    L.restore(this.best);
    L.length = this.bestLength;
    this.shrink = Math.max(this.prm.shrinkMin, this.shrink * this.prm.shrinkDecay);
    return false;
  }

  run(deadline, t0 = 0) {
    while (now() < deadline) this.step(deadline, t0);
    return this.bestLength;
  }
}
