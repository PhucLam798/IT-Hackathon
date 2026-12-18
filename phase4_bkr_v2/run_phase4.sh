#!/usr/bin/env bash
# PHASE 4 — BKR v2: kiến trúc chỉnh lại (T1 theo từng mẫu, T2 contextual, tối ưu biên, Destroy & Repair do AI chọn)
# và đánh giá ở ngân sách thi đấu 120 s. Tổng ≈ 5 giờ (benchmark 1.000 file ≈ 3 giờ) trên máy 12 luồng.
#   ./phase4_bkr_v2/run_phase4.sh          # chạy đủ
#   QUICK=1 ./phase4_bkr_v2/run_phase4.sh  # chạy thử nhanh (vài phút)
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -n "${QUICK:-}" ]]; then
  PF="--files 6 --time 8"; E7="--files 2 --ood 1 --time 8"; E1="--per-group 1 --time 8"; B="--files 3 --time 8"; BN=quick
else
  PF="--files 88 --time 60"; E7="--files 40 --ood 24 --time 120"; E1="--per-group 10 --time 120"; B="--files 1000 --time 120"; BN=1000f_120s
fi
echo "[$(date +%T)] 1/4 T1 theo từng mẫu (danh mục cấu hình)"; node phase4_bkr_v2/t1_portfolio.mjs $PF
node phase4_bkr_v2/write_final_params.mjs
echo "[$(date +%T)] 2/4 Benchmark BKR (1.000 file, 120 s)"; node phase2_pipeline/benchmark.mjs $B --params results/phase4/final_params.json --name benchmark_bkr_v2_$BN
echo "[$(date +%T)] 3/4 E7 ablation"; node phase4_bkr_v2/e7_ablation.mjs $E7
echo "[$(date +%T)] 4/4 E1 mở rộng"; node phase4_bkr_v2/e1_scale.mjs $E1
echo "[$(date +%T)] Xong."
