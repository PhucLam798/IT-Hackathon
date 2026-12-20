# Xếp rập cắt vải 2D — IT Hackathon 2026

Chương trình xếp **càng nhiều bộ rập càng tốt** lên một tấm vải 6000 × 1500 mm, trong tối đa 120 giây, kèm bộ thí nghiệm để đo xem ý tưởng có thật sự hiệu quả không, và một trang web để xem tận mắt.

> **Không cần cài gì ngoài Node.js ≥ 20.** Không có thư viện bên ngoài, không cần Python.
>
> **Demo trực tuyến:** https://phuclam798.github.io/IT-Hackathon/ (chọn một file mẫu, đặt 10–30 s rồi bấm **Chạy**).
>
> Hoặc chạy trên máy: mở file [`web/nesting_lab.html`](web/nesting_lab.html) bằng trình duyệt. Trang chạy hoàn toàn offline.

## Kết quả chính

Trên đủ **1.000 file** của ban tổ chức, giới hạn 120 giây, một luồng mỗi file, cùng tập cho cả hai phương án:

| | Đối chứng (hộp bao) | BKR |
|---|---|---|
| Tổng số bộ xếp được | 14.952 | **18.177** (+21,6%) |
| Tỉ lệ sử dụng vải, trung vị | 64,5% | **78,6%** |
| Hợp lệ theo checker độc lập | 1.000/1.000 | 1.000/1.000 |

![Đối chứng và BKR trên 1.000 file](visualize_results/figures/phase2_benchmark.png)

Chi tiết từng phase xem mục 5; số liệu thô nằm trong `results/`, hình trong `visualize_results/figures/`.

## Mục lục

