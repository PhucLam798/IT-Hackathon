#!/usr/bin/env node
// PHASE 3 — Tầng 2: bandit UCB1 chia thời gian giữa các khối k (chế độ 1 luồng) vs quy tắc tỉ lệ theo √k.
// Phần thưởng = % chiều dài khối giảm mỗi giây. Học ngay trên bộ đang giải nên miễn nhiễm OOD.
// node phase3_ai_controller/t2_bandit.mjs [--files 8] [--time 20] [--c 0.6] [--ood]
import path from 'node:path';
import { parseArgs, selectFiles, listTrain, mdTable, writeResults, ROOT } from '../common/util.mjs';
import { runGrid } from '../common/experiment.mjs';

const args = parseArgs(process.argv.slice(2), { files: 8, time: 20, c: 0.6, seeds: '1' });
let files = selectFiles({ files: args.files, split: 'val' });
if (args.ood) files = files.concat(listTrain(path.join(ROOT, 'data', 'ood')).slice(0, args.files));
const configs = [
  { name: 'rule', params: { algo: 'bkr', controller: 'rule' } },
  { name: 'bandit', params: { algo: 'bkr', controller: 'bandit', banditC: args.c } },
];
const res = await runGrid(files, configs, { time: args.time, seeds: String(args.seeds).split(',').map(Number), threads: args.threads, label: 'T2' });
const rows = configs.map((c) => {
  const R = res.filter((r) => r.config === c.name && !r.error);
  const util = R.flatMap((r) => (r.stats?.blocks ?? []).map((b) => b.util));
  return [c.name, R.reduce((s, r) => s + r.nValid, 0), (R.reduce((s, r) => s + r.util, 0) / (R.length || 1)) * 100,
    (util.reduce((s, x) => s + x, 0) / (util.length || 1)) * 100, Math.max(...util) * 100, `${R.filter((r) => r.valid).length}/${R.length}`];
});
let win = 0, loss = 0;
for (const b of res.filter((r) => r.config === 'bandit')) {
  const a = res.find((r) => r.config === 'rule' && r.file === b.file && r.seed === b.seed);
  if (a && b.nValid > a.nValid) win++; else if (a && b.nValid < a.nValid) loss++;
}
const md = [
  `# T2 — Bandit phân bổ thời gian (${files.length} file, ${args.time} s, c = ${args.c})`, '',
  mdTable(['Bộ điều phối', 'Σ n', 'Sử dụng tấm TB (%)', 'Mật độ khối TB (%)', 'Mật độ khối tốt nhất (%)', 'Hợp lệ'], rows), '',
  `Bandit hơn/kém quy tắc trên từng file: ${win}/${loss}. Giữ T2 chỉ khi Σ n không giảm (xem E6).`,
].join('\n');
writeResults('phase3', 't2_bandit', { json: res.map(({ timeline, ...r }) => r), md });
console.log(md);
