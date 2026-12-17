// Tiện ích dùng chung cho các phase: đọc tham số dòng lệnh, chọn file, thống kê, ghi báo cáo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TRAIN_DIR = path.join(ROOT, 'train');
export const RESULTS_DIR = path.join(ROOT, 'results');

// --key value | --flag  → { key: value | true }; số được ép kiểu.
export function parseArgs(argv = process.argv.slice(2), defaults = {}) {
  const out = { ...defaults, _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { out._.push(a); continue; }
    const [k, inline] = a.slice(2).split('=');
    let v = inline ?? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true);
    if (typeof v === 'string' && v !== '' && !Number.isNaN(Number(v))) v = Number(v);
    if (v === 'true') v = true;
    if (v === 'false') v = false;
    out[k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
  }
  return out;
}

export function listTrain(dir = TRAIN_DIR) {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => path.join(dir, f));
}

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * Chọn tập con file: --files N (lấy đều theo bước), --offset, --list a,b,c, --split val|train (giữ riêng 20% cuối làm validation).
 */
export function selectFiles(args, all = listTrain()) {
  let files = all;
  if (args.split === 'val') files = files.filter((_, i) => i % 5 === 4);
  else if (args.split === 'train') files = files.filter((_, i) => i % 5 !== 4);
  if (args.list) {
    const want = new Set(String(args.list).split(',').map((s) => s.trim().replace(/\.json$/, '')));
    return files.filter((f) => want.has(path.basename(f, '.json')));
  }
  const n = args.files === true || args.files === undefined ? files.length : Math.min(args.files, files.length);
  const off = args.offset ?? 0;
  const step = files.length / n;
  const out = [];
  for (let i = 0; i < n; i++) out.push(files[Math.floor(off + i * step) % files.length]);
  return out;
}

export function quantile(arr, q) {
  const a = arr.filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
  if (!a.length) return NaN;
  const p = (a.length - 1) * q;
  const lo = Math.floor(p), hi = Math.ceil(p);
  return a[lo] + (a[hi] - a[lo]) * (p - lo);
}

export function summarize(arr) {
  const a = arr.filter((x) => Number.isFinite(x));
  const mean = a.reduce((s, x) => s + x, 0) / (a.length || 1);
  return { count: a.length, min: quantile(a, 0), p10: quantile(a, 0.1), median: quantile(a, 0.5), mean, p90: quantile(a, 0.9), max: quantile(a, 1) };
}

export function fmt(x, d = 2) {
  if (x === null || x === undefined || Number.isNaN(x)) return '—';
  if (typeof x !== 'number') return String(x);
  return x.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });
}

export function mdTable(headers, rows) {
  const line = (cells) => `| ${cells.map((c) => (typeof c === 'number' ? fmt(c) : c ?? '—')).join(' | ')} |`;
  return [line(headers), `|${headers.map(() => '---').join('|')}|`, ...rows.map(line)].join('\n');
}

export function writeResults(phase, name, { json, md, csv }) {
  const dir = path.join(RESULTS_DIR, phase);
  fs.mkdirSync(dir, { recursive: true });
  const written = [];
  if (json !== undefined) { const p = path.join(dir, `${name}.json`); fs.writeFileSync(p, JSON.stringify(json, null, 1)); written.push(p); }
  if (md !== undefined) { const p = path.join(dir, `${name}.md`); fs.writeFileSync(p, md); written.push(p); }
  if (csv !== undefined) {
    const p = path.join(dir, `${name}.csv`);
    const cols = Object.keys(csv[0] ?? {});
    fs.writeFileSync(p, [cols.join(','), ...csv.map((r) => cols.map((c) => JSON.stringify(r[c] ?? '')).join(','))].join('\n'));
    written.push(p);
  }
  for (const p of written) console.log('→', path.relative(ROOT, p));
  return dir;
}

// Bảng tóm tắt kết quả chạy solver theo thuật toán.
export function algoSummaryRows(results, key = 'algo') {
  const groups = new Map();
  for (const r of results) {
    if (r.error) continue;
    const g = r[key];
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(r);
  }
  return [...groups].map(([g, rs]) => ({
    group: g, files: rs.length, sumN: rs.reduce((s, r) => s + r.nValid, 0),
    sumWA: rs.reduce((s, r) => s + r.WA, 0), meanUtil: rs.reduce((s, r) => s + r.util, 0) / rs.length,
    valid: rs.filter((r) => r.valid).length, medTime: quantile(rs.map((r) => r.time), 0.5),
    medTTB: quantile(rs.map((r) => r.timeToBest), 0.5), gapToNMax: rs.reduce((s, r) => s + (r.nMax - r.nValid), 0),
  }));
}
