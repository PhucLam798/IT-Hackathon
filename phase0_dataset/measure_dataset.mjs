#!/usr/bin/env node
// PHASE 0 — Đo lại số liệu dataset (mục 02 của báo cáo tổng quan) trên toàn bộ file train.
// node phase0_dataset/measure_dataset.mjs [--files N] [--dir train]
import path from 'node:path';
import crypto from 'node:crypto';
import { prepareProblem } from '../core/problem.js';
import { coverSimplify } from '../core/simplify.js';
import { polyArea } from '../core/geometry.js';
import { parseArgs, selectFiles, listTrain, readJson, summarize, mdTable, writeResults, fmt } from '../common/util.mjs';

const args = parseArgs(process.argv.slice(2));
const files = selectFiles(args, args.dir ? listTrain(path.resolve(args.dir)) : listTrain());
const rows = [];
const shapeHashes = new Set();
const shapeHashesNorm = new Set();
let shapeTotal = 0;
const t0 = Date.now();

for (const file of files) {
  const json = readJson(file);
  const prob = prepareProblem(json);
  const LW = prob.L * prob.W;
  let rect = 0, hull = 0, perim = 0, verts = 0, maxVerts = 0, minWidth = Infinity, simp18 = 0, simp14 = 0;
  for (const s of prob.shapes) {
    rect += s.minRectArea * s.quantity;
    hull += s.hullArea * s.quantity;
    perim += s.perimeter * s.quantity;
    verts += s.nVerts;
    maxVerts = Math.max(maxVerts, s.nVerts);
    minWidth = Math.min(minWidth, s.minWidth);
    simp18 += (polyArea(coverSimplify(s.base, 18, 1)) - s.area) * s.quantity;
    simp14 += (polyArea(coverSimplify(s.base, 14, 1)) - s.area) * s.quantity;
    // Băm hình dạng (làm tròn 0.01 mm) để đếm số hình khác nhau.
    const key = s.vertices.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(';');
    shapeHashes.add(crypto.createHash('sha1').update(key).digest('hex'));
    // Chuẩn hoá tịnh tiến (đưa về góc hộp bao) + làm tròn 0,5 mm.
    const mx = Math.min(...s.vertices.map((v) => v[0])), my = Math.min(...s.vertices.map((v) => v[1]));
    const keyN = s.vertices.map(([x, y]) => `${Math.round((x - mx) * 2)},${Math.round((y - my) * 2)}`).join(';');
    shapeHashesNorm.add(crypto.createHash('sha1').update(keyN).digest('hex'));
    shapeTotal++;
  }
  const n85 = Math.floor((0.85 * LW) / prob.setArea);
  rows.push({
    file: path.basename(file), types: prob.shapes.length, piecesPerSet: prob.piecesPerSet, setArea: prob.setArea,
    setPct: (prob.setArea / LW) * 100, nUpperArea: prob.nMaxArea, nUpperPadded: prob.nMax, n85,
    pieces85: n85 * prob.piecesPerSet, meanVerts: verts / prob.shapes.length, maxVerts,
    rectFill: (prob.setArea / rect) * 100, hullFill: (prob.setArea / hull) * 100,
    gapCost: ((perim * prob.gap * 0.5) / prob.setArea) * 100, minWidth,
    simplify18: (simp18 / prob.setArea) * 100, simplify14: (simp14 / prob.setArea) * 100,
  });
}

const metrics = [
  ['types', 'Loại mảnh / bộ', '6 · 12 · 16 · 16'],
  ['piecesPerSet', 'Số mảnh / bộ', '9 · 25 · 35 · 40'],
  ['setArea', 'Diện tích một bộ (mm²)', '201.500 · 420.100 · 745.400 · 1.350.000'],
  ['setPct', 'Bộ chiếm % tấm vải', '2–15% (trung vị ~4,7%)'],
  ['nUpperArea', 'Cận trên n theo diện tích', '6 · 21 · 36 · 44'],
  ['nUpperPadded', 'Cận trên n (cộng nửa khe trên chu vi)', '—'],
  ['n85', 'n ở mức sử dụng 85%', '5 · 18 · 31 · 37'],
  ['pieces85', 'Số mảnh trên tấm (ở 85%)', '152 · 411 · 703 · 1.224'],
  ['meanVerts', 'Số đỉnh trung bình / mảnh', '17,6 · 40,8 · 51,4 · 73,3'],
  ['maxVerts', 'Số đỉnh lớn nhất / mảnh', '≤ 96'],
  ['rectFill', 'Tỉ lệ lấp HCN bao xoay tối ưu (%)', '62 · 72 · 76 · 84'],
  ['hullFill', 'Tỉ lệ lấp bao lồi (%)', '76 · 89 · 91 · 94'],
  ['gapCost', 'Chi phí khe 1 mm (%)', '1,0 · 1,5 · 2,1 · 2,9'],
  ['minWidth', 'Bề rộng hẹp nhất của mảnh (mm)', '3,9 · 13,3 · 18,8 · 63'],
  ['simplify18', 'Rút gọn bao trùm ≤18 đỉnh: tăng diện tích (%)', '~0,8% (simplify + phồng)'],
  ['simplify14', 'Rút gọn bao trùm ≤14 đỉnh: tăng diện tích (%)', '~1,7%'],
];
const table = metrics.map(([k, label, ref]) => {
  const s = summarize(rows.map((r) => r[k]));
  return [label, s.min, s.median, s.p90, s.max, ref];
});
const summary = Object.fromEntries(metrics.map(([k]) => [k, summarize(rows.map((r) => r[k]))]));
const md = [
  `# Phase 0 — Số liệu dataset (${rows.length} file)`, '',
  `Đo bằng engine JS của repo (core/geometry.js, core/problem.js), ${((Date.now() - t0) / 1000).toFixed(1)} s.`, '',
  mdTable(['Chỉ số', 'Min', 'Trung vị', 'P90', 'Max', 'Báo cáo Bản 2 (min · trung vị · P90 · max)'], table), '',
  `- Hình mảnh khác nhau: **${shapeHashes.size}** / ${shapeTotal} (so khớp chính xác 0,01 mm); **${shapeHashesNorm.size}** sau khi chuẩn hoá tịnh tiến + làm tròn 0,5 mm (báo cáo: 11.279 / 11.593).`,
  `- Tổng mảnh trên tấm nếu đạt 85%: trung vị ${fmt(summary.pieces85.median, 0)} → bài con 10–250 mảnh cho mỗi khối là hợp lý.`,
  '', 'Ghi chú: "cận trên" = floor(L·W / A_bộ). Phiên bản "cộng nửa khe" dùng A + ½·chu vi·g, chặt hơn và được solver dùng làm n_max.',
].join('\n');
writeResults('phase0', 'dataset_stats', { json: { summary, uniqueShapes: shapeHashes.size, uniqueShapesNormalized: shapeHashesNorm.size, totalShapes: shapeTotal, rows }, md, csv: rows });
console.log(md);
