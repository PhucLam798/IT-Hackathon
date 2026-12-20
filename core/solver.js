// Pipeline giải: 'baseline' (Phương án 0) · 'full' (GLS toàn tấm, Phương án 6) · 'bkr' (Block–Knapsack–Refine, Phương án 8).
// Anytime: luôn giữ nghiệm hợp lệ tốt nhất; onEvent(ev) để trực quan hoá / ghi log thí nghiệm.
import { makeRng } from './geometry.js';
import { prepareProblem, itemTypesForSets } from './problem.js';
import { StripPacker, DEFAULT_SEARCH, lbfPlace, now } from './search.js';
import { Layout } from './layout.js';
import { rotateBlock, dockTable, knapsack, assemble, tryAddSet } from './blocks.js';
import { solveBaseline } from './baseline.js';
import { buildSolution } from './io.js';
import { UCB1, LinUCB, staticFeatures, featureVector, gbdtPredict, selectConfig } from './controller.js';
import { shrinkPass, appendBlock, addSetWindow, sparseWindow } from './improve.js';

export const DEFAULT_PARAMS = {
  algo: 'bkr',
  timeLimit: 30,          // giây (thi đấu: 120)
  safety: 0.92,           // dừng cứng ở safety × timeLimit
  seed: 1,
  maxK: 8,                // số bộ tối đa trong một khối
  maxBlockPieces: 250,    // giới hạn số mảnh / khối
  blockFrac: 0.55,        // tỉ lệ thời gian cho thư viện khối
  controller: 'rule',     // 'rule' | 'bandit' (UCB1) | 'linucb' (contextual bandit)
  banditC: 0.6,
  linAlpha: 0.5,          // hệ số khám phá LinUCB
  slice: 'auto',          // giây mỗi lượt cấp thời gian cho một khối ('auto' ≈ 6 lượt / khối)
  dock: true,
  dockRotate: true,
  refine: true,
  refineWindow: 900,
  refineSlice: 6,         // giây tối đa mỗi lần thử n+1
  refineMode: 'v1',       // 'v1': chỉ cửa sổ cuối tấm · 'v2': tối ưu biên + nối khối + Destroy & Repair do LinUCB chọn
  opSlice: 3,             // v2: giây tối đa cho một thao tác
  opAlpha: 0.4,           // v2: hệ số khám phá LinUCB chọn thao tác
  opPrior: null,          // v2: prior LinUCB học offline (JSON {A, b})
  selector: null,         // T1 theo từng mẫu: mô hình kNN chọn cấu hình (JSON)
  utilStop: 0.95,         // dừng khi tỉ lệ sử dụng cần cho n+1 vượt ngưỡng
  stallSec: 1e9,          // dừng khi không cải thiện sau X giây (mặc định tắt)
  blockStallSec: 1e9,     // kết thúc sớm thư viện khối khi ước lượng knapsack không tăng sau X giây
  stopModel: null,        // mô hình GBDT (T3), JSON
  stopThreshold: 0.05,
  simplify: 0,            // số đỉnh mục tiêu cho đa giác bao khi tìm kiếm (0 = dùng đa giác gốc)
  rotations: null,        // null = xoay liên tục; ví dụ [0,180] cho ràng buộc thớ vải
  threads: 1,             // >1: thư viện khối chạy song song (cần env.runJobs: worker Node / Web Worker)
  geom: {},               // tuỳ chọn tiền xử lý: poleMax, poleMinFrac, baseK
  search: {},
  emitLayouts: false,     // gửi snapshot bố cục trong quá trình chạy (cho web)
};

export function resolveParams(userParams = {}) {
  return { ...DEFAULT_PARAMS, ...userParams, search: { ...DEFAULT_SEARCH, ...(userParams.search || {}) } };
}

function prepFor(problemJson, P) {
  return prepareProblem(problemJson, { simplify: P.simplify, rotations: P.rotations, ...(P.geom || {}) });
}

