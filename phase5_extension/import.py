"""Run only during dataset preparation. Source cache outside repository."""
import json,xml.etree.ElementTree as ET, pathlib, urllib.request, hashlib, math
root=pathlib.Path('/tmp/extdata')
root.mkdir(exist_ok=True)
out=pathlib.Path('data/ood_ext')
base='https://raw.githubusercontent.com/ESICUP/datasets/main/2d_irregular/'
other='https://raw.githubusercontent.com/Oscar-Oliveira/OR-Datasets/master/'
def get(name,url):
 p=root/name
 if not p.exists(): urllib.request.urlretrieve(url,p)
 return p.read_bytes()
manifest=[]
for name,path in [('terashima1','terashima1/OpTA001.txt'),('terashima2','terashima2/OpTS001C5.txt'),('gardeyn','gardeyn/gardeyn1_c.json'),('albano','albano/albano.xml'),('dagli','dagli/dagli.xml'),('shirts','Cutting-and-Packing/2D-Irregular/Datasets/SHIRTS/json/shirts.json')]:
 ordata=name=='shirts'
 url=(other if ordata else base)+path
 raw=get('or.json' if ordata else path.replace('/','_'),url)
 if path.endswith('xml'):
  doc=ET.fromstring(raw)
  polys={p.get('id'):[(float(s.get('x0')),float(s.get('y0'))) for s in p.findall('.//{*}segment')] for p in doc.findall('.//{*}polygon')}
  items=[(int(p.get('quantity')),polys[p.find('{*}component').get('idPolygon')]) for p in doc.findall('.//{*}lot/{*}piece')]
 elif path.endswith('json'):
  items=[(x['demand'],x['shape']['data']) for x in json.loads(raw)['items']]
 else:
  lines=[list(map(float,s.split())) for s in raw.decode().splitlines() if s.strip()]
  items=[(1,list(zip(s[1::2],s[2::2]))) for s in lines[2:]]
  assert len(items)==sum(lines[0][1:])
 div=math.ceil(sum(q for q,v in items)/40)
 qty=[max(1,round(q/div)) for q,v in items]
 def area(v):return abs(sum(x*b-y*a for (x,y),(a,b) in zip(v,v[1:]+v[:1])))/2
 scale=math.sqrt(650000/sum(area(v)*n for n,(_,v) in zip(qty,items)))
 pieces=[]
 for i,(n,(_,v)) in enumerate(zip(qty,items)):
  x0,y0=map(min,zip(*v))
  if v[0]==v[-1]:v=v[:-1]
  pieces.append(dict(id=f'piece{i}',quantity=n,vertices=[[(x-x0)*scale,(y-y0)*scale] for x,y in v]))
 print(name,len(items),sum(qty),scale)
 file=name+'.json'
 manifest.append(dict(file=file,family=name,source=url,sha256=hashlib.sha256(raw).hexdigest(),license='MIT' if ordata else 'CC0-1.0',scale=scale,split='test',originalQty=[q for q,v in items],qty=qty,note='Tịnh tiến, co đều về 650000 mm²/bộ, xoay tự do, không lật. Nghiên cứu, chưa xác nhận quy định cuộc thi.'))
 with (out/file).open('x') as f:json.dump(dict(L=6000,W=1500,family=name,pieces=pieces),f)
with (out/'LICENSE-OR.txt').open('xb') as f:f.write(get('MIT',other+'LICENSE'))
with (out/'external.json').open('x') as f:json.dump(manifest,f,ensure_ascii=False,indent=2)
