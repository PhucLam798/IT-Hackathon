// Bước 2–4 của kiến trúc: ghép khít khối, knapsack 1D, lắp tấm, refine thử thêm bộ n+1.
import { Layout } from './layout.js';
import { lbfPlace, separate, now } from './search.js';

// Khối xoay 180° quanh tâm hình chữ nhật [0,len]×[0,W]: (θ,x,y) → (θ+π, len−x, W−y). Phép xoay, không lật.
export function rotateBlock(snap, len, W) {
  return snap.map(([t, th, x, y, s]) => [t, th + Math.PI, len - x, W - y, s]);
}

// Dịch nhỏ nhất d để khối `snap` (toạ độ cục bộ, x>=0) đặt tại x+d không chạm `base` (Layout).
// Quét thô từ phải sang trái rồi chia đôi. Trả về d.
export function dockOffset(base, snap, startD, { step = 4, tol = 0.02, minD = 0 } = {}) {
  const prob = base.prob;
  // chỉ các mảnh có thể chạm vào base (mép trái của khối)
  const front = base.usedLength();
  const feasible = (d) => {
    for (const [t, th, x, y] of snap) {
      const c = base.setCandidate(t, th, x + d, y);
      if (c.aabb[0] > front + base.gap) continue;
      if (c.aabb[0] < 0) return false;
      if (base.candCollides(c)) return false;
    }
    return true;
  };
  void prob;
  let ok = startD;
  let d = startD - step;
  while (d >= minD && feasible(d)) { ok = d; d -= step; }
  let lo = Math.max(d, minD), hi = ok;
  if (lo < hi && feasible(lo)) return lo;
  while (hi - lo > tol) {
    const mid = (lo + hi) / 2;
    if (feasible(mid)) hi = mid; else lo = mid;
  }
  return hi;
}

function minX(snap, prob, layout) {
  let m = Infinity;
  for (const [t, th, x, y] of snap) {
    const c = layout.setCandidate(t, th, x, y);
    if (c.aabb[0] < m) m = c.aabb[0];
  }
  return m;
}

// Bảng lợi ích ghép khít: gain[a][b] = (lenA + gap) − khoảng dịch thực tế khi đặt khối b ngay sau khối a.
// variants: [{k, len, snap}] (đã gồm cả bản xoay 180°).
export function dockTable(prob, variants) {
  const n = variants.length;
  const gain = Array.from({ length: n }, () => new Float64Array(n));
  for (let a = 0; a < n; a++) {
    const A = variants[a];
    const base = new Layout(prob, { length: prob.L * 2, cap: prob.L * 2 });
    for (const [t, th, x, y, s] of A.snap) base.addItem(t, th, x, y, s);
    for (let b = 0; b < n; b++) {
      const B = variants[b];
      const mx = minX(B.snap, prob, base);
      const start = A.len + prob.searchGap - mx + 1e-6;
      const d = dockOffset(base, B.snap, start);
      gain[a][b] = Math.max(0, start - d);
    }
  }
  return gain;
}

/**
 * Knapsack 1D có trạng thái "khối cuối": dp[sum k][khối cuối] = tổng chiều dài nhỏ nhất.
 * Chiều dài khi nối b sau a = len_b + gap − gain[a][b]. Tối đa Σk với tổng ≤ L; hoà → tổng ngắn nhất.
 */
export function knapsack(variants, gain, L, gap, nCap) {
  const n = variants.length;
  const maxK = nCap;
  const INF = Infinity;
  const dp = Array.from({ length: maxK + 1 }, () => new Float64Array(n).fill(INF));
  const parent = Array.from({ length: maxK + 1 }, () => new Int32Array(n).fill(-2));
  for (let b = 0; b < n; b++) {
    const k = variants[b].k;
    if (k <= maxK && variants[b].len <= L && variants[b].len < dp[k][b]) { dp[k][b] = variants[b].len; parent[k][b] = -1; }
  }
  for (let s = 1; s <= maxK; s++) {
    for (let a = 0; a < n; a++) {
      if (dp[s][a] === INF) continue;
      for (let b = 0; b < n; b++) {
        const s2 = s + variants[b].k;
        if (s2 > maxK) continue;
        const len = dp[s][a] + variants[b].len + gap - gain[a][b];
        if (len <= L && len < dp[s2][b]) { dp[s2][b] = len; parent[s2][b] = a; }
      }
    }
  }
  for (let s = maxK; s >= 1; s--) {
    let bestB = -1;
    for (let b = 0; b < n; b++) if (dp[s][b] < INF && (bestB < 0 || dp[s][b] < dp[s][bestB])) bestB = b;
    if (bestB >= 0) {
      const seq = [];
      let cs = s, cb = bestB;
      while (cb >= 0) {
        seq.push(cb);
        const p = parent[cs][cb];
        cs -= variants[cb].k;
        cb = p;
      }
      return { n: s, length: dp[s][bestB], sequence: seq.reverse() };
    }
  }
  return { n: 0, length: 0, sequence: [] };
}

