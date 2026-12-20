import {parentPort} from 'node:worker_threads'
import {solve} from '../core/solver.js'
import {LinUCB,staticFeatures,selectConfig} from '../core/controller.js'
import {prepareProblem} from '../core/problem.js'
import {checkSolution} from '../core/checker.js'
import {buildSolution,stringifySolution} from '../core/io.js'
import {read,path} from './base.mjs'
const now=()=>performance.now()
const {pick,update}=LinUCB.prototype
async function run({file,config,limit,seed,params,split,lab,recheck}){
 const json=read(path(file)),stat=staticFeatures(prepareProblem(json))
 const snaps=[],blockLog=[],decisions=[]
 let controllerMs=0,inferenceMs=0,atQuarter=null,current=0,guard={},strategy
 if(lab){
  const {deploy}=await import('./guard.mjs')
  const t=now()
  strategy=deploy(lab,stat)
  guard=strategy.info;params=strategy.params
  inferenceMs=now()-t
 }
 // B uses the unchanged internal selector. Time an isolated replay as an estimate.
 if(params.selector){
  const t=now();selectConfig(params.selector,stat);inferenceMs=now()-t
 }
 const start=now()
 LinUCB.prototype.pick=function(x,...args){
  const t=now(),elapsed=(t-start)/1000
  if(this.shared){
   if(atQuarter===null&&elapsed>=limit/4){
    atQuarter=Math.max(...x.map(v=>v[2]))
    strategy?.inspect(atQuarter,elapsed)
   }
  }else decisions.push({t:elapsed,n:current,x:[...x,elapsed/limit,current/stat.nMax]})
  const a=this.shared&&guard.switched?strategy.rule(x):pick.call(this,x,...args)
  controllerMs+=now()-t
  return a
 }
 LinUCB.prototype.update=function(a,x,r){
  const t=now()
  update.call(this,a,x,r)
  controllerMs+=now()-t
  if(this.shared)blockLog.push({x,a,r})
 }
 const r=await solve(json,{...params,timeLimit:limit,threads:1,seed},ev=>{
  if(ev.type==='best'){current=ev.n;snaps.push(ev)}
 },{captureBest:true})
 const final=JSON.parse(stringifySolution(r.solution)),runtime=(now()-start)/1000+(lab?inferenceMs/1000:0)
 const chk=checkSolution(json,final)
 const good=(c,n)=>c.valid&&c.strictValid&&c.nValid===n&&n>0&&c.minGap>=1.0001
   &&Math.abs(c.WA+n*r.prob.setArea-9e6)<1e-5&&Math.abs(c.utilization*9e6+c.WA-9e6)<1e-5
 if(recheck){
  const fs=await import('node:fs')
  fs.writeFileSync('results/phase5_extension/collect_recheck_solution.json',stringifySolution(r.solution),{flag:'wx'})
 }
 const events=snaps.map(({t,n,items,stage})=>{
  const c=items===r.items?chk:checkSolution(json,JSON.parse(stringifySolution(buildSolution(r.prob,items,n))))
  return {t:t/1000,n,stage,WA:c.WA,util:c.utilization,minGap:c.minGap,valid:good(c,n)}
 })
 const ok=events.filter(e=>e.valid)
 const marks=Object.fromEntries([20,30,60,90,120].filter(s=>s<=limit).map(s=>[s,ok.findLast(e=>e.t<=s)??null]))
 return {file,config,split,seed,limit,stat,n:r.n,nMax:r.nMax,setArea:r.prob.setArea,WA:chk.WA,util:chk.utilization,minGap:chk.minGap,
 valid:good(chk,r.n)&&runtime<=limit&&events.every(e=>e.valid),runtime,time:r.totalTime/1000,timeToBest:r.timeToBest/1000,t95:ok.find(e=>20*e.n>=19*r.n)?.t??null,
 selected:r.stats.selected,inferenceMs,controllerMs,atQuarter,...guard,events,marks,...(config.length>1?{blockLog,ops:r.stats.ops?.log??[],decisions}:{})}
}
parentPort.on('message',async({id,args})=>{
 try{parentPort.postMessage({id,result:await run(args)})}catch(e){parentPort.postMessage({id,error:e.stack})}
})
