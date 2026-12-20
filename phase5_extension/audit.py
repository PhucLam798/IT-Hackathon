"""Independent reconstruction from archived measurements. No solver calls."""
import json, math, statistics as stats, csv, collections
from pathlib import Path
root=Path('results/phase5_extension')
def load(name):
 return json.loads((root/(name+'.json')).read_text())
def check(a,b):
 assert math.isclose(a,b,rel_tol=1e-10,abs_tol=1e-6),(a,b)
manifest=json.loads(Path('data/ood_ext/manifest.json').read_text())
split={r['file']:r['split'] for r in manifest}
assert len(split)==60
for family in {m['family'] for m in manifest}:
 assert len({m['split'] for m in manifest if m['family']==family})==1
def area(piece):
 if 'radius' in piece:
  # area of the regular 64-gon tangent to the mathematical circle
  return 64*piece['radius']**2*math.tan(math.pi/64)
 v=piece['vertices']
 return abs(math.fsum(x*b-y*a for (x,y),(a,b) in zip(v,v[1:]+v[:1])))*.5
sizes={}
for r in manifest:
 f=r['file'];x=json.loads((Path('data/ood' if r.get('old') else 'data/ood_ext')/f).read_text())
 assert (x['L'],x['W'])==(6000,1500)
 sizes[f]=math.fsum(area(p)*p['quantity'] for p in x['pieces'])
 if not r.get('old'):
  assert len(x['pieces'])<=30 and sum(p['quantity'] for p in x['pieces'])<=40
  check(sizes[f],r['area'])
  if r['split']=='test':check(sizes[f],650000)
for path in Path('train').glob('set_*.json'):
 x=json.loads(path.read_text())
 sizes[path.name]=math.fsum(area(p)*p['quantity'] for p in x['pieces'])
assert len(sizes)==1060
cases=load('benchmark_runs')
collect=load('collect_60_checked')+load('collect_120')
pair=load('train_pair')
more=load('train_pair_checked')+load('benchmark_checked')
assert all(split.get(r['file'])!='test' for r in more)
assert len(more)==438 and all(r['config'] in ('C','D') for r in more[82:])
assert len({(r['file'],r['seed'],r['config']) for r in more})==len(more)
t1=load('train_t1_checked')
t2=load('train_t2_checked')
t3=load('train_t3_checked')
tfiles=set(p['file'] for p in t1['model']['points'])
evalfiles=set(r['file'] for r in cases)
assert len(tfiles)==113 and len(evalfiles)==235
assert not tfiles&evalfiles and set(t2['files'])<=tfiles and set(t3['held'])<=tfiles
assert not any(split.get(r['file'])=='test' for r in collect+pair)
assert set(r['file'] for r in cases if r['split']=='main')=={f'set_{i:06d}.json' for i in range(4,1000,5)}
old=json.loads(Path('results/phase4/t1_portfolio_runs.json').read_text())
assert len(old)==352 and all(all(r[k]==v for k,v in ref.items() if k!='ops') for ref,r in zip(old,collect))
assert len(load('dataset_check'))==30
events=0
for row in collect+pair+cases+more:
 size=sizes[row['file']]
 assert row['valid'] and row['minGap']>=1.0001 and row['runtime']<=row['limit']
 check(row['setArea'],size)
 check(9e6-size*row['n'],row['WA'])
 check(size*row['n']/9e6,row['util'])
 if row.get('legacy'):
  assert row['marks'] is None and row['t95'] is None
  continue
 es=row['events']
 events+=len(es)
 assert all(e['valid'] and e['minGap']>=1.0001 for e in es)
 assert all(b['n']>a['n'] and b['t']>=a['t'] for a,b in zip(es,es[1:]))
 for e in es:
  check(9e6-size*e['n'],e['WA'])
 assert es[-1]['n']==row['n']
 check(es[-1]['t'],row['timeToBest'])
 check(min(e['t'] for e in es if e['n']/row['n']>=.95),row['t95'])
 for s in (20,30,60,90,120):
  if s<=row['limit']:
   prev=[e for e in es if e['t']<=s]
   assert (prev[-1] if prev else None)==row['marks'][str(s)]
for name,rows in [('collect_60_checked',load('collect_60_checked')),('collect_120',load('collect_120')),('train_pair',pair),('benchmark_runs',cases),('train_pair_checked',more[:82]),('benchmark_checked',more[82:])]:
 with (root/(name+'.csv')).open() as f:
  data=list(csv.DictReader(f))
 assert len(data)==len(rows)
 for csvrow,r in zip(data,rows):
  for k in ['file','seed','n','WA','runtime','timeToBest','minGap','valid']:
   assert (csvrow[k] if k=='file' else json.loads(csvrow[k]))==r[k]