// Lắp các khối theo thứ tự lên tấm L×W, ghép khít thật với toàn bộ phần đã đặt.
export function assemble(prob, variants, sequence, { dock = true } = {}) {
  const sheet = new Layout(prob, { length: prob.L, cap: prob.L });
  let setBase = 0;
  let offset = 0;
  const joins = [];
  const seams = [];
  for (const vi of sequence) {
    const V = variants[vi];
    let d = 0;
    if (sheet.items.length) {
      seams.push(sheet.usedLength());
      const mx = minX(V.snap, prob, sheet);
      const start = sheet.usedLength() + prob.searchGap - mx + 1e-6;
      d = dock ? dockOffset(sheet, V.snap, start) : start;
      joins.push(start - d);
    }
    for (const [t, th, x, y, s] of V.snap) {
      sheet.addItem(t, th, x + d, y, setBase + s);
    }
    setBase += V.k;
    offset = d;
  }
  void offset;
  const len = sheet.usedLength();
  return { sheet, n: setBase, length: len, joins, seams, valid: len <= prob.L + 1e-9 };
}

/**
 * Thử thêm 1 bộ vào tấm: (1) LBF trong phần dư và khe; (2) phần còn thiếu đặt chồng, rồi GLS cục bộ
 * trong cửa sổ cuối tấm (chỉ mảnh trong cửa sổ được di chuyển). Thành công → true (layout đã gồm bộ mới).
 */
export function tryAddSet(sheet, prob, setId, rng, prm, deadline, { window = 900, typesOrder } = {}) {
  const snap = sheet.snapshot();
  const count = sheet.items.length;
  const types = typesOrder;
  const failed = [];
  const front = sheet.usedLength();
  for (const t of types) {
    const idx = lbfPlace(sheet, t, setId, rng, prm, { region: [Math.max(0, front - window), prob.L], front: prob.L, samples: prm.lbfSamples });
    if (idx < 0) {
      const idx2 = lbfPlace(sheet, t, setId, rng, prm, { region: [0, prob.L], front: prob.L, samples: prm.lbfSamples * 2 });
      if (idx2 < 0) failed.push(t);
    }
  }
  if (!failed.length) return { ok: true, mode: 'lbf' };
  if (now() > deadline) { sheet.restore(snap); return { ok: false, mode: 'timeout' }; }
  // Đặt các mảnh còn thiếu vào cửa sổ cuối (chấp nhận chồng), rồi tách chồng lấn cục bộ.
  const x0 = Math.max(0, Math.min(front, prob.L) - window);
  for (const t of failed) {
    const sh = prob.shapes[t];
    const x = x0 + (prob.L - x0) * rng();
    const y = sh.radius + (prob.W - 2 * sh.radius) * rng();
    const e = sheet.rotatedExtent(t, 0);
    sheet.addItem(t, 0, Math.min(Math.max(x, -e[0]), prob.L - e[2]), Math.min(Math.max(y, -e[1]), prob.W - e[3]), setId);
  }
  const movable = new Uint8Array(sheet.items.length);
  for (let i = 0; i < sheet.items.length; i++) if (i >= count || sheet.items[i].aabb[2] >= x0) movable[i] = 1;
  const ok = separate(sheet, rng, prm, deadline, { movable, region: [x0, prob.L] });
  if (ok && sheet.countViolations() === 0) return { ok: true, mode: 'gls' };
  sheet.restore(snap);
  return { ok: false, mode: 'gls' };
}
