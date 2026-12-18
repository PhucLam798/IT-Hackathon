// Cấu hình dùng chung cho phase 4. 'Quy tắc' = mặc định cũ; T1 = tham số tối ưu chung (phase 3).
import fs from 'node:fs';
import path from 'node:path';
import { RESULTS_DIR, readJson } from '../common/util.mjs';

export const P4 = path.join(RESULTS_DIR, 'phase4');
export const t1Global = () => readJson(path.join(RESULTS_DIR, 'phase3', 't1_best_params.json')).params;

// Danh mục cấu hình cho T1 theo từng mẫu (đều dùng T2 contextual + refine v2; chỉ khác tham số tạo khối).
export function portfolio() {
  const g = t1Global();
  return [
    { name: 'T1-chung', params: { ...g } },
    { name: 'K2-nhieu-thoi-gian', params: { ...g, maxK: 2, blockFrac: 0.85 } },
    { name: 'K4-nhieu-thoi-gian', params: { ...g, maxK: 4, blockFrac: 0.85 } },
    { name: 'da-giac-goc', params: { ...g, simplify: 0, maxK: 3, blockFrac: 0.8 } },
  ];
}

export const V2 = { controller: 'linucb', refineMode: 'v2' };

export function loadSelector() {
  const p = path.join(P4, 'selector.json');
  return fs.existsSync(p) ? readJson(p) : null;
}
export function loadOpPrior() {
  const p = path.join(P4, 'op_prior.json');
  return fs.existsSync(p) ? readJson(p).prior : null;
}

// Cấu hình cuối (BKR v2) — dùng cho benchmark 1.000 file và solver_cli (--params results/phase4/final_params.json).
export function finalParams() {
  const sel = loadSelector();
  return { algo: 'bkr', ...t1Global(), ...V2, selector: sel, opPrior: loadOpPrior() };
}