// Khối k bộ: mảnh lớn của mọi bộ trước (xen kẽ theo loại), dựng LBF ban đầu.
export function makeBlockPacker(prob, k, seed, search) {
  const types = [], sets = [];
  for (const t of itemTypesForSets(prob, 1)) for (let s = 0; s < k; s++) { types.push(t); sets.push(s + 1); }
  const sp = new StripPacker(prob, types, { rng: makeRng(seed * 7919 + k), params: search, sets });
  if (!sp.init()) return null;
  sp.timeSpent = 0;
  return sp;
}

// Một công việc độc lập (chạy được trong worker): xếp khối k bộ trong timeMs.
export function runBlockJob(problemJson, job, onProgress = null) {
  const P = resolveParams(job.params);
  const prob = prepFor(problemJson, P);
  const t0 = now();
  const sp = makeBlockPacker(prob, job.k, job.seed ?? P.seed, P.search);
  if (!sp) return { k: job.k, ok: false };
  const deadline = t0 + job.timeMs;
  let lastLen = sp.bestLength, lastPost = 0;
  if (onProgress) onProgress({ k: job.k, bestLength: sp.bestLength, best: sp.best, t: 0 });
  while (now() < deadline) {
    sp.step(deadline, t0);
    if (onProgress && sp.bestLength < lastLen && now() - lastPost > 300) {
      lastLen = sp.bestLength;
      lastPost = now();
      onProgress({ k: job.k, bestLength: sp.bestLength, best: sp.best, t: now() - t0 });
    }
  }
  return {
    k: job.k, ok: true, bestLength: sp.bestLength, best: sp.best, attempts: sp.attempts, successes: sp.successes,
    timeSpent: (now() - t0) / 1000, history: sp.history,
  };
}

/**
 * env.runJobs(jobs, onResult) → Promise<results[]> : chạy song song các runBlockJob (tuỳ môi trường).
 * Luôn trả về Promise.
 */
