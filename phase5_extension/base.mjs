import fs from 'node:fs'
import {Pool} from '../common/pool.mjs'
import {Worker} from 'node:worker_threads'
import {prepareProblem} from '../core/problem.js'
import {staticFeatures} from '../core/controller.js'
export const dir='results/phase5_extension/',read=f=>JSON.parse(fs.readFileSync(f)),save=(f,x)=>fs.writeFileSync(dir+f+'.json',JSON.stringify(x,null,1),{flag:'wx'})
export const manifest=read('data/ood_ext/manifest.json'),old=read('results/phase4/t1_portfolio_runs.json')
export const path=f=>/^set_/.test(f)?'train/'+f:(manifest.find(r=>r.file===f).old?'data/ood/':'data/ood_ext/')+f
export const features=f=>staticFeatures(prepareProblem(read(path(f))))
export function dump(name,rows){
 save(name,rows)
 const flat=rows.map(({stat,events,ops,blockLog,decisions,marks,...r})=>({...r,...stat,...Object.fromEntries([20,30,60,90,120].map(s=>['n'+s,marks?.[s]?.n]))}))
 const keys=[...new Set(flat.flatMap(Object.keys))]
 fs.writeFileSync(dir+name+'.csv',[keys.join(','),...flat.map(r=>keys.map(k=>JSON.stringify(r[k]??null)).join(','))].join('\n'),{flag:'wx'})
}
// Reuse Pool queue, dispatch and termination, substituting our instrumented worker.
class Lab extends Pool{
 spawn(){
  const w=new Worker(new URL('./worker.mjs',import.meta.url))
  w.on('message',({id,result,error})=>{
   const p=this.pending.get(id);this.pending.delete(id);this.idle.push(w);this.pump()
   if(error)p.reject(new Error(error));else p.resolve(result)
  })
  w.on('error',e=>{throw e})
  this.workers.push(w);this.idle.push(w)
 }
}
export function note(s){fs.appendFileSync('results/PROGRESS_ext.md','- '+new Date().toLocaleString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'})+' '+s+'\n')}
export async function batch(name,tasks){
 const file=dir+name+'.jsonl',key=t=>[t.file,t.config,t.seed,t.limit].join('/')
 const done=fs.existsSync(file)?fs.readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[]
 const seen=new Set(done.map(key)),todo=tasks.filter(t=>!seen.has(key(t)))
 const est=todo.reduce((a,t)=>a+t.limit,0)/11+180
 if(Date.now()+est*1000>Date.parse('2026-12-19T22:35:00+07:00'))throw Error('reserve report')
 note(name+' · '+todo.length+' lượt còn lại, dự trù '+Math.ceil(est/60)+' phút. '+process.argv.slice(1).join(' '))
 const pool=new Lab(11)
 try{
 await Promise.all(todo.map(t=>pool.run('lab',t).then(r=>{
  fs.appendFileSync(file,JSON.stringify(r)+'\n');done.push(r)
  if(done.length%55===0)console.log(new Date(),done.length,tasks.length)
 })))
 }finally{await pool.close()}
 note(name+' xong '+done.length+', hợp lệ '+done.filter(x=>x.valid).length)
 return done
}
