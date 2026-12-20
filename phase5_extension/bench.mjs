import {read,dir,save,manifest,old,batch,dump,note} from './base.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const params=read('results/phase4/final_params.json').params
const cases=Array.from({length:200},(_,i)=>({file:'set_'+String(5*i+4).padStart(6,'0')+'.json',split:'main',repeat:i%5===0}))
for(const r of manifest.filter(x=>x.split!=='train'))cases.push({file:r.file,split:r.split,repeat:true})
const forbidden=new Set([...old,...read(dir+'collect_60.json').filter(x=>x.split!=='validation')].map(x=>x.file))
assert(cases.every(x=>!forbidden.has(x.file)))
const tasks=[]
for(const [i,{file,split,repeat}] of cases.entries())for(const seed of repeat?[1,2]:[1]){
 const arms=[{config:'A',params:{controller:'rule'}},{config:'B',params},{config:'C',lab:'on'},{config:'D',lab:'off'}]
 const j=(i+seed)%4
 for(const arm of [...arms.slice(j),...arms.slice(0,j)])tasks.push({...arm,seed,file,split,limit:120})
}
assert.equal(tasks.length,1240)
if(!fs.existsSync(dir+'benchmark_plan.json'))save('benchmark_plan',tasks.map(({params,...t})=>t))
note('Bước 5. A/B/C + D đối chiếu C tắt guard, cùng một đợt khóa trước, không dùng test để chỉnh. Mỗi tổ hợp chạy đúng một lần.')
const rows=await batch('benchmark_runs',tasks)
assert.equal(rows.length,tasks.length)
dump('benchmark_runs',rows)
