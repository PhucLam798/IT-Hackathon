import {read,save,dir,note} from './base.mjs'
import {mean,neighbors,group,score} from './model.mjs'
import {decide} from './guard.mjs'
import {quantile} from '../common/util.mjs'
import {selectorVector} from '../core/controller.js'
const tag=process.argv.includes('--checked')?'_checked':''
note('Bước 4 · node phase5_extension/calibrate.mjs')
const t=read(dir+'train_t1'+tag+'.json'),m=t.model
const ds=m.points.map(p=>mean(neighbors(m,p.x,p.file).map(q=>q.d)))
const val=group(read(dir+'collect_60'+tag+'.json').filter(r=>['val','validation'].includes(r.split)))
const grid=[]
for(const q of [.95,.9,.99])for(const epsilon of [.001,.0025,.005,.01]){
 const g={q,threshold:quantile(ds,q),epsilon}
 const v=val.map(r=>r.runs[decide(t,r.stat,g).choice])
 grid.push({...g,...score(v)})
}
grid.sort((a,b)=>a.WA-b.WA||a.timeToBest-b.timeToBest)
const {q,threshold,epsilon}=grid[0]
const points=read(dir+'collect_120.json').filter(r=>r.split==='train'&&r.valid&&r.config==='T1-chung'&&r.atQuarter!==null).map(r=>({file:r.file,x:selectorVector(r.stat),density:r.atQuarter}))
const g={q,threshold,epsilon,points,delta:.05}
save('guard_params'+tag,g)
const report={}
for(const s of ['val','validation']){
 const rows=val.filter(r=>r.runs[0].split===s)
 const a=rows.map(r=>decide(t,r.stat,g))
 report[s]={on:score(rows.map((r,i)=>r.runs[a[i].choice])),off:score(rows.map((r,i)=>r.runs[a[i].raw])),flags:a.filter(x=>x.reason).length,changed:a.filter(x=>x.raw!==x.choice).length}
}
save('guard_validation'+tag,{grid,report})
console.log(grid[0],report)
note('Bước 4 xong. Khóa q='+q+', ngưỡng='+threshold+', epsilon='+epsilon+', delta=0.05, tau=25%. Sẵn sàng benchmark.')
