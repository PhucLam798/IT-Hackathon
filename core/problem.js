// Đọc đề, tiền xử lý hình mảnh: tâm, bán kính bao, "poles" (đường tròn nội tiếp) để đo chồng lấn,
// cận trên n theo diện tích, tập góc ưu tiên.
import {
  toFlat, polyArea, polyPerimeter, polyCentroid, aabbOf, rotatingCalipers, pointInPoly, distToBoundary,
} from './geometry.js';
import { coverSimplify } from './simplify.js';

export const CIRCLE_SEGMENTS = 64;

// Hình tròn (nếu đề có) được thay bằng đa giác ngoại tiếp: luôn bao trọn hình tròn thật → an toàn về khe.
function circleToPolygon(cx, cy, r, segments = CIRCLE_SEGMENTS) {
  const R = r / Math.cos(Math.PI / segments);
  const out = [];
  for (let i = 0; i < segments; i++) {
    const a = (2 * Math.PI * i) / segments;
    out.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
  }
  return out;
}

export function pieceVertices(piece) {
  if (Array.isArray(piece.vertices) && piece.vertices.length >= 3) return piece.vertices;
  const r = piece.radius ?? piece.r ?? piece.circle?.radius ?? piece.circle?.r;
  if (r > 0) {
    const cx = piece.center?.[0] ?? piece.circle?.center?.[0] ?? r;
    const cy = piece.center?.[1] ?? piece.circle?.center?.[1] ?? r;
    return circleToPolygon(cx, cy, r);
  }
  throw new Error(`Mảnh ${piece.id} không có vertices/radius hợp lệ`);
}

export function computePoles(f, maxPoles = 20, minFrac = 0.12, targetPoints = 2200) {
  const area = polyArea(f);
  const [x0, y0, x1, y1] = aabbOf(f);
  let step = Math.max(Math.sqrt(area / targetPoints), 0.25);
  let px = [], py = [], pd = [];
  for (let attempt = 0; attempt < 4; attempt++) {
    px = []; py = []; pd = [];
    for (let x = x0 + step / 2; x < x1; x += step) {
      for (let y = y0 + step / 2; y < y1; y += step) {
        if (pointInPoly(x, y, f)) {
          px.push(x); py.push(y); pd.push(distToBoundary(x, y, f));
        }
      }
    }
    if (px.length >= 150) break;
    step /= 2;
  }
  const cur = Float64Array.from(pd);
  const poles = [];
  let r0 = 0;
  for (let p = 0; p < maxPoles; p++) {
    let bi = -1, br = 0;
    for (let i = 0; i < cur.length; i++) if (cur[i] > br) { br = cur[i]; bi = i; }
    if (bi < 0) break;
    if (p === 0) r0 = br;
    else if (br < Math.max(0.6, minFrac * r0)) break;
    poles.push(px[bi], py[bi], br);
    for (let i = 0; i < cur.length; i++) {
      const d = Math.hypot(px[i] - px[bi], py[i] - py[bi]) - br;
      if (d < cur[i]) cur[i] = d;
    }
  }
  // Độ phủ (tỉ lệ điểm lưới nằm trong ít nhất một pole) — chỉ để thống kê.
  let covered = 0;
  for (let i = 0; i < cur.length; i++) if (cur[i] <= 0) covered++;
  return { poles: Float64Array.from(poles), coverage: cur.length ? covered / cur.length : 0 };
}

function fitsSomeRotation(f, L, W) {
  for (let deg = 0; deg < 180; deg += 0.5) {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    for (let i = 0; i < f.length; i += 2) {
      const x = f[i] * c - f[i + 1] * s, y = f[i] * s + f[i + 1] * c;
      if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
    }
    if ((maxx - minx <= L && maxy - miny <= W)) return true;
  }
  return false;
}

/**
 * opts: { gap=1, searchGap=1.001, simplify=0 (số đỉnh mục tiêu cho đa giác bao dùng khi tìm kiếm),
 *         rotations=null (mảng độ, ví dụ [0,180]; null = xoay liên tục) }
 */
