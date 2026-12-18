"""Gộp 2 nửa benchmark (500 file chẵn + 500 file lẻ) thành benchmark 1000 file.
Dùng: python3 phase4_bkr_v2/merge_benchmark.py"""
import csv, json, statistics as S, os
R = os.path.join(os.path.dirname(__file__), '..', 'results', 'phase2')
def q(a, p):
    a = sorted(a); return a[min(len(a)-1, int(round(p*(len(a)-1))))]
for v in ('v1', 'v2'):
    rows = []
    for part in (f'benchmark_bkr_{v}_500f_120s', f'benchmark_bkr_{v}_500f_120s_part2'):
        rows += list(csv.DictReader(open(f'{R}/{part}.csv')))
    assert len({r['file'] for r in rows}) == len(rows) == 1000, len(rows)
    rows.sort(key=lambda r: r['file'])
    out = f'{R}/benchmark_bkr_{v}_1000f_120s'
    with open(out + '.csv', 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
    js = []
    for part in (f'benchmark_bkr_{v}_500f_120s', f'benchmark_bkr_{v}_500f_120s_part2'):
        js += json.load(open(f'{R}/{part}.json'))
    json.dump(sorted(js, key=lambda r: r['file']), open(out + '.json', 'w'))
    f_ = lambda k: [float(r[k]) for r in rows]
    n = [int(r['n']) for r in rows]; nm = [int(r['nMax']) for r in rows]; b = [int(r['baseline']) for r in rows]
    u = [x*100 for x in f_('util')]
    L = [f'# Benchmark gộp — bkr {v} · 1000 file · 120 s/file', '',
         f'- Σ n = **{sum(n)}** · Σ n_max = {sum(nm)} ({100*sum(n)/sum(nm):.1f}% cận trên) · đối chứng Σ n = {sum(b)} (+{sum(n)-sum(b)})',
         f'- Tỉ lệ sử dụng: trung vị {S.median(u):.2f}% · TB {S.mean(u):.2f}% · P90 {q(u,.9):.2f}% · max {max(u):.2f}%',
         f'- n_max − n trung vị: {S.median([a-c for a,c in zip(nm,n)])}',
         f'- Thời gian đến nghiệm cuối, trung vị: {S.median(f_("timeToBest")):.1f} s · thời gian chạy lớn nhất: {max(f_("time")):.2f} s',
         f'- Hợp lệ: {sum(r["valid"]=="true" for r in rows)}/1000 · khe nhỏ nhất: {min(f_("minGap")):.6f} mm',
         f'- Thắng đối chứng: {sum(a>c for a,c in zip(n,b))} · hoà: {sum(a==c for a,c in zip(n,b))} · thua: {sum(a<c for a,c in zip(n,b))}']
    open(out + '.md', 'w').write('\n'.join(L) + '\n'); print('\n'.join(L))
