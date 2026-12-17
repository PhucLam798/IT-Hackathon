#!/usr/bin/env node
// PHASE 2 — E4: Luật phân định bằng thời gian. Đo thời gian đến nghiệm cuối và thời gian dừng thực tế,
// so sánh "chạy hết giờ" với bộ quy tắc dừng sớm (n_max · ngưỡng sử dụng · hết tiến triển). Chỉ số: trung vị/P90, tỉ lệ dừng nhầm.
// node phase2_pipeline/e4_time_to_final.mjs [--files 8] [--time 30] [--util-stop 0.85] [--stall 0.2] [--block-stall 0.15]
import { parseArgs, selectFiles, mdTable, writeResults, quantile } from '../common/util.mjs';
import { runGrid } from '../common/experiment.mjs';

const args = parseArgs(process.argv.slice(2), { files: 8, time: 30, utilStop: 0.85, stall: 0.2, blockStall: 0.15, seeds: '1' });
const files = selectFiles({ ...args, split: 'val' });
const T = args.time;
const configs = [
  { name: 'no-stop', params: { algo: 'bkr', utilStop: 1, stallSec: 1e9 } },
  { name: 'rule-stop', params: { algo: 'bkr', utilStop: args.utilStop, stallSec: args.stall * T, blockStallSec: args.blockStall * T } },
];
const res = await runGrid(files, configs, { time: T, seeds: String(args.seeds).split(',').map(Number), threads: args.threads, label: 'E4' });

const A = res.filter((r) => r.config === 'no-stop' && !r.error);
const B = res.filter((r) => r.config === 'rule-stop' && !r.error);
let falseStop = 0, lostN = 0, pairs = 0;
for (const b of B) {
  const a = A.find((x) => x.file === b.file && x.seed === b.seed);
  if (!a) continue;
  pairs++;
  if (b.nValid < a.nValid) { falseStop++; lostN += a.nValid - b.nValid; }
}
const row = (name, R) => [name, R.reduce((s, r) => s + r.nValid, 0), quantile(R.map((r) => r.timeToBest), 0.5), quantile(R.map((r) => r.timeToBest), 0.9),
  quantile(R.map((r) => r.time), 0.5), quantile(R.map((r) => r.time), 0.9),
  Object.entries(R.reduce((m, r) => ((m[r.stopReason] = (m[r.stopReason] ?? 0) + 1), m), {})).map(([k, v]) => `${k}:${v}`).join(' ')];
const md = [
  `# E4 — Thời gian đến nghiệm cuối & dừng sớm (${files.length} file validation, ngân sách ${T} s)`, '',
  mdTable(['Cấu hình', 'Σ n', 'Trung vị t nghiệm cuối', 'P90 t nghiệm cuối', 'Trung vị t dừng', 'P90 t dừng', 'Lý do dừng'], [row('Chạy hết giờ', A), row('Quy tắc dừng', B)]), '',
  `- Quy tắc: n = n_max · tỉ lệ sử dụng cần cho n+1 > ${args.utilStop} · không cải thiện sau ${(args.stall * T).toFixed(1)} s · thư viện khối dừng khi ước lượng không tăng sau ${(args.blockStall * T).toFixed(1)} s.`,
  `- Dừng nhầm (quy tắc cho n nhỏ hơn chạy hết giờ): **${falseStop}/${pairs}** lượt, mất tổng ${lostN} bộ.`,
  `- Thời gian dừng trung vị giảm ${(100 * (1 - quantile(B.map((r) => r.time), 0.5) / quantile(A.map((r) => r.time), 0.5))).toFixed(1)}% → lợi thế ở luật phân định khi bằng n.`,
  '', 'Ghi chú: "t nghiệm cuối" là lúc tìm thấy nghiệm tốt nhất; với luật thi, chỉ thời điểm chương trình kết thúc mới được tính.',
].join('\n');
writeResults('phase2', 'e4_time_to_final', { json: res.map(({ stats, ...r }) => r), md });
console.log(md);