1. [Bài toán là gì?](#1-bài-toán-là-gì)
2. [Ý tưởng giải](#2-ý-tưởng-giải-lát-gạch-thay-vì-đổ-cát)
3. [Hệ thống được cấu tạo như thế nào](#3-hệ-thống-được-cấu-tạo-như-thế-nào)
4. [Phần AI làm gì](#4-phần-ai-làm-gì-và-không-làm-gì)
5. [Từng phase: làm gì, làm thế nào, kết quả ra sao](#5-từng-phase-làm-gì-làm-thế-nào-kết-quả-ra-sao)
6. [Cách chạy thực nghiệm](#6-cách-chạy-thực-nghiệm)
7. [Trang web trực quan](#7-trang-web-trực-quan)
8. [Hạn chế và giả định](#8-hạn-chế-và-giả-định-cần-biết)
9. [Bản đồ thư mục](#9-bản-đồ-thư-mục)

---

## 1. Bài toán là gì?

Trong may mặc, một chiếc quần được cắt từ nhiều mảnh vải (thân trước, thân sau, cạp, túi…). Toàn bộ các mảnh của một sản phẩm gọi là **một bộ rập**. Xưởng may cắt nhiều bộ cùng lúc trên một tấm vải lớn, và muốn **xếp sao cho vải thừa ít nhất**. Việc xếp này gọi là *giác sơ đồ* (nesting).

Đề bài:

| Điều kiện | Giá trị |
|---|---|
| Khổ vải | 6000 × 1500 mm (cố định) |
| Mỗi file đề | một bộ rập: 6–16 loại mảnh, tổng 9–40 mảnh, mỗi mảnh là đa giác (có thể lõm, tới 96 đỉnh) |
| Được làm | xoay mảnh **góc bất kỳ**, đặt ở **vị trí bất kỳ** |
| Không được làm | **lật** mảnh (đối xứng gương); để hai mảnh cách nhau **dưới 1 mm** |
| Phải đủ bộ | mỗi bộ tính điểm phải có đủ mọi loại mảnh, đúng số lượng |
| Giới hạn thời gian | 120 giây; quá giờ hoặc nghiệm sai thì coi như xếp được 0 bộ |
| Điểm | vải thừa **WA = 6000 × 1500 − n × (diện tích một bộ)**, càng nhỏ càng tốt, tức là n càng lớn càng tốt. Nếu hai đội bằng nhau thì chạy nhanh hơn thắng |

Dữ liệu huấn luyện nằm ở thư mục `train/` (1.000 file `set_000000.json` … `set_000999.json`).

**Vì sao khó?**

- Mảnh có hình cong, có chỗ lõm, xoay tự do. Xếp theo hình chữ nhật bao quanh mảnh sẽ mất khoảng 28% diện tích ngay từ đầu.
- Mỗi tấm chứa tới **150–1.200 mảnh** (trung vị ~410). Các bài báo nghiên cứu thường chỉ xếp vài chục đến 100 mảnh, và chạy hàng phút.
- Mỗi bộ chiếm 2–15% tấm vải, nên số bộ n chỉ vài chục. Thêm được 1 bộ là một bước nhảy lớn.
- Chỉ một cặp mảnh cách nhau 0,99 mm là cả bộ đó bị loại.

---

## 2. Ý tưởng giải: lát gạch thay vì đổ cát

Cách làm trực tiếp là "thả 400 mảnh lên tấm vải rồi dịch dần cho khít". Cách này chậm và khó hội tụ trong 120 giây. Ý tưởng của dự án chia làm ba bước:

1. **Đóng gạch.** Xếp thật khít **k bộ** (k = 1, 2, 3, 4…) vào một dải cao 1500 mm cho đến khi dải ngắn nhất có thể. Mỗi dải như vậy gọi là một **khối**, chỉ có 12–48 mảnh, vừa sức thuật toán tối ưu.
2. **Lát gạch.** Biết chiều dài từng khối rồi, chọn tổ hợp khối sao cho tổng dài ≤ 6000 mm và tổng số bộ lớn nhất. Đây là **bài toán ba lô (knapsack)**, giải chính xác dưới 1 ms.
3. **Nhét thêm.** Thử thả thêm một bộ vào chỗ vải còn thừa, cho các mảnh gần đó dịch ra nhường chỗ.

Tên viết tắt của phương pháp này là **BKR** (Block–Knapsack–Refine).

### Ví dụ thật: file `set_000000.json`

Mỗi bộ có 12 mảnh. Hình dưới là **kết quả thật** do chương trình sinh ra (30 giây, 4 luồng).

**Bước 1. Bốn khối k = 1, 2, 3, 4.** Màu là bộ; các mảnh của nhiều bộ trộn tự do trong khối. Khối càng lớn thì càng khít (69,7% → 84,0%), vì có nhiều mảnh để lồng vào nhau.

![Bốn khối k=1..4](docs/images/blocks.svg)

**Bước 2. Lát gạch.** Dùng một cỡ khối thì chỉ được 24–28 bộ, vì lần nào cũng thừa một đoạn không đủ cho khối kế tiếp. Knapsack tìm ra **7 khối 4 bộ + 1 khối 2 bộ = 30 bộ**: khối 2 bộ (408 mm) vừa khít phần thừa 416 mm.

![Knapsack](docs/images/knapsack.svg)

**Kết quả.** Baseline (xếp theo hình chữ nhật bao) được 25 bộ, còn BKR được 30 bộ với cùng một tấm vải:

![Baseline 25 bộ](docs/images/layout_baseline.svg)

![BKR 30 bộ](docs/images/layout_bkr.svg)

Nhãn trên đầu là cỡ khối; chữ R nghĩa là khối được xoay 180°. Phép xoay này hợp lệ vì không phải lật.

> **Tại sao mảnh của một bộ nằm rải rác?** Đề không yêu cầu mảnh cùng bộ phải nằm gần nhau, chỉ yêu cầu đủ loại và đủ số lượng. Nhờ vậy chương trình xếp mảnh tự do cho khít, rồi mới đánh số bộ ở bước cuối.

---

## 3. Hệ thống được cấu tạo như thế nào

### 3.1. Luồng xử lý một file đề

```mermaid
flowchart TD
    IN([File đề .json<br/>6–16 loại mảnh, 9–40 mảnh/bộ]) --> S0
    S0["<b>Bước 0 · Cận và nghiệm sàn</b><br/>Tính n tối đa theo diện tích<br/>Chạy baseline (0,01 s) → luôn có nghiệm"]
    S0 --> S1
    S1["<b>Bước 1 · Thư viện khối</b><br/>Mỗi k = 1..K một luồng riêng<br/>Xếp k bộ vào dải 1500 mm, cực tiểu chiều dài"]
    S1 --> S2
    S2["<b>Bước 2 · Ghép khít</b><br/>Hai khối liền kề lồng răng cưa vào nhau<br/>Thử xoay cả khối 180°"]
    S2 --> S3
    S3["<b>Bước 3 · Knapsack</b><br/>Chọn tổ hợp khối: tổng dài ≤ 6000 mm,<br/>tổng số bộ lớn nhất"]
    S3 --> S4
    S4["<b>Bước 4 · Refine</b><br/>Thử nhét thêm bộ n+1<br/>chỉ cho mảnh ở cuối tấm dịch chuyển"]
    S4 --> S5{"<b>Bước 5 · Dừng?</b><br/>đạt n tối đa · hết tiến triển ·<br/>hết giờ (dừng cứng ở 92%)"}
    S5 -- chưa --> S4
    S5 -- rồi --> S6
    S6["<b>Bước 6 · Hậu kiểm và xuất</b><br/>Checker độc lập kiểm mọi cặp mảnh<br/>In tọa độ 9 chữ số thập phân"]
    S6 --> OUT([File nghiệm .json])

    AI1["<b>T1</b> Bộ tham số tối ưu<br/>(chọn trước, offline)"] -.-> S1
    AI2["<b>T2</b> Bandit<br/>chọn khối k nào chạy tiếp"] -.-> S1
    AI3["<b>T3</b> Mô hình dừng sớm<br/>còn đạt n+1 không?"] -.-> S5

    classDef ai fill:#fdeee6,stroke:#f47230,stroke-dasharray:4 3,color:#7a3410;
    class AI1,AI2,AI3 ai;
```

**Chương trình luôn có một nghiệm hợp lệ để nộp** (nguyên tắc *anytime*): nghiệm baseline có từ giây 0,01, nghiệm knapsack có sau vài giây. Các bước sau chỉ thay nghiệm khi tốt hơn và vẫn hợp lệ. Hết giờ lúc nào cũng có kết quả.

### 3.2. Các lớp mã nguồn

```mermaid
flowchart TB
    subgraph APP["Lớp ứng dụng · những thứ bạn chạy trực tiếp"]
        CLI["solver_cli.mjs<br/>giải một file"]
        WEB["web/nesting_lab.html<br/>giao diện trực quan"]
        PH["phase0…phase3/*.mjs<br/>các thí nghiệm"]
        RUN["run_all.sh<br/>chạy tất cả"]
    end
    subgraph COM["common/ · tiện ích dùng chung"]
        POOL["pool.mjs · worker.mjs<br/>chạy song song nhiều luồng"]
        UTIL["util.mjs<br/>chọn file, chia train/val,<br/>thống kê, ghi báo cáo"]
        EXP["experiment.mjs<br/>chạy lưới cấu hình × file"]
    end
    subgraph CORE["core/ · engine, dùng chung cho Node và trình duyệt"]
        direction LR
        GEO["geometry · simplify<br/>hình học, khoảng cách ≥ 1 mm,<br/>rút gọn đa giác"]
        LAY["problem · layout<br/>đọc đề, lưới không gian,<br/>phát hiện va chạm"]
        SEA["search<br/>xếp tham lam (LBF),<br/>gỡ chồng lấn (GLS)"]
        BLK["blocks<br/>ghép khít, knapsack,<br/>lắp tấm, refine"]
        SOL["solver · controller<br/>pipeline, bandit, mô hình dừng"]
        CHK["baseline · io · checker<br/>nghiệm sàn, xuất file, kiểm tra độc lập"]
    end
    APP --> COM --> CORE
    WEB --> CORE
    CLI --> CORE
```

Điểm đáng chú ý: **cùng một engine `core/` chạy được cả trong Node (dòng lệnh) lẫn trình duyệt (trang web)**, nên kết quả trên web giống hệt kết quả dòng lệnh. Nhờ đó mọi con số trong báo cáo kiểm chứng được bằng mắt.

### 3.3. Hai công cụ cốt lõi cần hiểu

**GLS (Guided Local Search): gỡ chồng lấn.** Để xếp một khối, chương trình cho phép các mảnh *tạm thời chồng lên nhau*. Sau đó lặp lại: chọn một mảnh đang chồng, thử nhiều vị trí và góc xoay xung quanh, chọn chỗ ít chồng nhất. Cặp mảnh nào bị kẹt mãi thì bị "phạt nặng hơn", buộc thuật toán ưu tiên gỡ cặp đó. Khi tổng chồng lấn về 0 thì dải được rút ngắn một chút và lặp lại.

**Checker (bộ kiểm tra độc lập).** Mã trong `core/checker.js` không dùng lại logic tìm kiếm, va chạm xấp xỉ hay lưới không gian của solver. Nó chỉ dùng chung hàm tính khoảng cách đa giác chính xác (`polyDistance`), và hàm này đã được đối chiếu với đường kiểm tra nhanh của solver trên 20.000 cặp ngẫu nhiên. Checker đọc file nghiệm đã in ra, tính lại tọa độ từ đỉnh gốc rồi kiểm tra: đủ bộ, nằm trong khổ vải, mọi cặp mảnh cách nhau ≥ 1 mm. Khi tìm kiếm, solver dùng khe 1,001 mm để chừa biên an toàn.

---

## 4. Phần AI làm gì (và không làm gì)

AI chỉ làm ba việc **điều phối**. Nó **không** đặt mảnh nào, vì (a) trong 1.000 file có 11.593/11.593 hình mảnh khác nhau, (b) dữ liệu thi có thể khác dữ liệu train, (c) một lỗi nhỏ về khe là mất cả bộ. Mỗi tầng AI đều có phương án dự phòng bằng quy tắc thường, và chỉ được giữ nếu thắng quy tắc đó theo đúng luật chấm.

```mermaid
flowchart LR
    subgraph OFF["Trước khi chạy (offline)"]
        T1["<b>T1 · Chỉnh tham số</b><br/>Thử nhiều bộ tham số trên file train,<br/>giữ bộ tốt nhất (successive halving)<br/><i>phase3/t1_tune.mjs</i>"]
    end
    subgraph ON["Trong khi chạy (online)"]
        T2["<b>T2 · Bandit UCB1</b><br/>Nên đầu tư thời gian cho khối k nào?<br/>Học ngay trên file đang giải<br/><i>core/controller.js</i>"]
        T3["<b>T3 · Mô hình dừng sớm</b><br/>Cây tăng cường (GBDT) dự đoán<br/>xác suất đạt thêm 1 bộ → dừng sớm<br/><i>phase3/t3_train.mjs</i>"]
    end
    T1 --> SOLVER[["Solver BKR"]]
    T2 --> SOLVER
    T3 --> SOLVER
```

| Tầng | Câu hỏi nó trả lời | Cách làm | Rủi ro |
|---|---|---|---|
| **T1** | Bộ tham số nào tốt nhất (số cỡ khối, chia thời gian, số đỉnh khi rút gọn…)? | Thử 9 bộ, giữ 1/3 tốt nhất, cho chạy lại trên nhiều file hơn. Kết quả lưu vào một file JSON | Thấp: chỉ tốn thời gian trước khi chạy |
| **T2** | Mỗi khối k như một "máy đánh bạc"; kéo cần nào tiếp? | UCB1: ưu tiên khối đang co nhanh, thỉnh thoảng thử lại khối khác. Phần thưởng là % chiều dài giảm mỗi giây | Thấp: học ngay trên bài đang giải nên không bị lệch phân phối |
| **T3** | Còn đáng cố thêm 1 bộ không, hay dừng luôn để nhanh hơn? | GBDT với 17 đặc trưng về *tiến trình* (n hiện tại, tỉ lệ sử dụng, phần thừa, số lần refine thất bại…), không dùng hình dạng. Chỉ dừng khi tỉ lệ dừng nhầm ≤ 1% | Trung bình: cần nhiều dữ liệu; hiện **chưa đủ nhãn** (xem mục 8) |

---

## 5. Từng phase: làm gì, làm thế nào, kết quả ra sao

Dự án chia thành 6 phase (0–5), mỗi phase là một thư mục trả lời một nhóm câu hỏi. Phase 0–3 chạy **cấu hình nhanh** (15–30 giây mỗi file, 1 luồng mỗi lần chạy). Phase 4 chạy ở **ngân sách thi đấu 120 giây** trên đủ 1.000 file, cùng tập cho đối chứng và BKR. Báo cáo đầy đủ nằm trong `results/phase*/`, hình vẽ nằm trong `visualize_results/figures/`.

| Phase | Câu hỏi | Kết quả then chốt |
|---|---|---|
| 0 | Bài toán lớn cỡ nào? | Trung vị 411 mảnh/tấm, 72% lấp hộp bao → phải chia khối |
| 1 | Checker và baseline ra sao, BKR có hơn GLS toàn tấm? | Checker 15/15; baseline 64,5%; BKR ≥ GLS (91 so với 85 ở nhóm lớn) |
| 2 | Từng chi tiết pipeline có đáng không? | Giữ ghép khít, K = 2, rút gọn 18 đỉnh; dừng sớm theo quy tắc còn dừng nhầm |
| 3 | Từng tầng AI có đáng giữ không? | T1 139/133, T2 111/106; T3 chưa có nhãn dương |
| 4 | BKR chỉnh lại có tốt hơn đối chứng ở ngân sách 120 s, trên đủ 1.000 file? | 1.000 file: đối chứng 14.952 bộ, **BKR 18.177 bộ (+21,6%)**, 1.000/1.000 hợp lệ |
| 5 | AI huấn luyện lại trên dữ liệu OOD mở rộng, kèm cơ chế dự phòng, có đáng thay bản chính không? | Chưa: giữ bản chính phase 4. Bản AI mới hơn 7 bộ trên 200 file nhưng kết quả đổi dấu giữa hai lần chạy (xem Phase 5) |

```mermaid
flowchart LR
    P0["<b>Phase 0</b><br/>Hiểu dữ liệu"] --> P1["<b>Phase 1</b><br/>Nền tảng + E1<br/>chốt kiến trúc"] --> P2["<b>Phase 2</b><br/>Pipeline<br/>E2–E5"] --> P3["<b>Phase 3</b><br/>AI điều phối<br/>T1–T3, E6"] --> P4["<b>Phase 4</b><br/>BKR v2, E7<br/>benchmark 1.000 file"]
```

### Phase 0 · Đo dữ liệu — `phase0_dataset/`

**Câu hỏi:** bài toán lớn cỡ nào? Cần chia khối cỡ nào?

**Làm thế nào:** đọc cả 1.000 file, tính diện tích, số đỉnh, tỉ lệ lấp của hình chữ nhật bao và của bao lồi, bề rộng mảnh hẹp nhất, độ phình khi rút gọn đa giác.

**Kết quả:**

| Chỉ số | Trung vị | Ý nghĩa |
|---|---|---|
| Số mảnh mỗi bộ | 25 | một khối 4 bộ có khoảng 100 mảnh |
| Cận trên số bộ n theo diện tích | 21 (6–44) | số bộ chỉ vài chục, mỗi bộ rất "đắt" |
| Số mảnh trên tấm ở mức sử dụng 85% | 411 (152–1.224) | quá lớn để tối ưu một lần → phải chia khối |
| Tỉ lệ lấp hình chữ nhật bao | 72% | xếp theo hộp bao thì mất ≥ 28% ngay |
| Mảnh hẹp nhất | 3,9 mm | không thể dùng ảnh raster 1 mm/pixel |
| Rút gọn đa giác bao trùm ≤ 18 đỉnh | +0,36% diện tích | rẻ; Douglas–Peucker + phồng biên tốn 2,3% |

### Phase 1 · Nền tảng và E1 — `phase1_foundation/`

**Câu hỏi:** (1) Checker có đáng tin không? (2) Baseline đạt bao nhiêu? (3) **Kiến trúc BKR có thật sự hơn cách thả cả tấm không?**

**Làm thế nào:**
- `test_checker.mjs`: 15 ca kiểm thử có chủ đích, ví dụ khe 0,9999 mm phải bị bắt, mảnh lồng trong chỗ lõm, thiếu mảnh, ra ngoài khổ…
- `run_baseline.mjs`: baseline xếp hộp bao theo kệ, chạy cả 1.000 file.
- `e1_full_vs_bkr.mjs`: **E1**, so BKR với "GLS toàn tấm" (thả tất cả lên tấm rồi gỡ chồng) trên 3 nhóm quy mô, chấm theo luật thi (bằng n thì ai chạy nhanh hơn thắng).

**Kết quả:**
- Checker: **15/15 đạt**, và khớp 100% với hàm tính khoảng cách chính xác trên 20.000 cặp đa giác ngẫu nhiên.
- Baseline: Σn = 14.952 trên 1.000 file, tỉ lệ sử dụng trung vị **64,5%**, 100% hợp lệ.
- **E1:**

| Quy mô | GLS toàn tấm | **BKR** |
|---|---|---|
| ~150 mảnh | 19 | 20 |
| ~400 mảnh | 35 | 36 |
| ~1.200 mảnh | 85 | **91** |

→ BKR thắng ở bài lớn, hòa ở bài nhỏ. **Chốt kiến trúc BKR.**

### Phase 2 · Pipeline đầy đủ — `phase2_pipeline/`

**Câu hỏi:** từng chi tiết của pipeline có đáng không, và nên cấu hình thế nào?

| Thí nghiệm | Đo cái gì | Kết quả | Quyết định |
|---|---|---|---|
| **E2** `e2_docking.mjs` | Ghép khít khối và xoay khối 180° tiết kiệm bao nhiêu mm | 1,18 mm mỗi mối (tịnh tiến), 3,04 mm (kèm xoay). Chỉ 1/8 file tăng n (160 → 161) | Giữ (rẻ, 10–40 ms) nhưng không phải nguồn tăng n chính |
| **E3** `e3_config_sweep.mjs` | Dùng tối đa K cỡ khối nào? Bao nhiêu % thời gian cho bước 1? | Tốt nhất K = 2, 55% thời gian (Σn 113); K = 8, 35% chỉ được 107 | Ít cỡ khối nhưng xếp kỹ hơn nhiều cỡ khối xếp vội |
| **E4** `e4_time_to_final.mjs` | Dừng sớm tiết kiệm bao nhiêu thời gian, dừng nhầm bao nhiêu | Giảm 49,6% thời gian (27,6 → 13,9 s), nhưng dừng nhầm 2/8 lượt (mất 2 bộ) | Cần ngưỡng an toàn hơn (T3 sinh ra để làm việc này) |
| **E5** `e5_simplify.mjs` | Rút gọn đa giác có làm tăng n không (không chỉ tăng tốc) | Bao trùm ≤ 18 đỉnh: va chạm nhanh gấp 2,3 lần (0,82 → 0,35 µs/cặp), Σn 106 so với 105 của đa giác gốc | Dùng rút gọn 18 đỉnh |
| **Benchmark** `benchmark.mjs` | Đối chứng và BKR trên cùng tập file | Chạy đủ 1.000 file ở phase 4 | Xem Phase 4 |

### Phase 3 · Tầng AI điều phối — `phase3_ai_controller/`

**Câu hỏi:** mỗi tầng AI có đáng giữ không, kể cả khi dữ liệu thi khác dữ liệu train (OOD)?

**Làm thế nào:**
- `gen_ood.mjs`: sinh 24 file "lạ" gồm hình tròn, đa giác lõm 256 đỉnh, bộ 30 loại, hỗn hợp (dữ liệu train không có những thứ này, nhưng test có thể có).
- `t1_tune.mjs`, `t2_bandit.mjs`: huấn luyện và so sánh T1, T2.
- `t3_collect.mjs` → `t3_train.mjs`: thu quỹ đạo chạy rồi huấn luyện mô hình dừng sớm.
- `e6_ablation.mjs`: **E6**, so lần lượt Quy tắc → +T1 → +T1+T2 (→ +T3) trên cả tập validation và tập OOD.

**Kết quả:**

| Tầng | Kết quả | Quyết định |
|---|---|---|
| **T1** | Σn 139 so với 133 của tham số mặc định. Bộ tốt nhất: K = 3, 74% thời gian cho khối, rút gọn 18 đỉnh (khớp hướng của E3 và E5) | Giữ |
| **T2** | Σn 111 so với 106 của quy tắc chia đều; thắng 5 file, thua 0 file | Giữ |
| **T3** | 95 điểm dữ liệu nhưng chỉ **2 nhãn dương**, AUC kiểm định 0,67, ngưỡng an toàn không cho dừng sớm lượt nào (xem mục 8) | Chưa bật |
| **E6** | Validation: 109 → 114 (+T1) → 113 (+T2) → 114 (+T3). OOD: 83 → 83 → 81 → 82. **0 lỗi khe, 0 lần quá giờ**, kể cả hình tròn và 256 đỉnh | T1 giữ; T2 chưa tăng ở E6 (25 s) |

> **Lưu ý về nhiễu:** solver cắt thời gian theo đồng hồ thật nên hai lần chạy cùng seed có thể lệch vài bộ. Chạy lại E6 thì phần tăng của T1 dao động từ +2 đến +7. Chênh lệch 1–3 bộ chưa đủ để kết luận chắc.

### Phase 4 · BKR chỉnh lại và đánh giá ở 120 giây — `phase4_bkr_v2/`

**Câu hỏi:** sau khi chỉnh kiến trúc (tối ưu biên khối, T1 chọn cấu hình theo từng mẫu, T2 contextual bandit, AI-guided Destroy & Repair), BKR hơn phương pháp đối chứng bao nhiêu khi chạy đủ 120 giây trên **cùng một tập 1.000 file**?

**Làm thế nào:** xem [`phase4_bkr_v2/README.md`](phase4_bkr_v2/README.md). `t1_portfolio.mjs` học bộ chọn cấu hình kNN; `benchmark.mjs` chạy BKR trên đủ 1.000 file (120 s, 1 luồng mỗi file); `e7_ablation.mjs` bật từng cải tiến trên 40 file validation + 24 file OOD; `e1_scale.mjs` so GLS toàn tấm với BKR ở 120 s. Toàn bộ là JavaScript.

![Kiến trúc BKR](visualize_results/figures/architecture_v2.png)

**Kết quả (1.000 file, 120 s, cùng tập):**

| | Đối chứng (hộp bao) | BKR |
|---|---|---|
| Σ số bộ (cận trên 22.126) | 14.952 (67,6%) | **18.177** (82,2%) |
| Tỉ lệ sử dụng vải, trung vị | 64,5% | 78,6% |
| Hợp lệ theo checker | 1.000/1.000 | 1.000/1.000 |
| Quá 120 s | 0 | 0 |

![Đối chứng và BKR trên 1.000 file](visualize_results/figures/phase2_benchmark.png)

- BKR thắng đối chứng ở **999/1.000** file (hoà 1), tăng 21,6%.
- **E7** (Σn so với quy tắc): validation +3,0% với T1 theo từng mẫu, nhưng **OOD −3,0%**. T2 contextual và tinh chỉnh mới không tăng thêm đáng kể. Rút ngắn mối ghép thành công 21/44 lượt nhưng chỉ rút vài mm; Destroy & Repair ở cửa sổ thành công 0/210 lượt.
- **T1 theo từng mẫu** (88 file train, 60 s): kNN Σn 1.515, luôn dùng cấu hình chung tốt nhất 1.518, oracle 1.527 → bộ chọn chưa vượt cấu hình chung.
- **E1 ở 120 s** (30 file): BKR 94/165/307 bộ so với 85/150/279 của GLS toàn tấm (≈ +10%), thắng 29/30.

![E7](visualize_results/figures/phase4_e7_ablation.png)
![E1 ở 120 s](visualize_results/figures/phase4_e1_scale.png)

**Quyết định:** phân rã khối là nguồn tăng chính. T1 theo từng mẫu cần cơ chế phát hiện dữ liệu OOD rồi quay về cấu hình chung. Destroy & Repair chưa có tác dụng vì mỗi bộ thêm cần giải phóng ~160 mm chiều dài.


### Phase 5 · Mở rộng OOD, huấn luyện lại AI, so sánh ghép cặp — `phase5_extension/`

**Câu hỏi:** nếu bổ sung dữ liệu ngoài phân phối và huấn luyện lại T1–T3 kèm cơ chế dự phòng (quay về cấu hình chung khi mẫu quá khác dữ liệu học), có nên thay bản chính của phase 4 không?

**Làm thế nào:**
- Thêm 36 mẫu OOD (`data/ood_ext/`): các họ hình tự sinh (hạt giống 57193), dữ liệu ESICUP (CC0-1.0) và Shirts của OR-Datasets (MIT). Nguồn, giấy phép và hệ số tỉ lệ ghi trong `data/ood_ext/manifest.json`. Đây là dữ liệu nghiên cứu, chưa xác nhận quy định cuộc thi.
- Thu 264 lượt chạy mới ở 60 s và 160 lượt ở 120 s, huấn luyện lại T1 (rừng ngẫu nhiên), T2 (khởi tạo LinUCB từ 991 lượt chọn), T3.
- So sánh ghép cặp ở 120 s trên 200 file không trùng tập học T1: **A** = BKR theo quy tắc mặc định, **B** = bộ tham số chính thức của phase 4, **C** = AI mới kèm dự phòng, **D** = C khi tắt dự phòng. Tổng 1.240 lượt, đều hợp lệ, thời gian chạy lớn nhất 110,6 s.
- Kiểm toán độc lập tính lại diện tích từ tọa độ và phát hiện một dòng log lỗi (disks3, K4). Dòng này bị cách ly, đo lại, rồi huấn luyện lại mô hình (C′).

**Kết quả (200 file, lần chạy 1):**

| | A | B (chính thức) | C |
|---|---|---|---|
| Σ số bộ | 3.586 | 3.673 | 3.680 |
| Tỉ lệ sử dụng vải, trung vị | 76,6% | 78,6% | 78,8% |
| Hợp lệ | 200 | 200 | 200 |

![Tổng số bộ của A, B, C](visualize_results/figures/phase5_sets.png)
![C thắng, hòa, thua so với A và B](visualize_results/figures/phase5_pairs.png)

**Quyết định:** **giữ B làm bản chính** (18.177 bộ trên 1.000 file). C hơn B 7 bộ ở lần chạy 1, nhưng trên 40 file chung chênh lệch đổi dấu giữa hai lần chạy, C chưa được đo trên đủ 1.000 file, và trên 6 mẫu kiểm tra mới C chỉ bằng A (66 bộ). T3 vẫn tắt vì chỉ có 11 nhãn dương trong 734 điểm. Cơ chế dự phòng giảm WA trên mẫu gốc nhưng làm tăng WA trên OOD kiểm định, nên chưa có bằng chứng nó bảo vệ điểm số ổn định. Cách đọc từng tệp kết quả: [`results/phase5_extension/NOTES.md`](results/phase5_extension/NOTES.md); nhật ký các bước: [`results/PROGRESS_ext.md`](results/PROGRESS_ext.md).

Chạy lại kiểm toán (không cần chạy lại benchmark): `python3 phase5_extension/audit.py`. Chạy lại toàn bộ benchmark mất khoảng 4 giờ (`node phase5_extension/bench.mjs`).

---

## 6. Cách chạy thực nghiệm

### Yêu cầu

- Node.js ≥ 20 (đã thử với Node 24), Linux/macOS/WSL.
- Chạy `node --version` để kiểm tra. Không cần `npm install`.

### Giải một file đề

```bash
node solver_cli.mjs train/set_000000.json out.json --time 30 --threads 4
```

Chương trình in tiến trình, và cuối cùng một dòng tóm tắt dạng:

```
n = 30 / n_max 35 · sử dụng 83.64% · WA = 1472150.674 mm² · checker: HỢP LỆ (khe nhỏ nhất 1.001449 mm) · 27.67 s
```

| Tùy chọn | Ý nghĩa | Mặc định |
|---|---|---|
| `--time N` | ngân sách thời gian (giây). Thi thật dùng 120 | 120 |
| `--threads N` | số luồng cho bước thư viện khối | số nhân CPU |
| `--algo bkr\|full\|baseline` | thuật toán: BKR, GLS toàn tấm, hoặc baseline | `bkr` |
| `--controller rule\|bandit` | chia thời gian bằng quy tắc hay bandit T2 | `rule` |
| `--params file.json` | nạp tham số đã tối ưu, ví dụ `results/phase3/t1_best_params.json` | — |
| `--stop-model file.json` | nạp mô hình dừng sớm T3 | — |
| `--seed N` | hạt giống ngẫu nhiên | 1 |

Mã thoát là 0 nếu nghiệm hợp lệ, 2 nếu checker phát hiện lỗi.

### Chạy toàn bộ thí nghiệm

```bash
./run_all.sh              # cấu hình quick: ~18 phút trên máy 12 luồng
./run_all.sh quick 2      # chỉ chạy phase 2 (đổi số để chọn phase khác)
./run_all.sh full         # phase 0–3 ở cấu hình đầy đủ. Mất nhiều giờ, nên chạy qua đêm
P4FULL=1 ./run_all.sh    # thêm phase 4 đủ: 1.000 file × 120 s × 2 bản + E7 + E1 mở rộng, ≈ 8 giờ
./phase4_bkr_v2/run_phase4.sh   # chỉ chạy phase 4
THREADS=6 ./run_all.sh    # giới hạn số luồng
```

Kết quả được ghi vào `results/phase*/` dưới 3 dạng: `.md` (đọc), `.json` và `.csv` (xử lý tiếp).

### Chạy từng thí nghiệm riêng lẻ

Mỗi script nhận tham số riêng (`--files` số file, `--time` giây mỗi file, `--seeds`, …). Xem `README.md` trong từng thư mục phase, hoặc chạy thử:

```bash
node phase0_dataset/measure_dataset.mjs                         # Phase 0
node phase1_foundation/test_checker.mjs                         # Phase 1: kiểm thử checker
node phase1_foundation/e1_full_vs_bkr.mjs --per-group 3 --time 20
node phase2_pipeline/benchmark.mjs --files 44 --time 20
node phase3_ai_controller/gen_ood.mjs && node phase3_ai_controller/e6_ablation.mjs --files 8 --ood 8 --time 25
```

### Dựng lại trang web

Chỉ cần làm khi bạn sửa `core/` hoặc `web/template.html`:

```bash
node web/build.mjs        # gộp engine + giao diện + file mẫu thành web/nesting_lab.html
```

> **`web/template.html` chỉ là file khung, đừng mở trực tiếp.** Hãy mở `web/nesting_lab.html`.

---

## 7. Trang web trực quan

Mở [`web/nesting_lab.html`](web/nesting_lab.html), chạy hoàn toàn offline, không cần máy chủ. Trang có:

- **Chạy thuật toán** (BKR, GLS toàn tấm, baseline) ngay trên trình duyệt, song song bằng Web Worker.
- **Theo dõi từng bước pipeline**: thư viện khối, chuỗi knapsack, biểu đồ n theo thời gian.
- **Kiểm tra tự động**: checker tô đỏ những chỗ vi phạm khe.
- **So sánh 3 thuật toán**, xếp hạng đúng luật thi (WA trước, bằng thì nhanh hơn thắng).
- **Chạy hàng loạt** nhiều file và xuất CSV.
- **Kiểm tra một file nghiệm bất kỳ** (kể cả nghiệm không do chương trình này sinh ra).
- Xuất nghiệm ra JSON.

Bốn file mẫu từ `train/` và ba file OOD (hình tròn, 256 đỉnh, 30 loại) đã được nhúng sẵn. Bạn cũng có thể kéo thả file đề của riêng mình vào.

---

## 8. Hạn chế và giả định cần biết

**Hạn chế đã đo được:**

- **Mật độ còn thấp.** Engine viết bằng JavaScript đạt khoảng 72–84% tỉ lệ sử dụng vải ở ngân sách ngắn, và mật độ còn tăng thêm theo thời gian chạy. Số liệu phản ánh engine hiện tại, chưa phải trần của kiến trúc. Hướng cải thiện hiện tại là tối ưu tiếp bản JavaScript (đã quyết định không chuyển sang Rust/C++).
- **Bước refine gần như chưa thêm được bộ nào**, kể cả tinh chỉnh mới (Destroy & Repair 0/210 lượt ở cửa sổ). Muốn thêm một bộ cần giải phóng khoảng 160 mm chiều dài, trong khi tối ưu biên chỉ rút được vài mm.
- **Cải tiến ở phase 4 còn nhỏ và chưa ổn định:** T1 theo từng mẫu giảm 3,0% trên OOD (E7), T2 contextual và tinh chỉnh mới không tăng thêm đáng kể.
- **T3 chưa huấn luyện được.** Chỉ có 2/95 điểm dữ liệu có nhãn "đạt được n+1" nên ngưỡng an toàn không cho dừng sớm; T3 được giữ trong mã nhưng không bật ở BKR v2.
- **Kết quả dao động.** Xem lưu ý ở Phase 3. Cần nhiều file và nhiều seed hơn trước khi kết luận về chênh lệch nhỏ.
- **Benchmark đủ 1.000 file nhưng chỉ 1 luồng, 1 seed.** Chưa lặp lại nhiều seed, nên các chênh lệch nhỏ (dưới vài %) chưa kiểm chứng.

**Giả định cần xác nhận với ban tổ chức:**

- **Định dạng file nghiệm** do dự án tự đặt: `{L, W, n, WA, placements:[{set_id, id, rotation, x, y, vertices}]}`, với `rotation` là độ, ngược chiều kim đồng hồ quanh gốc tọa độ của đỉnh gốc, và tọa độ in 9 chữ số thập phân. Nếu ban tổ chức công bố định dạng khác, chỉ cần sửa `core/io.js`.
- **Hình tròn** (mảnh có trường `radius`) được thay bằng đa giác ngoại tiếp 64 cạnh. Cách này an toàn về khe nhưng tính dư khoảng 0,16% diện tích.
- **Cách đo thời gian** của ban tổ chức chưa công bố, nên dự án coi cả thời gian khởi động chương trình là bị tính.

---

## 9. Bản đồ thư mục

```
.
├── README.md                    file này
├── HUONG_DAN_THUC_NGHIEM.md     hướng dẫn thực nghiệm chi tiết hơn
├── solver_cli.mjs               solver dòng lệnh
├── run_all.sh                   chạy mọi thí nghiệm
├── train/                       1.000 file đề (dữ liệu của ban tổ chức)
├── data/ood/                    24 file đề "lạ" tự sinh (hình tròn, 256 đỉnh, 30 loại…)
├── data/ood_ext/                36 mẫu OOD bổ sung của phase 5 (kèm manifest.json: nguồn, giấy phép)
├── core/                        engine dùng chung cho Node và trình duyệt
│   ├── geometry.js, simplify.js     hình học, khoảng cách, rút gọn đa giác
│   ├── problem.js, layout.js        đọc đề, lưới không gian, phát hiện va chạm
│   ├── search.js                    xếp tham lam (LBF), gỡ chồng lấn (GLS)
│   ├── blocks.js, improve.js        ghép khít, knapsack, lắp tấm, refine; tối ưu biên, Destroy & Repair
│   ├── solver.js, controller.js     pipeline BKR, bandit T2, mô hình dừng T3
│   └── baseline.js, io.js, checker.js   nghiệm sàn, xuất file, kiểm tra độc lập
├── common/                      chạy song song, chọn file, ghi báo cáo
├── phase0_dataset/              Phase 0: đo dữ liệu
├── phase1_foundation/           Phase 1: checker, baseline, E1
├── phase2_pipeline/             Phase 2: E2–E5, benchmark
├── phase3_ai_controller/        Phase 3: OOD, T1–T3, E6
├── phase4_bkr_v2/               Phase 4: BKR chỉnh lại, benchmark 1.000 file, E7, E1 mở rộng
├── phase5_extension/            Phase 5: OOD mở rộng, huấn luyện lại AI, so sánh ghép cặp A/B/C/D, kiểm toán
├── visualize_results/           vẽ hình từ results/ (matplotlib), hình ở figures/
├── web/                         trang trực quan (template.html → nesting_lab.html)
├── results/                     báo cáo .md/.json/.csv do các script sinh ra
├── docs/images/                 hình minh hoạ trong README này
├── tong_quan_it_hackathon_2026_v2.html   báo cáo phân tích 9 phương án
├── tong_quan_it_hackathon_2026_v3.html   giải thích ý tưởng kèm kết quả thực nghiệm
└── thuyet_minh_de_tai.html      thuyết minh đề tài (mẫu B1–B6)
```

### Tài liệu tham khảo chính

- Egeblad, Nielsen, Odgaard (2007). *Fast neighborhood search for two- and three-dimensional nesting problems.* EJOR 183(3).
- Umetani và cộng sự (2009). *Solving the irregular strip packing problem via guided local search for overlap minimization.* ITOR 16(6).
- Imamichi, Yagiura, Nagamochi (2009). *An iterated local search algorithm based on nonlinear programming for the irregular strip packing problem.* Discrete Optimization 6(4).
- Gardeyn, Vanden Berghe, Wauters (2025). *jagua-rs* (arXiv:2508.08341) và *sparrow* (arXiv:2509.13329).
- Danh sách đầy đủ có trong `thuyet_minh_de_tai.html` (mục B4).
