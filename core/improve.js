// Cải tiến sau knapsack (refine v2):
//  - localShrink: co tấm tại một nhát cắt (ưu tiên đường nối giữa hai khối) → tối ưu biên giữa các khối.
//  - appendBlock: phần dư cuối tấm đủ chứa một khối đã xếp sẵn → nối thêm khối (thêm k bộ một lần).
//  - addSetWindow: thêm 1 bộ vào một cửa sổ bất kỳ trên tấm (không chỉ cuối tấm); destroy = true là
//    Destroy & Repair: gỡ mọi mảnh trong cửa sổ rồi xếp lại cùng bộ mới (mảnh lớn trước) và tách chồng lấn.
//  - densityProfile: mật độ theo cửa sổ để chọn vùng thưa.
// Mọi thao tác giữ hợp lệ tuyệt đối: thất bại → khôi phục snapshot.
import { lbfPlace, separate, compactLeft, now } from './search.js';
import { dockOffset } from './blocks.js';

function minXOf(sheet, snap) {
  let m = Infinity;
  for (const [t, th, x, y] of snap) {
    const c = sheet.setCandidate(t, th, x, y);
    if (c.aabb[0] < m) m = c.aabb[0];
  }
  return m;
}

/**
 * Co tấm tại nhát cắt `cut` một đoạn `delta`: mảnh có tâm bên phải nhát cắt dịch trái delta (tịnh tiến cứng),
 * chỉ mảnh trong cửa sổ [cut − halfWin, cut + halfWin] được di chuyển để tách chồng lấn. Trả về true nếu thành công.
 */
export function localShrink(sheet, rng, prm, deadline, { cut, delta, halfWin }) {
  const snap = sheet.snapshot();
  const items = sheet.items;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.x > cut) sheet.moveItem(i, it.theta, it.x - delta, it.y);
  }
  const lo = Math.max(0, cut - halfWin), hi = Math.min(sheet.length, cut + halfWin);
  const movable = new Uint8Array(items.length);
  let any = false;
  for (let i = 0; i < items.length; i++) {
    const a = items[i].aabb;
    if (a[2] >= lo && a[0] <= hi) { movable[i] = 1; any = true; }
    if (a[0] < -1e-9) { sheet.restore(snap); return false; }
  }
  if (!any) { sheet.restore(snap); return false; }
  const ok = separate(sheet, rng, prm, deadline, { movable, region: [lo, hi] });
  if (ok && sheet.countViolations() === 0) return true;
  sheet.restore(snap);
  return false;
}

/**
 * Một lượt co: thử các nhát cắt (đường nối khối trước, sau đó ngẫu nhiên) với delta giảm dần, rồi nén trái.
 * Trả về số mm chiều dài đã giảm.
 */
export function shrinkPass(sheet, rng, prm, deadline, { seams = [], halfWin = 150, deltas = [6, 3, 1.5] } = {}) {
  const before = sheet.usedLength();
  const used = () => sheet.usedLength();
  const cuts = seams.filter((s) => s > halfWin && s < used() - 1).slice();
  for (let k = cuts.length - 1; k > 0; k--) { const r = Math.floor(rng() * (k + 1)); [cuts[k], cuts[r]] = [cuts[r], cuts[k]]; }
  const extra = 6;
  for (let i = 0; i < extra; i++) cuts.push(halfWin + rng() * Math.max(1, used() - 2 * halfWin));
  for (const cut0 of cuts) {
    if (now() > deadline) break;
    let cut = cut0;
    for (const delta of deltas) {
      if (now() > deadline) break;
      let tries = 0;
      while (tries++ < 3 && now() < deadline && localShrink(sheet, rng, prm, deadline, { cut, delta, halfWin })) {
        cut -= delta;
      }
    }
  }
  if (now() < deadline) compactLeft(sheet, rng, { passes: 1, deadline });
  return Math.max(0, before - used());
}

/**
 * Nối khối dựng sẵn (variant {k, len, snap}) vào cuối tấm nếu vừa. Chọn khối có k lớn nhất vừa phần dư.
 * Trả về số bộ đã thêm (0 nếu không vừa).
 */
export function appendBlock(sheet, prob, variants, setBase, maxSets) {
  const used = sheet.usedLength();
  const free = prob.L - used;
  const order = variants.filter((v) => v.k <= maxSets && v.len <= free + 30).sort((a, b) => b.k - a.k || a.len - b.len);
  for (const v of order) {
    const mx = minXOf(sheet, v.snap);
    const start = used + prob.searchGap - mx + 1e-6;
    const d = sheet.items.length ? dockOffset(sheet, v.snap, start) : -mx;
    if (d + v.len > prob.L + 1e-9) continue;
    const count = sheet.items.length;
    let ok = true;
    for (const [t, th, x, y, s] of v.snap) {
      const c = sheet.setCandidate(t, th, x + d, y);
      if (c.aabb[2] > prob.L || c.aabb[0] < 0) { ok = false; break; }
      sheet.addItem(t, th, x + d, y, setBase + s);
    }
    if (ok && sheet.countViolations() === 0) return v.k;
    sheet.truncate(count);
  }
  return 0;
}

