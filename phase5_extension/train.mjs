import {dir,read,save,note,batch,dump} from './base.mjs'
import {fit,predict,choose,group,score,configs,sum} from './model.mjs'
import {gbdtTrain,gbdtPredict,linucbPrior} from '../core/controller.js'
import {V2,loadOpPrior} from '../phase4_bkr_v2/configs.mjs'
const checked=process.argv.includes('--checked')
const tag=checked?'_checked':''
note('Bước 3 · node phase5_extension/train.mjs '+(checked?'--checked':''))

const a=read(dir+'collect_60'+tag+'.json'),b=read(dir+'collect_120.json')
if(a.some(r=>Math.abs(9e6-r.setArea*r.n-r.WA)>1e-5))throw Error('Inconsistent WA. Use --checked after recheck.')
const learn=r=>r.split==='train'&&r.valid
const rows=group(a.filter(learn))
const methods=['constant','knn','forest','oracle'],cv=[]
for(const family of new Set(rows.map(x=>x.family))){
 const m=fit(rows.filter(x=>x.family!==family))
 for(const v of rows.filter(x=>x.family===family)){
  const choices=Object.fromEntries(methods.map(k=>[k,choose(k==='oracle'?v.y:predict(m,v.x,k))]))
  cv.push({family,file:v.file,choices})
 }
}
const evaluate=c=>Object.fromEntries(methods.map(k=>[k,score(c.map(t=>rows.find(x=>x.file===t.file).runs[t.choices[k]]))]))
const total=evaluate(cv),method=choose(['knn','forest'].map(k=>[total[k].WA,total[k].timeToBest]))?'forest':'knn'
const model=fit(rows)
save('train_t1'+tag,{method,model,total,folds:Object.fromEntries(Object.entries(Object.groupBy(cv,x=>x.family)).map(([f,c])=>[f,evaluate(c)])),cv})
console.log(method,total)
const runs=[...a,...b].filter(learn).filter(r=>!r.legacy)
const ops=runs.flatMap(r=>r.ops)
const prior=linucbPrior(ops,5,5,.25)
save('train_t2'+tag,{prior,ops:ops.length,files:[...new Set(runs.map(x=>x.file))]})
// Labels for actual v2 refine decisions, grouped by trajectory. Hold out entire files.
const held=[...new Set(runs.map(x=>x.file))].sort().filter((_,i)=>i%4===0)
const samples=runs.filter(r=>!held.includes(r.file)).flatMap(r=>r.decisions.map(d=>({x:d.x,y:+(r.n>d.n)})))
const t3=gbdtTrain(samples.map(d=>d.x),samples.map(d=>d.y),{trees:40,maxDepth:2})
t3.features=['bias','tail','gap','fails','density','timeFrac','nFrac']
const test=runs.filter(r=>held.includes(r.file)&&r.decisions.length)
const stops=test.map(r=>({file:r.file,limit:r.limit,config:r.config,final:r.n,stop:r.decisions.find(d=>gbdtPredict(t3,d.x)<.05)?.n??null}))
const errors=stops.filter(v=>v.stop!==null&&v.stop<v.final).length
const result={held,n:samples.length,pos:sum(samples.map(d=>d.y)),heldN:sum(test.map(r=>r.decisions.length)),heldPos:sum(test.map(r=>r.decisions.filter(d=>d.n<r.n).length)),trajectories:test.length,stopped:stops.filter(t=>t.stop!==null).length,errors,rate:errors/test.length,enabled:false}
save('train_t3'+tag,{...result,stops,t3})
console.log(result)
// Paired old/new operation priors on untouched validation, fixed geometry & controller.
const files=group(a.filter(r=>['val','validation'].includes(r.split)))
const paired=await batch('train_pair'+tag,files.flatMap(({file,runs})=>[loadOpPrior(),prior].map((opPrior,i)=>({file,config:i?'new':'old',split:runs[0].split,seed:1,limit:60,params:{...configs[0].params,...V2,opPrior}}))))
dump('train_pair'+tag,paired)
const pairs=Object.values(Object.groupBy(paired,x=>x.file)).filter(p=>p.length===2&&p.every(x=>x.valid))
const summary=Object.fromEntries(['old','new'].map(k=>[k,score(pairs.map(p=>p.find(r=>r.config===k)))]))
save('train_paired_summary'+tag,summary)
console.log(summary)
note('Bước 3 xong. T1 '+method+', T2 '+ops.length+' thao tác, T3 tắt. Chuyển sang hiệu chỉnh guard.')
