# T1 — Tối ưu tham số offline

Random search 9 cấu hình × 2 rung (successive halving, η = 3), 15 s/lượt, chỉ dùng file train.

| Rung | Cấu hình | File | Σ n | Σ t (s) | Lỗi |
|---|---|---|---|---|---|
| 0 | default | 4 | 74 | 55.21 | 0 |
| 0 | c1 | 4 | 75 | 55.21 | 0 |
| 0 | c2 | 4 | 75 | 55.21 | 0 |
| 0 | c3 | 4 | 77 | 55.21 | 0 |
| 0 | c4 | 4 | 79 | 55.21 | 0 |
| 0 | c5 | 4 | 77 | 55.21 | 0 |
| 0 | c6 | 4 | 76 | 55.21 | 0 |
| 0 | c7 | 4 | 76 | 55.21 | 0 |
| 0 | c8 | 4 | 77 | 55.2 | 0 |
| 1 | c4 | 8 | 139 | 110.42 | 0 |
| 1 | c8 | 8 | 135 | 110.42 | 0 |
| 1 | c5 | 8 | 136 | 110.43 | 0 |
| 1 | default | 8 | 131 | 110.42 | 0 |

**Tốt nhất:** c4 (Σn 139) so với default (Σn 131) ở rung cuối.

```json
{
 "algo": "bkr",
 "search": {
  "sepGlobal": 53,
  "sepLocal": 32,
  "weightGrow": 1.304,
  "shrinkInit": 0.0388,
  "continuousProb": 0.29,
  "localFine": 0.159
 },
 "maxK": 3,
 "blockFrac": 0.741,
 "refineSlice": 7.779,
 "simplify": 18
}
```

Dùng: `node solver_cli.mjs in.json out.json --params results/phase3/t1_best_params.json`