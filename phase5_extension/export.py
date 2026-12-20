"""Derived tables only. No solver calls. Uses the audited screening data."""
from pathlib import Path
import json,csv,statistics as stats,collections
root=Path('results/phase5_extension')
def read(f):return json.loads((root/(f+'.json')).read_text())
def write(f,rows):
 with (root/(f+'.csv')).open('x') as file:
  w=csv.DictWriter(file,list(rows[0]));w.writeheader();w.writerows(rows)
allrows=read('collect_60_checked')+read('collect_120')
out=[]
for r in allrows:
 for t in (20,30,60,90,120):
  if t>r['limit']:continue
  ev=None if r.get('legacy') else r['marks'][str(t)]
  status='observed' if ev else 'unavailable'
  if r.get('legacy') and t==60:
   status='archived_final'
   ev=dict(n=r['n'],t=r['timeToBest'],WA=r['WA'],util=r['util'],minGap=r['minGap'],valid=r['valid'])
  out.append(dict(file=r['file'],config=r['config'],split=r['split'],seed=1,limit=r['limit'],second=t,status=status,
             **{k:(ev or {}).get(k) for k in ('t','n','WA','util','minGap','valid')}))
write('collect_marks_checked',out)
manifest=json.loads(Path('data/ood_ext/manifest.json').read_text())
families=[]
for family in sorted(set(r['family'] for r in manifest if not r.get('old'))):
 a=[r for r in manifest if r['family']==family]
 families.append(dict(family=family,split=a[0]['split'],files=len(a),license=a[0]['license'],
  max_types=max(x['types'] for x in a),max_count=max(x['count'] for x in a),max_polygon_vertices=max(x['maxV'] for x in a),
  area_min=min(x['area'] for x in a),area_max=max(x['area'] for x in a)))
write('dataset_stats',families)
with Path('data/ood_ext/STATS.md').open('x') as f:
 print('# Bộ dữ liệu mở rộng\n\n36 mẫu mới. Tập huấn luyện gồm 25 mẫu, kiểm định gồm 5 mẫu mới và 24 mẫu cũ, kiểm tra gồm 6 mẫu nghiên cứu. Tệp manifest.json lưu cả 60 dòng. Mẫu đánh dấu old nằm ở data/ood/. Hệ số tỷ lệ của mẫu cũ là 1 so với tệp đã lưu ở phase 3.\n',file=f)
 print('| Họ | Tập | Mẫu | Tối đa loại | Tối đa mảnh | Đỉnh đa giác tối đa |\n|---|---|---:|---:|---:|---:|',file=f)
 for r in families:print('| {family} | {split} | {files} | {max_types} | {max_count} | {max_polygon_vertices} |'.format(**r),file=f)
 print('\nHình tròn dùng radius. Giá trị 0 ở cột đỉnh nghĩa là mẫu chỉ chứa hình tròn. Checker dùng đa giác ngoại tiếp 64 cạnh.\n\n## Nguồn nghiên cứu\n\nChưa xác nhận quy định cuộc thi. Không gộp vào dữ liệu Ban Tổ chức. Xoay tự do, không lật. Chuẩn hóa theo hệ số đồng đều cho mỗi mẫu, tịnh tiến từng mảnh về góc hộp bao. Lưu số lượng từng loại trước và sau khi điều chỉnh trong external.json. Giấy phép cấp kho được đối chiếu với thông tin từng bộ.\n',file=f)
 for r in manifest:
  if r['split']=='test':print(f"- [{r['family']}]({r['source']}) · {r['license']} · ×{r['scale']} · {sum(r['originalQty'])} → {sum(r['qty'])} mảnh.",file=f)
 print('\n[ESICUP](https://github.com/ESICUP/datasets) · [OR-Datasets](https://github.com/Oscar-Oliveira/OR-Datasets) · [Giấy phép MIT](LICENSE-OR.txt). Mã SHA-256 trong manifest áp dụng cho tệp tải về trước chuẩn hóa.',file=f)
locked={(r['file'],r['seed'],r['config']):r for r in read('benchmark_runs')}
checked=read('benchmark_checked')
out=[]
for name,v in read('benchmark_checked_summary').items():
 split,seed,k=name[:-2],int(name[-2]),name[-1]
 a=[r for r in checked if r['seed']==seed and r['config']==k and (r['split']==split or (split=='matched' and r['split']=='main' and (r['file'],2,'C') in locked))]
 def wdl(other):
  delta=[r['n']-locked[r['file'],seed,other]['n'] for r in a]
  return '/'.join(map(str,[sum(x>0 for x in delta),delta.count(0),sum(x<0 for x in delta)]))
 out.append(dict(group=name,files=len(a),valid=sum(r['valid'] for r in a),n=v['n'],WA=v['WA'],medianUtil=v['util'],
   p10=stats.quantiles([x['util'] for x in a],n=10,method='inclusive')[0],medianRuntime=v['runtime'],
   medianBest=v['best'],median95=v['t95'],vsA=wdl('A'),vsB=wdl('B'),medianInferenceMs=stats.median(x['inferenceMs'] for x in a),
   medianControllerMs=stats.median(x['controllerMs'] for x in a),fallback=v['fallback'],switch=sum(r['switched'] for r in a)))
write('benchmark_checked_metrics',out)