summary=load('benchmark_summary')
by={(r['file'],r['seed'],r['config']):r for r in cases}
assert len(by)==1240 and len(cases)==len(by)
assert set(by)=={(r['file'],r['seed'],r['config']) for r in load('benchmark_plan')}
pairs=[]
for group,summaryrows in summary.items():
 seed=int(group[-1])
 for arm,s in summaryrows.items():
  subset=[r for r in cases if r['config']==arm and r['seed']==seed and (r['split']==group[:-1] or group[:-1]=='matched' and r['split']=='main' and (r['file'],2,arm) in by)]
  assert len(subset)==s['files']==s['valid']
  assert sum(r['n'] for r in subset)==s['n']
  check(math.fsum(9e6-r['n']*sizes[r['file']] for r in subset),s['WA'])
  for k in ['util','runtime','t95','timeToBest','inferenceMs','controllerMs']:
   check(stats.median(r[k] for r in subset),s[k])
  for other in 'ABD':
   signs=collections.Counter()
   for r in subset:
    delta=r['WA']-by[r['file'],seed,other]['WA']
    signs[(delta>0)-(delta<0)]+=1
   assert s['vs'+other]==[signs[j] for j in (-1,0,1)]
  if arm=='C':
   assert s['fallback']==sum(r['choice']!=r['raw'] or r['switched'] for r in subset)
   for r in subset:
    if group=='matched1':continue
    file=r['file']
    a,b,c,d=[by[file,seed,k] for k in 'ABCD']
    assert c['raw']==d['choice']
    pairs.append(dict(file=file,seed=seed,split=r['split'],A=a['n'],B=b['n'],C=c['n'],D=d['n'],
      deltaWA_CA=c['WA']-a['WA'],deltaWA_CB=c['WA']-b['WA'],deltaWA_CD=c['WA']-d['WA'],
      deltaTime_CB=c['runtime']-b['runtime'],deltaT95_CB=c['t95']-b['t95'],reason=c['reason'],
      changed=c['choice']!=c['raw'],switched=c['switched']))
assert len(pairs)==310
print('OK',len(sizes),'areas,',len(collect+pair+cases+more),'records,',events,'events,',len(pairs),'paired cases')
if not (root/'benchmark_pairs.csv').exists():
 with (root/'benchmark_pairs.csv').open('x') as f:
  w=csv.DictWriter(f,list(pairs[0]));w.writeheader();w.writerows(sorted(pairs,key=lambda r:(r['split'],r['file'],r['seed'])))

# Verify the refitted models without running the solver or revisiting test.
for key,v in load('benchmark_checked_summary').items():
 g=key[:-2]
 rows=[r for r in more[82:] if r['config']==key[-1] and r['seed']==int(key[-2]) and
       (r['split']==g or (g=='matched' and r['split']=='main' and (r['file'],2,'C') in by))]
 assert len(rows)==v['files'] and sum(r['n'] for r in rows)==v['n']
 check(math.fsum(r['WA'] for r in rows),v['WA'])
 assert sum(r['choice']!=by[r['file'],r['seed'],r['config']]['choice'] for r in rows)==v['differentChoice']
 for k in ('util','t95','runtime'):check(stats.median(r[k] for r in rows),v[k])
for k in ('constant','forest','knn','oracle'):
 runs=[]
 for row in t1['cv']:
  f=row['file'];ch=row['choices'][k]
  choices={r['config']:r for r in collect if r['limit']==60 and r['file']==f}
  runs.append(choices[['T1-chung','K2-nhieu-thoi-gian','K4-nhieu-thoi-gian','da-giac-goc'][ch]])
 res=t1['total'][k]
 assert res['files']==len(runs)==113 and res['n']==sum(r['n'] for r in runs)
 for field in ('WA','timeToBest'):check(math.fsum(r[field] for r in runs),res[field])
assert all(not x.get('legacy') for x in more)
for tag in ('','_checked'):
 s=load('train_paired_summary'+tag)
 for k,v in s.items():
  a=[r for r in load('train_pair'+tag) if r['config']==k]
  assert len(a)==v['files']==41
  for col in ('n','WA','timeToBest'):check(sum(r[col] for r in a),v[col])
print('OK revised sensitivity, T1 and T2')
