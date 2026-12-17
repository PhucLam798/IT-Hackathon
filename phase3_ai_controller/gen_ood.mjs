#!/usr/bin/env node
// PHASE 3 — Sinh bộ dữ liệu OOD (lệch phân phối) cho E6: hình tròn bán kính 10–150 mm, đa giác lõm lạ,
// mảnh đến 256 đỉnh, bộ 30 loại. Ghi vào data/ood/<họ>_<i>.json (cùng định dạng train; hình tròn dùng "radius").
// node phase3_ai_controller/gen_ood.mjs [--per-family 6] [--seed 42]
import fs from 'node:fs';
import path from 'node:path';
import { makeRng, polyArea, toFlat, isSimplePolygon } from '../core/geometry.js';
import { parseArgs, ROOT } from '../common/util.mjs';

const args = parseArgs(process.argv.slice(2), { perFamily: 6, seed: 42 });
const rng = makeRng(args.seed);
const OUT = path.join(ROOT, 'data', 'ood');
fs.mkdirSync(OUT, { recursive: true });
const L = 6000, W = 1500;
const U = (a, b) => a + (b - a) * rng();
const I = (a, b) => Math.floor(U(a, b + 1));

// Đa giác hình sao (luôn đơn) với nhiễu bán kính mượt, kéo giãn theo trục → lõm, dài, lạ.
function starPolygon(nv, R, amp, sx, sy) {
  const harmonics = Array.from({ length: 4 }, () => ({ k: I(2, 9), a: U(0, amp), p: U(0, 6.28) }));
  const pts = [];
  for (let i = 0; i < nv; i++) {
    const t = (2 * Math.PI * i) / nv;
    let r = 1;
    for (const h of harmonics) r += h.a * Math.sin(h.k * t + h.p);
    r = Math.max(0.15, r) * R;
    pts.push([r * Math.cos(t) * sx, r * Math.sin(t) * sy]);
  }
  const mx = Math.min(...pts.map((p) => p[0])), my = Math.min(...pts.map((p) => p[1]));
  return pts.map(([x, y]) => [+(x - mx).toFixed(3), +(y - my).toFixed(3)]);
}

// Chữ L / U ngẫu nhiên (lõm vuông góc)
function lShape() {
  const a = U(60, 400), b = U(60, 300), t = U(15, Math.min(a, b) * 0.5);
  return rng() < 0.5
    ? [[0, 0], [a, 0], [a, t], [t, t], [t, b], [0, b]]
    : [[0, 0], [a, 0], [a, b], [a - t, b], [a - t, t], [t, t], [t, b], [0, b]];
}

function makePiece(i, family) {
  const qty = I(1, 4);
  if (family === 'circles' && rng() < 0.4) return { id: `piece${i}`, quantity: qty, radius: +U(10, 150).toFixed(3) };
  if (rng() < 0.2) return { id: `piece${i}`, quantity: qty, vertices: lShape() };
  const nv = family === 'concave256' ? I(96, 256) : I(8, 96);
  const R = U(25, 220);
  const s = U(0.25, 1);
  for (let tries = 0; tries < 20; tries++) {
    const v = starPolygon(nv, R, U(0.05, 0.35), 1, s);
    if (isSimplePolygon(toFlat(v))) return { id: `piece${i}`, quantity: qty, vertices: v };
  }
  return { id: `piece${i}`, quantity: qty, vertices: [[0, 0], [R, 0], [R, R * s], [0, R * s]] };
}

function pieceArea(p) {
  return p.radius ? Math.PI * p.radius * p.radius : polyArea(toFlat(p.vertices));
}

const families = {
  circles: () => I(6, 16),
  concave256: () => I(6, 16),
  types30: () => 30,
  mixed: () => I(10, 24),
};
let count = 0;
for (const [family, nTypes] of Object.entries(families)) {
  for (let k = 0; k < args.perFamily; k++) {
    let pieces;
    // đảm bảo mỗi bộ chiếm 2–15% tấm vải (giống train)
    for (let tries = 0; tries < 200; tries++) {
      pieces = Array.from({ length: nTypes() }, (_, i) => makePiece(i, family));
      const area = pieces.reduce((s, p) => s + pieceArea(p) * p.quantity, 0);
      const frac = area / (L * W);
      if (frac >= 0.02 && frac <= 0.15) break;
      const scale = Math.sqrt(U(0.03, 0.1) / frac);
      for (const p of pieces) {
        if (p.radius) p.radius = +Math.min(150, Math.max(10, p.radius * scale)).toFixed(3);
        else p.vertices = p.vertices.map(([x, y]) => [+(x * scale).toFixed(3), +(y * scale).toFixed(3)]);
      }
      const a2 = pieces.reduce((s, p) => s + pieceArea(p) * p.quantity, 0) / (L * W);
      if (a2 >= 0.02 && a2 <= 0.15) break;
    }
    const file = path.join(OUT, `${family}_${String(k).padStart(2, '0')}.json`);
    fs.writeFileSync(file, JSON.stringify({ L, W, family, pieces }));
    count++;
  }
}
console.log(`Đã sinh ${count} file OOD vào ${path.relative(ROOT, OUT)}/ (${Object.keys(families).join(', ')})`);