export async function solve(problemJson, userParams = {}, onEvent = () => {}, env = {}) {
  let P = resolveParams(userParams);
  const t0 = now();
  const T = P.timeLimit * 1000;
  const deadline = t0 + T * P.safety;
  const rng = makeRng(P.seed);
  let prob = prepFor(problemJson, P);
  const stat = staticFeatures(prob);
  let selected = null;
  if (P.selector && P.algo === 'bkr') {
    // T1 theo từng mẫu: kNN trên đặc trưng tĩnh chọn cấu hình, chỉ ghi đè tham số tìm kiếm (không đổi thời gian, seed, luồng).
    selected = selectConfig(P.selector, stat);
    const keep = { timeLimit: P.timeLimit, seed: P.seed, threads: P.threads, algo: P.algo, emitLayouts: P.emitLayouts, safety: P.safety };
    const cp = selected.params || {};
    const merged = { ...userParams, ...cp, ...keep, selector: null, search: { ...(userParams.search || {}), ...(cp.search || {}) } };
    const geomChanged = (merged.simplify ?? 0) !== (P.simplify ?? 0);
    P = resolveParams(merged);
    if (geomChanged) prob = prepFor(problemJson, P);
  }
  const res = {
    algo: P.algo, n: 0, nMax: prob.nMax, nMaxArea: prob.nMaxArea, items: [], timeToBest: 0, timeline: [],
    stats: { prepMs: now() - t0, selected: selected ? selected.name : undefined }, decisions: [], stopReason: 'time',
  };
  let sheet = null;
  let packers = [];
  let blockInfo = () => [];
  let lastImprove = now();
  let bestBlockUtil = 0;
  const refineStats = { attempts: 0, successes: 0, fails: 0, lbf: 0, gls: 0 };
  const record = (n, items, stage) => {
    if (n > res.n || (n === res.n && !res.items.length)) {
      res.n = n;
      res.items = items;
      res.timeToBest = now() - t0;
      res.timeline.push([res.timeToBest, n, stage]);
      onEvent({ type: 'best', n, stage, t: res.timeToBest, items: P.emitLayouts || env.captureBest ? items : undefined });
    }
  };
  onEvent({ type: 'start', nMax: prob.nMax, nMaxArea: prob.nMaxArea, setArea: prob.setArea, piecesPerSet: prob.piecesPerSet });
  if (prob.nMax === 0) { res.stopReason = 'infeasible'; return finish(); }

  // Nghiệm sàn tức thì từ baseline (cũng là thuật toán 'baseline').
  const base = solveBaseline(prob);
  record(base.n, base.items, 'baseline');
  if (P.algo === 'baseline') { res.stopReason = 'done'; return finish(); }

  const order = itemTypesForSets(prob, 1);

  if (P.algo === 'full') {
    // Phương án 6: thả từng bộ lên toàn tấm bằng LBF, rồi GLS toàn tấm để thêm bộ.
    sheet = new Layout(prob, { length: prob.L, cap: prob.L });
    let n = 0;
    while (now() < deadline && n < prob.nMax) {
      const count = sheet.items.length;
      let ok = true;
      for (const t of order) {
        if (lbfPlace(sheet, t, n + 1, rng, P.search) < 0) { ok = false; break; }
      }
      if (!ok) { sheet.truncate(count); break; }
      n++;
      record(n, sheet.snapshot(), 'lbf');
      lastImprove = now();
    }
    stage('full-lbf', { n });
    refineLoop(n, prob.L);
    return finish();
  }

  // ---------------- BKR ----------------
  const K = Math.max(1, Math.min(P.maxK, prob.nMax, Math.floor(P.maxBlockPieces / prob.piecesPerSet) || 1));
  blockInfo = () => packers.map(({ k, sp }) => ({ k, length: sp.bestLength, util: (k * prob.setArea) / (sp.bestLength * prob.W), attempts: sp.attempts, successes: sp.successes, timeSpent: sp.timeSpent }));
  let lastKs = { n: 0, sequence: [] }, lastVars = [];
  const estimate = () => {
    const vars = packers.filter((p) => p.sp.bestLength <= prob.L).map(({ k, sp }) => ({ k, len: sp.bestLength }));
    if (!vars.length) return 0;
    const gain = vars.map(() => new Float64Array(vars.length));
    lastVars = vars;
    lastKs = knapsack(vars, gain, prob.L, prob.searchGap, prob.nMax);
    return lastKs.n;
  };
  const tBlockEnd = t0 + T * P.blockFrac;

  if (P.threads > 1 && env.runJobs) {
    // Song song: mỗi k một luồng (nếu K > số luồng thì chia thời gian theo hàng đợi).
    const ks = Array.from({ length: K }, (_, i) => i + 1);
    const waves = Math.ceil(K / P.threads);
    const timeMs = Math.max(200, (tBlockEnd - now()) / waves);
    const jobs = ks.map((k) => ({ k, timeMs, seed: P.seed, params: { ...userParams, stopModel: null } }));
    const results = await env.runJobs(jobs, (r) => {
      if (r.ok) {
        packers.push({ k: r.k, sp: r });
        packers.sort((a, b) => a.k - b.k);
        stage('blocks', { blocks: blockInfo(), estimate: estimate(), focus: r.k, layout: P.emitLayouts ? { k: r.k, items: r.best, length: r.bestLength } : undefined });
      }
    });
    packers = results.filter((r) => r && r.ok).map((r) => ({ k: r.k, sp: r })).sort((a, b) => a.k - b.k);
  } else {
    for (let k = 1; k <= K; k++) {
      const sp = makeBlockPacker(prob, k, P.seed, P.search);
      if (!sp) break;
      packers.push({ k, sp });
      if (sp.bestLength > prob.L) break;
      if (now() > deadline) break;
    }
    stage('blocks-init', { blocks: blockInfo(), estimate: estimate() });
    // Chia thời gian cho các khối: quy tắc (tỉ lệ theo k) hoặc bandit UCB1 (T2).
    const measure = env.measureController && P.controller === 'bandit';
    const initStart = measure ? now() : 0;
    const bandit = new UCB1(packers.map((p) => p.k), P.banditC);
    if (measure) res.stats.controllerMs = now() - initStart;
    // T2 contextual: một mô hình tuyến tính dùng chung cho mọi khối; ngữ cảnh mô tả trạng thái từng khối.
    const lin = new LinUCB(packers.length, 6, { alpha: P.linAlpha, shared: true });
    const lastR = new Float64Array(packers.length);
    const armCtx = () => {
      estimate();
      const inSeq = new Set(lastKs.sequence.map((i) => lastVars[i]?.k));
      const el = Math.max(1e-3, (now() - t0) / 1000);
      return packers.map((p, i) => [1, p.k / K, Math.min(1, (p.k * prob.setArea) / (p.sp.bestLength * prob.W)), lastR[i], p.sp.timeSpent / el, inSeq.has(p.k) ? 1 : 0]);
    };
    let lastEmit = now();
    let lastEst = estimate(), lastEstChange = now();
    const sliceSec = P.slice === 'auto' ? Math.min(2, Math.max(0.15, (T * P.blockFrac) / 1000 / (Math.max(1, packers.length) * 6))) : P.slice;
    while (now() < tBlockEnd && packers.length) {
      let a, ctx = null;
      if (P.controller === 'bandit') {
        const start = measure ? now() : 0;
        a = bandit.pick();
        if (measure) res.stats.controllerMs += now() - start;
      }
      else if (P.controller === 'linucb') { ctx = armCtx(); a = lin.pick(ctx); }
      else {
        a = 0;
        let bv = Infinity;
        packers.forEach((p, i) => { const v = p.sp.timeSpent / Math.sqrt(p.k); if (v < bv) { bv = v; a = i; } });
      }
      const p = packers[a];
      const before = p.sp.bestLength;
      const ts = now();
      const sliceEnd = Math.min(tBlockEnd, ts + sliceSec * 1000);
      do { p.sp.step(sliceEnd, t0); } while (now() < sliceEnd);
      const dt = (now() - ts) / 1000;
      p.sp.timeSpent += dt;
      // phần thưởng: % chiều dài giảm / giây (khối nào còn co được thì được ưu tiên)
      const reward = Math.min(1, ((before - p.sp.bestLength) / before) * 100 / Math.max(dt, 1e-3));
      const updateStart = measure ? now() : 0;
      bandit.update(a, reward);
      if (measure) res.stats.controllerMs += now() - updateStart;
      if (ctx) { lin.update(a, ctx[a], reward); lastR[a] = reward; }
      if (now() - lastEmit > 400) {
        lastEmit = now();
        stage('blocks', { blocks: blockInfo(), estimate: estimate(), focus: p.k, layout: P.emitLayouts ? { k: p.k, items: p.sp.best, length: p.sp.bestLength } : undefined });
      }
      const est = estimate();
      if (est > lastEst) { lastEst = est; lastEstChange = now(); }
      if (est >= prob.nMax) break;
      if ((now() - lastEstChange) / 1000 > P.blockStallSec) { res.stats.blockStop = 'stall'; break; }
    }
    res.stats.bandit = P.controller === 'bandit' ? { pulls: Array.from(bandit.n) } : P.controller === 'linucb' ? { pulls: lin.pulls.slice(), ks: packers.map((p) => p.k) } : undefined;
  }
  bestBlockUtil = Math.max(0, ...blockInfo().map((b) => b.util));

  // Ghép khít + knapsack + lắp tấm.
  const variants = [];
  for (const { k, sp } of packers) {
    if (sp.bestLength > prob.L) continue;
    variants.push({ k, len: sp.bestLength, snap: sp.best, rot: false });
    if (P.dockRotate) variants.push({ k, len: sp.bestLength, snap: rotateBlock(sp.best, sp.bestLength, prob.W), rot: true });
  }
  const tDock = now();
  const gain = P.dock ? dockTable(prob, variants) : variants.map(() => new Float64Array(variants.length));
  const dockMs = now() - tDock;
  let ks = knapsack(variants, gain, prob.L, prob.searchGap, prob.nMax);
  let asm = assemble(prob, variants, ks.sequence, { dock: P.dock });
  if (!asm.valid || asm.sheet.countViolations() > 0) {
    const zero = variants.map(() => new Float64Array(variants.length));
    ks = knapsack(variants, zero, prob.L, prob.searchGap, prob.nMax);
    asm = assemble(prob, variants, ks.sequence, { dock: false });
  }
  sheet = asm.sheet;
  let gains = [];
  for (let a = 0; a < variants.length; a++) for (let b = 0; b < variants.length; b++) gains.push(gain[a][b]);
  res.stats.dock = { ms: dockMs, meanGain: gains.length ? gains.reduce((x, y) => x + y, 0) / gains.length : 0, maxGain: Math.max(0, ...gains), joins: asm.joins };
  res.stats.knapsack = { n: ks.n, sequence: ks.sequence.map((i) => `${variants[i].k}${variants[i].rot ? 'R' : ''}`), length: asm.length };
  if (asm.valid && asm.sheet.countViolations() === 0) record(asm.n, sheet.snapshot(), 'knapsack');
  lastImprove = now();
  stage('assembled', { n: asm.n, length: asm.length, sequence: res.stats.knapsack.sequence, joins: asm.joins, layout: P.emitLayouts ? { items: sheet.snapshot(), length: asm.length } : undefined });
  if (res.n > asm.n) {
    // baseline tốt hơn (hiếm) → refine trên bố cục baseline
    sheet = new Layout(prob, { length: prob.L, cap: prob.L });
    for (const [t, th, x, y, s] of res.items) sheet.addItem(t, th, x, y, s);
  }
  if (P.refineMode === 'v2') refineLoopV2(res.n, variants, asm.seams || []);
  else refineLoop(res.n, P.refineWindow);
  return finish();

  // ---------------- helpers ----------------
  function stage(name, data) { onEvent({ type: 'stage', stage: name, t: now() - t0, ...data }); }

  function refineLoop(n0, window0) {
    let n = n0;
    let window = window0;
    let consecutiveFails = 0;
    while (P.refine && now() < deadline && n < prob.nMax) {
      const tNow = now();
      const dyn = {
        tFrac: (tNow - t0) / T, n, utilCur: (n * prob.setArea) / (prob.L * prob.W),
        utilNext: ((n + 1) * prob.setArea) / (prob.L * prob.W), bestBlockUtil,
        gapToNext: ((n + 1) * prob.setArea) / (prob.L * prob.W) - bestBlockUtil,
        refineFails: refineStats.fails, stallFrac: (tNow - lastImprove) / T,
        leftoverFrac: (prob.L - sheet.usedLength()) / prob.L,
      };
      const x = featureVector(stat, dyn);
      const pModel = P.stopModel ? gbdtPredict(P.stopModel, x) : null;
      res.decisions.push({ t: tNow - t0, n, x, p: pModel });
      if (dyn.utilNext > P.utilStop) { res.stopReason = 'util'; break; }
      if ((tNow - lastImprove) / 1000 > P.stallSec) { res.stopReason = 'stall'; break; }
      if (pModel !== null && pModel < P.stopThreshold) { res.stopReason = 'model'; break; }
      refineStats.attempts++;
      const r = tryAddSet(sheet, prob, n + 1, rng, P.search, Math.min(deadline, now() + P.refineSlice * 1000), { window, typesOrder: order });
      if (r.ok) {
        n++;
        refineStats.successes++;
        refineStats[r.mode]++;
        consecutiveFails = 0;
        window = window0;
        lastImprove = now();
        record(n, sheet.snapshot(), 'refine-' + r.mode);
      } else {
        refineStats.fails++;
        consecutiveFails++;
        window = Math.min(prob.L, window * 1.5);
      }
      stage('refine', { n, ok: r.ok, mode: r.mode, window, attempts: refineStats.attempts, layout: P.emitLayouts && r.ok ? { items: sheet.snapshot() } : undefined });
    }
    if (n >= prob.nMax) res.stopReason = 'nMax';
  }

  // Refine v2: mỗi lượt LinUCB chọn một thao tác theo ngữ cảnh; nối khối dựng sẵn ngay khi phần dư đủ.
  function refineLoopV2(n0, variants, seams0) {
    const OPS = ['shrink', 'tail', 'dr-tail', 'win', 'dr-win'];
    const ops = { counts: {}, success: {}, log: [] };
    for (const o of OPS) { ops.counts[o] = 0; ops.success[o] = 0; }
    res.stats.ops = ops;
    let n = n0;
    const meanR = prob.shapes.reduce((s, sh) => s + sh.radius * sh.quantity, 0) / prob.piecesPerSet;
    const halfWin = Math.min(320, Math.max(100, 2.5 * meanR));
    const dens = Math.max(0.5, bestBlockUtil || 0.75);
    const setLen = prob.setArea / (prob.W * dens);
    const win = Math.min(prob.L, Math.max(4 * halfWin, 3 * setLen));
    const lin = new LinUCB(OPS.length, 5, { alpha: P.opAlpha, prior: P.opPrior });
    let seams = seams0.slice();
    let fails = 0;
    const tryAppend = () => {
      const k = appendBlock(sheet, prob, variants, n, prob.nMax - n);
      if (k > 0) {
        n += k;
        lastImprove = now();
        record(n, sheet.snapshot(), 'append');
        refineStats.successes++;
        return true;
      }
      return false;
    };
    tryAppend();
    while (P.refine && now() < deadline && n < prob.nMax) {
      const tNow = now();
      const utilNext = ((n + 1) * prob.setArea) / (prob.L * prob.W);
      if (utilNext > P.utilStop) { res.stopReason = 'util'; break; }
      if ((tNow - lastImprove) / 1000 > P.stallSec) { res.stopReason = 'stall'; break; }
      const used = sheet.usedLength();
      const sw = sparseWindow(sheet, win, rng);
      const ctx = [1, Math.min(2, (prob.L - used) / setLen), Math.max(-0.2, Math.min(0.3, utilNext - bestBlockUtil)) * 5, fails / (fails + 5), sw ? sw.dens : 1];
      const allowed = OPS.map((o) => !(o.endsWith('win') && !sw));
      const a = lin.pick(ctx, allowed);
      const op = OPS[a];
      const sliceEnd = Math.min(deadline, now() + P.opSlice * 1000);
      let reward = 0, ok = false;
      refineStats.attempts++;
      ops.counts[op]++;
      if (op === 'shrink') {
        const gained = shrinkPass(sheet, rng, P.search, sliceEnd, { seams, halfWin });
        reward = Math.min(1, gained / Math.max(1, setLen * 0.25));
        if (gained > 0) { ops.success[op]++; seams = seams.map((x) => x); }
        if (tryAppend()) { reward = 1; ok = true; }
      } else {
        const tail = op === 'tail' || op === 'dr-tail';
        const x0 = tail ? Math.max(0, used - win) : sw.x0;
        const x1 = tail ? prob.L : sw.x1;
        const r = addSetWindow(sheet, prob, n + 1, rng, P.search, sliceEnd, { x0, x1, types: order, destroy: op.startsWith('dr') });
        if (r.ok) {
          ok = true; reward = 1; n++;
          ops.success[op]++;
          lastImprove = now();
          record(n, sheet.snapshot(), 'refine-' + op);
          refineStats.successes++;
          tryAppend();
        }
      }
      if (ok) fails = 0; else { fails++; refineStats.fails++; }
      lin.update(a, ctx, reward);
      ops.log.push({ x: ctx, a, r: reward });
      stage('refine', { n, ok, mode: op, window: win, attempts: refineStats.attempts, layout: P.emitLayouts && ok ? { items: sheet.snapshot() } : undefined });
    }
    if (n >= prob.nMax) res.stopReason = 'nMax';
  }

  function finish() {
    res.totalTime = now() - t0;
    res.stats.refine = refineStats;
    if (packers.length) res.stats.blocks = blockInfo();
    res.prob = prob;
    res.solution = buildSolution(prob, res.items, res.n, { algo: P.algo, time_ms: Math.round(res.totalTime) });
    onEvent({ type: 'done', n: res.n, t: res.totalTime, stopReason: res.stopReason });
    return res;
  }
}
