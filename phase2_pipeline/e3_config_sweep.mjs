#!/usr/bin/env node
// PHASE 2 — E3: Quét K tối đa & tỉ lệ thời gian thư viện khối / refine. Không gian tìm kiếm cho Tầng 1.
// node phase2_pipeline/e3_config_sweep.mjs [--files 6] [--time 20] [--ks 2,4,8] [--fracs 0.35,0.55,0.75]
import { parseArgs, selectFiles, mdTable, writeResults, quantile } from '../common/util.mjs';
import { runGrid } from '../common/experiment.mjs';

const args = parseArgs(process.argv.slice(2), { files: 6, time: 20, ks: '2,4,8', fracs: '0.35,0.55,0.75', seeds: '1' });
const files = selectFiles({ ...args, split: 'train' });
const ks = String(args.ks).split(',').map(Number);
const fracs = String(args.fracs).split(',').map(Number);
const configs = [];
for (const maxK of ks) for (const blockFrac of fracs) configs.push({ name: `K${maxK}_f${blockFrac}`, params: { algo: 'bkr', maxK, blockFrac }, maxK, blockFrac });
const res = await runGrid(files, configs, { time: args.time, seeds: String(args.seeds).split(',').map(Number), threads: args.threads, label: 'E3' });

const rows = configs.map((c) => {
  const R = res.filter((r) => r.config === c.name && !r.error);
  return {
    config: c.name, maxK: c.maxK, blockFrac: c.blockFrac, sumN: R.reduce((s, r) => s + r.nValid, 0),
    meanUtil: (R.reduce((s, r) => s + r.util, 0) / (R.length || 1)) * 100,
    refineGain: R.reduce((s, r) => s + (r.stats?.refine?.successes ?? 0), 0),
    medTTB: quantile(R.map((r) => r.timeToBest), 0.5), valid: R.filter((r) => r.valid).length,
  };
}).sort((a, b) => b.sumN - a.sumN || a.medTTB - b.medTTB);
// Bảng chéo Σn theo (K, frac)
const cross = ks.map((k) => [`K = ${k}`, ...fracs.map((f) => rows.find((r) => r.maxK === k && r.blockFrac === f)?.sumN)]);
const md = [
  `# E3 — K tối đa & cách chia thời gian (${files.length} file train, ${args.time} s/lượt)`, '',
  '## Σ n theo (K, tỉ lệ thời gian cho thư viện khối)', '',
  mdTable(['', ...fracs.map((f) => `blockFrac ${f}`)], cross), '',
  '## Xếp hạng', '',
  mdTable(['Cấu hình', 'Σ n', 'Sử dụng TB (%)', 'Số bộ thêm nhờ refine', 'Trung vị t đến nghiệm cuối (s)', 'Hợp lệ'],
    rows.map((r) => [r.config, r.sumN, r.meanUtil, r.refineGain, r.medTTB, `${r.valid}/${files.length}`])), '',
  `Tốt nhất: **${rows[0].config}** → dùng làm điểm khởi đầu cho T1 (phase3/t1_tune.mjs).`,
].join('\n');
writeResults('phase2', 'e3_config_sweep', { json: { rows, runs: res.map(({ stats, timeline, ...r }) => r) }, md, csv: rows });
console.log(md);
