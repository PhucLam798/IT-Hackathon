import {selectorVector,SELECT_FEATURES} from '../core/controller.js'
import {makeRng} from '../core/geometry.js'
import {portfolio} from '../phase4_bkr_v2/configs.mjs'
import {manifest} from './base.mjs'
export const configs=portfolio(), sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>sum(a)/a.length
export const choose=s=>s.map((_,i)=>i).sort((i,j)=>s[i][0]-s[j][0]||s[i][1]-s[j][1])[0]
export function group(rows){
 const out=[]
 for(const [file,r] of Object.entries(Object.groupBy(rows,r=>r.file))){
  const runs=configs.map(c=>r.find(x=>x.config===c.name&&x.valid))
  if(runs.includes(undefined))continue
  const stat=r[0].stat
  out.push({file,runs,stat,x:selectorVector(stat),family:manifest.find(m=>m.file===file)?.family??'garment',
   y:runs.map(v=>[v.WA,v.timeToBest])})
 }
 return out
}
const average=(rows,weights=rows.map(()=>1))=>configs.map((_,i)=>[0,1].map(j=>sum(rows.map((r,k)=>r.y[i][j]*weights[k]))/sum(weights)))
// Multi-output CART on WA regret, with a separate tie-break time in every leaf.
function tree(rows,depth,rng){
 const leaf=average(rows)
 if(depth===0||rows.length<8)return {leaf}
 const loss=a=>{
  const v=a.map(r=>{const m=Math.min(...r.y.map(t=>t[0]));return r.y.map(t=>t[0]-m)})
  return sum(configs.map((_,i)=>sum(v.map(z=>z[i]**2))-sum(v.map(z=>z[i]))**2/v.length))
 }
 let best=loss(rows),split
 const dims=SELECT_FEATURES.map((_,i)=>[rng(),i]).sort((a,b)=>a[0]-b[0]).slice(0,3)
 for(const [,i] of dims){
  const s=rows.toSorted((a,b)=>a.x[i]-b.x[i])
  for(let j=4;j<=s.length-4;j++){
   if(s[j-1].x[i]===s[j].x[i])continue
   const l=s.slice(0,j),r=s.slice(j),e=loss(l)+loss(r)
   if(e<best){best=e;split={i,t:(s[j-1].x[i]+s[j].x[i])/2,l,r}}
  }
 }
 if(!split)return {leaf}
 const {i,t,l,r}=split
 return {i,t,l:tree(l,depth-1,rng),r:tree(r,depth-1,rng)}
}
export function fit(rows){
 const rng=makeRng(715)
 const sd=SELECT_FEATURES.map((_,i)=>{const a=rows.map(r=>r.x[i]),m=mean(a);return Math.sqrt(mean(a.map(v=>(v-m)**2)))||1})
 const forest=Array.from({length:40},()=>tree(rows.map(()=>rows[Math.floor(rng()*rows.length)]),5,rng))
 return {sd,forest,constant:average(rows),points:rows.map(({x,y,file})=>({x,y,file})),features:SELECT_FEATURES}
}
export function neighbors(m,x,exclude){
 return m.points.filter(p=>p.file!==exclude).map(p=>({...p,d:Math.hypot(...x.map((v,i)=>(v-p.x[i])/m.sd[i]))})).sort((a,b)=>a.d-b.d).slice(0,7)
}
export function predict(m,x,method){
 if(method==='constant')return m.constant
 if(method==='forest')return average(m.forest.map(t=>{
  while(!t.leaf)t=x[t.i]<=t.t?t.l:t.r
  return {y:t.leaf}
 }))
 const n=neighbors(m,x)
 return average(n,n.map(p=>1/(1+p.d)))
}
export function score(rows){
 return {files:rows.length,n:sum(rows.map(r=>r.n)),WA:sum(rows.map(r=>r.WA)),timeToBest:sum(rows.map(r=>r.timeToBest))}
}