export function prepareProblem(json, opts = {}) {
  const L = json.L ?? json.length ?? 6000;
  const W = json.W ?? json.width ?? 1500;
  const gap = opts.gap ?? json.gap ?? json.minGap ?? 1;
  const searchGap = opts.searchGap ?? gap + 0.001;
  const rotations = opts.rotations ? opts.rotations.map((d) => (d * Math.PI) / 180) : null;
  const shapes = [];
  let setArea = 0, setAreaPadded = 0, piecesPerSet = 0, maxVerts = 0, maxPoles = 0, sumArea = 0, maxRadius = 0;
  let infeasible = false;
  for (const [index, piece] of (json.pieces ?? []).entries()) {
    const vertices = pieceVertices(piece);
    const orig = toFlat(vertices);
    const area = polyArea(orig);
    const perimeter = polyPerimeter(orig);
    const [cx, cy] = polyCentroid(orig);
    const base = new Float64Array(orig.length);
    for (let i = 0; i < orig.length; i += 2) { base[i] = orig[i] - cx; base[i + 1] = orig[i + 1] - cy; }
    const coll = opts.simplify ? coverSimplify(base, opts.simplify) : base;
    let radius = 0;
    for (let i = 0; i < coll.length; i += 2) radius = Math.max(radius, Math.hypot(coll[i], coll[i + 1]));
    const cal = rotatingCalipers(base);
    const { poles, coverage } = computePoles(base, opts.poleMax ?? 20, opts.poleMinFrac ?? 0.12);
    const a = cal.minRectAngle;
    const pref = rotations ?? [0, Math.PI / 2, Math.PI, 1.5 * Math.PI, a, a + Math.PI / 2, a + Math.PI, a + 1.5 * Math.PI];
    const qty = piece.quantity ?? 1;
    if (!fitsSomeRotation(base, L, W)) infeasible = true;
    shapes.push({
      index, id: piece.id ?? `piece${index}`, quantity: qty, vertices, orig, center: [cx, cy], base, coll,
      area, perimeter, radius, poles, poleCoverage: coverage, hullArea: cal.hullArea, minRectArea: cal.minRectArea,
      minRectAngle: a, minWidth: cal.minWidth, nVerts: vertices.length, collVerts: coll.length / 2, prefAngles: pref,
    });
    setArea += area * qty;
    setAreaPadded += (area + (perimeter * gap) / 2) * qty;
    piecesPerSet += qty;
    sumArea += area * qty;
    maxVerts = Math.max(maxVerts, coll.length / 2, vertices.length);
    maxPoles = Math.max(maxPoles, poles.length / 3);
    maxRadius = Math.max(maxRadius, radius);
  }
  const sheet = L * W;
  const nMaxArea = setArea > 0 ? Math.floor(sheet / setArea) : 0;
  const nMaxPadded = setAreaPadded > 0 ? Math.floor(sheet / setAreaPadded) : 0;
  const avgArea = piecesPerSet ? sumArea / piecesPerSet : 1;
  return {
    L, W, gap, searchGap, rotations, shapes, setArea, setAreaPadded, piecesPerSet, maxVerts, maxPoles, maxRadius,
    nMaxArea, nMax: infeasible ? 0 : nMaxPadded, infeasible,
    baseK: opts.baseK ?? 1,
    cellSize: Math.min(160, Math.max(30, Math.sqrt(avgArea) * 0.9)),
    raw: json,
  };
}

// Danh sách loại mảnh cho k bộ, sắp theo diện tích bao lồi giảm dần (mảnh lớn đặt trước).
export function itemTypesForSets(prob, k) {
  const order = prob.shapes.map((s) => s.index).sort((a, b) => prob.shapes[b].hullArea - prob.shapes[a].hullArea);
  const out = [];
  for (const t of order) for (let c = 0; c < prob.shapes[t].quantity * k; c++) out.push(t);
  return out;
}
