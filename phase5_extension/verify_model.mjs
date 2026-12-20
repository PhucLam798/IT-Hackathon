// Re-estimate the effect of a quarantined training record, without opening test again.
import {dir,read,save,note,batch,dump} from './base.mjs'
import {score} from './model.mjs'
import assert from 'node:assert/strict'
const original=read(dir+'benchmark_runs.json')
const tasks=original.filter(r=>r.split==='main'&&r.config==='C'||r.split==='validation'&&['C','D'].includes(r.config))
 .map(({file,config,seed,limit,split})=>({file,config,seed,limit,split,lab:config==='C'?'on_checked':'off_checked'}))
assert(tasks.every(r=>r.split!=='test'))
assert.equal(tasks.length,356)
note('Kiểm chứng sau cách ly. Chỉ C trên tập gốc, C/D trên OOD-validation, không mở lại test. Giữ nguyên A và B. Tiếp tục soát hồ sơ.')
const recheck=await batch('benchmark_checked',tasks)
assert(recheck.every(x=>x.valid&&Math.abs(x.WA+x.n*x.setArea-9e6)<1e-5))
dump('benchmark_checked',recheck)
const results={}
for(const split of ['main','matched','validation']){
 for(const seed of [1,2]){
  if(split==='main'&&seed===2)continue
  for(const config of split==='validation'?['C','D']:['C']){
   const sample=recheck.filter(r=>r.seed===seed&&r.config===config&&(r.split===split||split==='matched'&&r.split==='main'&&recheck.some(s=>s.file===r.file&&s.seed===2)))
   const prev=sample.map(r=>original.find(p=>p.file===r.file&&p.seed===seed&&p.config===config))
   const median=key=>{const s=sample.map(x=>x[key]).sort((a,b)=>a-b);return (s[Math.floor(s.length/2)]+s[Math.floor((s.length-1)/2)])/2}
   results[split+seed+config]={...score(sample),util:median('util'),runtime:median('runtime'),t95:median('t95'),best:median('timeToBest'),
    differentChoice:prev.filter((r,i)=>r.choice!==sample[i].choice).length,
    fallback:sample.filter(r=>r.choice!==r.raw||r.switched).length,
    deltaWA:score(sample).WA-score(prev).WA}
  }
 }
}
save('benchmark_checked_summary',results)
console.log(results)
note('Đã kiểm chứng mô hình sau cách ly, tách riêng báo cáo. Không chạy lại OOD-test.')
