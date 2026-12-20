from pathlib import Path
import statistics as st,json,csv
root=Path('results/phase5_extension')
def load(name):return json.loads((root/(name+'.json')).read_text())
def write(name,data):
 with (root/(name+'.json')).open('x') as f:json.dump(data,f,ensure_ascii=False,indent=1)
def key(r):return (r['file'],r['seed'],r['config'])
data=load('benchmark_runs')
lookup={key(r):r for r in data}
assert len(data)==len(lookup)==1240 and set(lookup)==set(map(key,load('benchmark_plan')))
for r in data:
 assert r['valid'] and r['minGap']>=1.0001 and r['runtime']<=120
 assert abs(r['WA']-(9e6-r['n']*r['setArea']))<1e-5
 assert all(e['valid'] and e['minGap']>=1.0001 for e in r['events'])
 assert r['marks']['120']['n']==r['n']
def compare(r,k,metric='n'):
 v=lookup[r['file'],r['seed'],k]
 if r[metric]==v[metric]:return 0
 return 1 if r[metric]>v[metric] else -1
def summary(rows):
 def med(k):return st.median(x[k] for x in rows)
 out=dict(files=len(rows),valid=sum(r['valid'] for r in rows),n=sum(x['n'] for x in rows),WA=sum(x['WA'] for x in rows),
          minGap=min(x['minGap'] for x in rows),p10=st.quantiles([x['util'] for x in rows],n=10,method='inclusive')[0],
          **{k:med(k) for k in ['util','runtime','timeToBest','t95','inferenceMs','controllerMs']})
 for k in 'ABD':
  v=[compare(r,k) for r in rows]
  out['vs'+k]=[v.count(s) for s in (1,0,-1)]
  out['fasterTies'+k]=sum(not c and r['runtime']<lookup[r['file'],r['seed'],k]['runtime'] for c,r in zip(v,rows))
 for s in ['20','30','60','90','120']:out['n'+s]=sum((x['marks'][s] or {}).get('n',0) for x in rows)
 if rows[0]['config']=='C':
  out.update(distance=sum(r['reason']=='distance' for r in rows),margin=sum(r['reason']=='margin' for r in rows),
             changed=sum(r['raw']!=r['choice'] for r in rows),switched=sum(r['switched'] for r in rows),
             flagged=sum(bool(r['reason'] or r['switched']) for r in rows),
             fallback=sum(r['raw']!=r['choice'] or r['switched'] for r in rows))
 return out
groups={}
for split in ['main','matched','validation','test']:
 for seed in [1,2]:
  if split=='main' and seed==2:continue
  a=[r for r in data if r['seed']==seed and (r['split']==split or (split=='matched' and r['split']=='main' and (r['file'],2,'A') in lookup))]
  groups[split+str(seed)]={k:summary([r for r in a if r['config']==k]) for k in 'ABCD'}
  print(split,seed,[(k,r['n'],round(r['WA']),round(100*r['util'],3)) for k,r in groups[split+str(seed)].items()])
  c=groups[split+str(seed)]['C']
  print(c['vsA'],c['vsB'],c['changed'],c['switched'],c['fallback'],c['flagged'])
write('benchmark_summary',groups)
with (root/'benchmark_summary.csv').open('x') as f:
 rows=[dict(group=s,arm=k,**v) for s,g in groups.items() for k,v in g.items()]
 w=csv.DictWriter(f,list(dict.fromkeys(k for r in rows for k in r)))
 w.writeheader();w.writerows(rows)
write('benchmark_test_check',[{k:r[k] for k in ('file','n','minGap','valid','seed','runtime')} for r in data if r['split']=='test' and r['config']=='A'])
a=load('collect_60')+load('collect_120')
write('collect_summary',{k:dict(count=len(v),valid=sum(x['valid'] for x in v),events=sum(len(x.get('events',[])) for x in v),medianT95=st.median(x['t95'] for x in v) if k!='legacy' else None) for k,v in [('legacy',[x for x in a if x.get('legacy')]),('new60',[x for x in a if not x.get('legacy') and x['limit']==60]),('new120',[x for x in a if x['limit']==120])]})
