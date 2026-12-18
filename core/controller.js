// Tầng AI điều phối (Learned Search Controller): chỉ quyết định chia thời gian & khi nào dừng, không đặt mảnh.
//  T2: Bandit UCB1 chọn khối k để đầu tư thời gian.
//  T3: GBDT nhỏ (logistic) dự đoán P(đạt n+1) — huấn luyện offline ở phase3, suy luận vài µs.

export class UCB1 {
  constructor(arms, c = 0.6) {
    this.arms = arms;
    this.c = c;
    this.n = new Float64Array(arms.length);
    this.sum = new Float64Array(arms.length);
    this.total = 0;
  }
  pick() {
    for (let i = 0; i < this.arms.length; i++) if (this.n[i] === 0) return i;
    let best = 0, bv = -Infinity;
    for (let i = 0; i < this.arms.length; i++) {
      const v = this.sum[i] / this.n[i] + this.c * Math.sqrt(Math.log(this.total) / this.n[i]);
      if (v > bv) { bv = v; best = i; }
    }
    return best;
  }
  update(i, reward) {
    this.n[i]++;
    this.sum[i] += reward;
    this.total++;
  }
}

export const FEATURE_NAMES = [
  'nMax', 'setFrac', 'piecesPerSet', 'types', 'hullFill', 'rectFill', 'meanVerts', 'smallShare',
  'tFrac', 'n', 'utilCur', 'utilNext', 'bestBlockUtil', 'gapToNext', 'refineFails', 'stallFrac', 'leftoverFrac',
];

export function staticFeatures(prob) {
  let hull = 0, rect = 0, verts = 0, small = 0, cnt = 0;
  for (const s of prob.shapes) {
    hull += s.hullArea * s.quantity;
    rect += s.minRectArea * s.quantity;
    verts += s.nVerts * s.quantity;
    cnt += s.quantity;
    if (s.area < 0.02 * prob.setArea) small += s.area * s.quantity;
  }
  return {
    nMax: prob.nMax, setFrac: prob.setArea / (prob.L * prob.W), piecesPerSet: prob.piecesPerSet,
    types: prob.shapes.length, hullFill: prob.setArea / hull, rectFill: prob.setArea / rect,
    meanVerts: verts / cnt, smallShare: small / prob.setArea,
  };
}

export function featureVector(stat, dyn) {
  const f = { ...stat, ...dyn };
  return FEATURE_NAMES.map((k) => f[k] ?? 0);
}

// ---------- GBDT nhị phân (logistic), cây hồi quy độ sâu nhỏ ----------
function sigmoid(z) { return 1 / (1 + Math.exp(-z)); }

export function gbdtPredict(model, x) {
  let z = model.base;
  for (const tree of model.trees) {
    let node = tree;
    while (node.leaf === undefined) node = x[node.f] <= node.t ? node.l : node.r;
    z += model.lr * node.leaf;
  }
  return sigmoid(z);
}

function buildTree(X, g, h, idx, depth, prm) {
  let G = 0, H = 0;
  for (const i of idx) { G += g[i]; H += h[i]; }
  const leaf = { leaf: -G / (H + prm.lambda) };
  if (depth >= prm.maxDepth || idx.length < 2 * prm.minLeaf) return leaf;
  let best = null;
  const nf = X[0].length;
  for (let f = 0; f < nf; f++) {
    const sorted = idx.slice().sort((a, b) => X[a][f] - X[b][f]);
    let GL = 0, HL = 0;
    for (let k = 0; k < sorted.length - 1; k++) {
      const i = sorted[k];
      GL += g[i]; HL += h[i];
      if (k + 1 < prm.minLeaf || sorted.length - k - 1 < prm.minLeaf) continue;
      const v = X[i][f], vn = X[sorted[k + 1]][f];
      if (v === vn) continue;
      const GR = G - GL, HR = H - HL;
      const gain = (GL * GL) / (HL + prm.lambda) + (GR * GR) / (HR + prm.lambda) - (G * G) / (H + prm.lambda);
      if (!best || gain > best.gain) best = { gain, f, t: (v + vn) / 2 };
    }
  }
  if (!best || best.gain <= 1e-9) return leaf;
  const L = [], R = [];
  for (const i of idx) (X[i][best.f] <= best.t ? L : R).push(i);
  return { f: best.f, t: best.t, l: buildTree(X, g, h, L, depth + 1, prm), r: buildTree(X, g, h, R, depth + 1, prm) };
}

export function gbdtTrain(X, y, { trees = 80, lr = 0.1, maxDepth = 3, minLeaf = 10, lambda = 1 } = {}) {
  const n = y.length;
  const pos = y.reduce((a, b) => a + b, 0);
  const p0 = Math.min(Math.max(pos / n, 1e-3), 1 - 1e-3);
  const model = { base: Math.log(p0 / (1 - p0)), lr, trees: [], features: FEATURE_NAMES };
  const z = new Float64Array(n).fill(model.base);
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let t = 0; t < trees; t++) {
    const g = new Float64Array(n), h = new Float64Array(n);
    for (let i = 0; i < n; i++) { const p = sigmoid(z[i]); g[i] = p - y[i]; h[i] = Math.max(p * (1 - p), 1e-6); }
    const tree = buildTree(X, g, h, idx, 0, { maxDepth, minLeaf, lambda });
    model.trees.push(tree);
    for (let i = 0; i < n; i++) {
      let node = tree;
      while (node.leaf === undefined) node = X[i][node.f] <= node.t ? node.l : node.r;
      z[i] += lr * node.leaf;
    }
  }
  return model;
}