// Mật độ (tỉ lệ diện tích mảnh) của các cửa sổ rộng `win`, bước `step`, trong [0, usedLength].
export function densityProfile(sheet, win, step = 25) {
  const L = Math.max(sheet.usedLength(), win);
  const nb = Math.ceil(L / step) + 1;
  const bins = new Float64Array(nb);
  for (const it of sheet.items) {
    const area = sheet.prob.shapes[it.type].area;
    const x0 = it.aabb[0], x1 = Math.max(it.aabb[2], x0 + 1e-6);
    const per = area / (x1 - x0);
    for (let b = Math.max(0, Math.floor(x0 / step)); b <= Math.min(nb - 1, Math.floor(x1 / step)); b++) {
      const lo = Math.max(x0, b * step), hi = Math.min(x1, (b + 1) * step);
      if (hi > lo) bins[b] += per * (hi - lo);
    }
  }
  const wb = Math.max(1, Math.round(win / step));
  const out = [];
  for (let b = 0; b + wb <= nb; b++) {
    let s = 0;
    for (let k = b; k < b + wb; k++) s += bins[k];
    out.push({ x0: b * step, x1: (b + wb) * step, dens: s / (wb * step * sheet.W) });
  }
  return out;
}

// Cửa sổ thưa nhất nằm trọn trong phần đã xếp (không tính đuôi tấm), chọn ngẫu nhiên trong top-3.
export function sparseWindow(sheet, win, rng) {
  const used = sheet.usedLength();
  const prof = densityProfile(sheet, win).filter((w) => w.x1 <= used - win * 0.5);
  if (!prof.length) return null;
  prof.sort((a, b) => a.dens - b.dens);
  const pick = prof[Math.floor(rng() * Math.min(3, prof.length))];
  return pick;
}

/**
 * Thêm bộ `setId` vào cửa sổ [x0, x1].
 * destroy = false: giữ nguyên mảnh cũ, mảnh mới đặt LBF trong cửa sổ, phần còn thiếu đặt chồng rồi GLS cục bộ.
 * destroy = true (Destroy & Repair): gỡ các mảnh nằm trọn trong cửa sổ, xếp lại chúng cùng bộ mới (lớn trước).
 */
export function addSetWindow(sheet, prob, setId, rng, prm, deadline, { x0, x1, types, destroy = false }) {
  const snap = sheet.snapshot();
  let todo = types.map((t) => [t, setId]);
  if (destroy) {
    const keep = [], rem = [];
    for (const row of snap) {
      const c = sheet.setCandidate(row[0], row[1], row[2], row[3]);
      (c.aabb[0] >= x0 && c.aabb[2] <= x1 ? rem : keep).push(row);
    }
    sheet.restore(keep);
    todo = todo.concat(rem.map((r) => [r[0], r[4]]));
  }
  todo.sort((a, b) => prob.shapes[b[0]].hullArea - prob.shapes[a[0]].hullArea);
  const count = sheet.items.length;
  const failed = [];
  for (const [t, s] of todo) {
    const idx = lbfPlace(sheet, t, s, rng, prm, { region: [x0, x1], front: x1, samples: prm.lbfSamples });
    if (idx < 0) failed.push([t, s]);
  }
  const mode = destroy ? 'dr' : 'win';
  if (!failed.length) {
    if (sheet.countViolations() === 0) return { ok: true, mode: mode + '-lbf' };
    sheet.restore(snap);
    return { ok: false, mode };
  }
  if (now() > deadline) { sheet.restore(snap); return { ok: false, mode }; }
  for (const [t, s] of failed) {
    const sh = prob.shapes[t];
    const e = sheet.rotatedExtent(t, 0);
    const x = x0 + (x1 - x0) * rng();
    const y = sh.radius + (prob.W - 2 * sh.radius) * rng();
    sheet.addItem(t, 0, Math.min(Math.max(x, x0 - e[0]), x1 - e[2]), Math.min(Math.max(y, -e[1]), prob.W - e[3]), s);
  }
  const movable = new Uint8Array(sheet.items.length);
  for (let i = 0; i < sheet.items.length; i++) {
    const a = sheet.items[i].aabb;
    if (i >= count || (a[2] >= x0 && a[0] <= x1)) movable[i] = 1;
  }
  const ok = separate(sheet, rng, prm, deadline, { movable, region: [x0, x1] });
  if (ok && sheet.countViolations() === 0) return { ok: true, mode: mode + '-gls' };
  sheet.restore(snap);
  return { ok: false, mode };
}
