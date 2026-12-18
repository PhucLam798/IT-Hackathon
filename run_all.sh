#!/usr/bin/env bash
# Chạy lần lượt mọi phase thực nghiệm. Kết quả: results/<phase>/*.md|json|csv
#   ./run_all.sh            # quick: ~15–20 phút trên máy 12 luồng, ngân sách 15–30 s/file
#   ./run_all.sh full       # gần điều kiện thi: 120 s/file, nhiều file hơn (nhiều giờ)
#   ./run_all.sh quick 2    # chỉ chạy phase 2
#   P4FULL=1 ./run_all.sh   # phase 0–3 nhanh, phase 4 đầy đủ ở 120 s (≈ 5 giờ)
# Biến môi trường THREADS=8 để giới hạn số luồng.
set -euo pipefail
cd "$(dirname "$0")"
MODE="${1:-quick}"
ONLY="${2:-all}"
T=()
[[ -n "${THREADS:-}" ]] && T=(--threads "$THREADS")

if [[ "$MODE" == "full" ]]; then
  E1="--per-group 6 --time 120 --seeds 1,2"; E2="--files 30 --block-time 30"; E3="--files 20 --time 60"
  E4="--files 30 --time 120"; E5="--geo-files 1000 --files 20 --time 60"; BENCH="--files 1000 --time 120 --save"
  T1="--configs 18 --files 6 --time 60 --rungs 3"; T2="--files 30 --time 60 --ood"; T3C="--files 200 --time 120 --seeds 1,2,3"
  E6="--files 40 --ood 24 --time 120"
else
  E1="--per-group 3 --time 20"; E2="--files 8 --block-time 5"; E3="--files 6 --time 20"
  E4="--files 8 --time 30"; E5="--geo-files 200 --files 6 --time 20"; BENCH="--files 44 --time 20"
  T1="--configs 9 --files 4 --time 15 --rungs 2"; T2="--files 8 --time 20"; T3C="--files 40 --time 25 --seeds 1,2"
  E6="--files 8 --ood 8 --time 25"
fi
run() { echo; echo "════ $* ════"; node "$@" "${T[@]}"; }

if [[ "$ONLY" == "all" || "$ONLY" == "0" ]]; then
  run phase0_dataset/measure_dataset.mjs
fi
if [[ "$ONLY" == "all" || "$ONLY" == "1" ]]; then
  node phase1_foundation/test_checker.mjs
  run phase1_foundation/run_baseline.mjs
  run phase1_foundation/e1_full_vs_bkr.mjs $E1
fi
if [[ "$ONLY" == "all" || "$ONLY" == "2" ]]; then
  run phase2_pipeline/e2_docking.mjs $E2
  run phase2_pipeline/e3_config_sweep.mjs $E3
  run phase2_pipeline/e4_time_to_final.mjs $E4
  run phase2_pipeline/e5_simplify.mjs $E5
  # benchmark: chạy ở phase 4 trên đủ 1.000 file (BKR v1 và v2, 120 s), so cùng baseline 1.000 file
fi
if [[ "$ONLY" == "all" || "$ONLY" == "3" ]]; then
  node phase3_ai_controller/gen_ood.mjs
  run phase3_ai_controller/t1_tune.mjs $T1
  run phase3_ai_controller/t2_bandit.mjs $T2
  run phase3_ai_controller/t3_collect.mjs $T3C
  node phase3_ai_controller/t3_train.mjs
  run phase3_ai_controller/e6_ablation.mjs $E6
fi
if [[ "$ONLY" == "all" || "$ONLY" == "4" ]]; then
  # Phase 4 luôn đánh giá ở 120 s khi chạy full; quick chỉ chạy thử vài phút
  if [[ "$MODE" == "full" || -n "${P4FULL:-}" ]]; then ./phase4_bkr_v2/run_phase4.sh; else QUICK=1 ./phase4_bkr_v2/run_phase4.sh; fi
fi
node web/build.mjs
echo; echo "Xong. Báo cáo: results/*/*.md · Giao diện: web/nesting_lab.html"