// ---------- Contextual bandit (LinUCB) ----------
// shared = true: một mô hình θ dùng chung cho mọi cánh tay (cánh tay khác nhau qua vector ngữ cảnh), học tổng quát giữa các k.
// shared = false: mỗi cánh tay một θ riêng (disjoint LinUCB, Li et al. 2010).
function solveSym(A, b) {
  // giải A·x = b (A đối xứng xác định dương, d nhỏ) bằng khử Gauss
  const d = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < d; c++) {
    let p = c;
    for (let r = c + 1; r < d; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const v = M[c][c] || 1e-12;
    for (let k = c; k <= d; k++) M[c][k] /= v;
    for (let r = 0; r < d; r++) {
      if (r === c || !M[r][c]) continue;
      const f = M[r][c];
      for (let k = c; k <= d; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row) => row[d]);
}

export class LinUCB {
  constructor(nArms, d, { alpha = 0.8, lambda = 1, shared = false, prior = null } = {}) {
    this.nArms = nArms;
    this.d = d;
    this.alpha = alpha;
    this.shared = shared;
    const m = shared ? 1 : nArms;
    this.A = Array.from({ length: m }, () => Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => (i === j ? lambda : 0))));
    this.b = Array.from({ length: m }, () => new Array(d).fill(0));
    if (prior && prior.A?.length === m && prior.A[0]?.length === d) {
      for (let a = 0; a < m; a++) for (let i = 0; i < d; i++) {
        this.b[a][i] += prior.b[a][i];
        for (let j = 0; j < d; j++) this.A[a][i][j] += prior.A[a][i][j];
      }
    }
    this.pulls = new Array(nArms).fill(0);
    this.hasPrior = !!prior;
  }
  score(a, x) {
    const m = this.shared ? 0 : a;
    const theta = solveSym(this.A[m], this.b[m]);
    const Ainvx = solveSym(this.A[m], x);
    let mu = 0, v = 0;
    for (let i = 0; i < this.d; i++) { mu += theta[i] * x[i]; v += x[i] * Ainvx[i]; }
    return mu + this.alpha * Math.sqrt(Math.max(v, 0));
  }
  // xs: mảng ngữ cảnh (một vector cho mỗi cánh tay) hoặc một vector dùng chung.
  pick(xs, allowed = null) {
    // thử mỗi cánh tay ít nhất một lần (trừ khi đã có prior học từ trước)
    if (!this.hasPrior) for (let a = 0; a < this.nArms; a++) if (!this.pulls[a] && (!allowed || allowed[a])) return a;
    let best = -1, bv = -Infinity;
    for (let a = 0; a < this.nArms; a++) {
      if (allowed && !allowed[a]) continue;
      const x = Array.isArray(xs[0]) ? xs[a] : xs;
      const s = this.score(a, x);
      if (s > bv) { bv = s; best = a; }
    }
    return best;
  }
  update(a, x, r) {
    const m = this.shared ? 0 : a;
    const A = this.A[m], b = this.b[m];
    for (let i = 0; i < this.d; i++) {
      b[i] += r * x[i];
      for (let j = 0; j < this.d; j++) A[i][j] += x[i] * x[j];
    }
    this.pulls[a]++;
  }
}

// Gộp nhật ký (ngữ cảnh, cánh tay, phần thưởng) từ nhiều lần chạy thành prior cho LinUCB (disjoint), có hệ số giảm.
export function linucbPrior(logs, nArms, d, weight = 0.25) {
  const A = Array.from({ length: nArms }, () => Array.from({ length: d }, () => new Array(d).fill(0)));
  const b = Array.from({ length: nArms }, () => new Array(d).fill(0));
  for (const { x, a, r } of logs) {
    if (a < 0 || a >= nArms || x.length !== d) continue;
    for (let i = 0; i < d; i++) {
      b[a][i] += weight * r * x[i];
      for (let j = 0; j < d; j++) A[a][i][j] += weight * x[i] * x[j];
    }
  }
  return { A, b };
}

// ---------- T1 theo từng mẫu: chọn cấu hình bằng kNN trên đặc trưng tĩnh ----------
export const SELECT_FEATURES = ['nMax', 'setFrac', 'piecesPerSet', 'types', 'hullFill', 'rectFill', 'meanVerts', 'smallShare'];

export function selectorVector(stat) {
  return SELECT_FEATURES.map((k) => {
    const v = stat[k] ?? 0;
    return k === 'nMax' || k === 'piecesPerSet' || k === 'meanVerts' ? Math.log(1 + v) : v;
  });
}

// selector = { mean, std, k, points: [[...]], scores: [[điểm từng cấu hình]], configs: [{name, params}] }
export function selectConfig(selector, stat) {
  const x = selectorVector(stat).map((v, i) => (v - selector.mean[i]) / (selector.std[i] || 1));
  const d = selector.points.map((p, idx) => {
    let s = 0;
    for (let i = 0; i < x.length; i++) s += (x[i] - p[i]) ** 2;
    return [s, idx];
  }).sort((a, b) => a[0] - b[0]);
  const k = Math.min(selector.k ?? 7, d.length);
  const nC = selector.configs.length;
  const acc = new Array(nC).fill(0);
  let wsum = 0;
  for (let i = 0; i < k; i++) {
    const w = 1 / (1 + Math.sqrt(d[i][0]));
    wsum += w;
    const sc = selector.scores[d[i][1]];
    for (let c = 0; c < nC; c++) acc[c] += w * sc[c];
  }
  let best = selector.fallback ?? 0;
  for (let c = 0; c < nC; c++) if (acc[c] > acc[best] + 1e-12) best = c;
  return { index: best, name: selector.configs[best].name, params: selector.configs[best].params, scores: acc.map((v) => v / wsum) };
}
