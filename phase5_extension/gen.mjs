import fs from 'node:fs'
import assert from 'node:assert/strict'
import {makeRng,isSimplePolygon,toFlat} from '../core/geometry.js'
import {prepareProblem} from '../core/problem.js'
const dir='data/ood_ext/', read=f=>JSON.parse(fs.readFileSync(f)),save=(f,x)=>fs.writeFileSync(f,JSON.stringify(x,null,1),{flag:'wx'})
const rows=read(dir+'external.json'),rng=makeRng(57193)
for(const [j,family] of ['disks','radial','convex','multiscale','thirty','LT'].entries()){
 for(let i=0;i<5;i++){
  const file=family+i+'.json',pieces=Array.from({length:j===4?30:7+i},(_,p)=>{
   let r=j===3?(p===0?410:12+p*5):j===4?48+55*rng():80+65*rng()
   let a=2*r,b=a*(.55+.55*rng()),w=a*(.15+.17*rng())
   const q={id:'piece'+p,quantity:j===4?1+(p<10):1+p%2}
   if(!j)return {...q,radius:r}
   const n=j===1?256-8*p:3+(p+i)%12
   let vertices=j===5?(p%2?[[0,0],[a,0],[a,w],[w,w],[w,b],[0,b]]:[[0,0],[a,0],[a,w],[(a+w)/2,w],[(a+w)/2,b],[(a-w)/2,b],[(a-w)/2,w],[0,w]]):
    Array.from({length:n},(_,k)=>{let t=k*Math.PI*2/n,d=j===1?.8+.19*Math.cos((4+i)*t):1;return [r*(1+d*Math.cos(t)),b*.5*(1+d*Math.sin(t))]})
   return {...q,vertices}
  })
  rows.push({file,family,source:'gen.mjs/57193/'+family,license:'tự sinh',scale:1,split:j===5?'validation':'train',problem:{L:6000,W:1500,family,pieces}})
 }
}
for(const row of rows){
 const f=dir+row.file,x=row.problem??read(f),p=prepareProblem(x)
 assert(x.L===6000&&x.W===1500&&x.pieces.length<=30&&p.piecesPerSet<=40&&p.nMax>=1,row.file)
 for(const {vertices:v,radius:r} of x.pieces)assert(r? r>=10&&r<=150:v.length>=3&&v.length<=256&&isSimplePolygon(toFlat(v)),row.file)
 Object.assign(row,{types:x.pieces.length,count:p.piecesPerSet,area:p.setArea,maxV:Math.max(...x.pieces.map(q=>q.vertices?.length||0))})
}
for(const row of rows)if(row.problem){save(dir+row.file,row.problem);delete row.problem}
for(const file of fs.readdirSync('data/ood').filter(f=>f.endsWith('.json')))rows.push({file,family:file.split('_')[0],source:'phase3',license:'tự sinh',scale:1,split:'validation',old:true})
save(dir+'manifest.json',rows)
save('results/phase5_extension/dataset.json',Object.fromEntries(['train','validation','test'].map(s=>[s,rows.filter(r=>r.split===s).map(({file,area,count,types,maxV})=>({file,area,count,types,maxV}))])))
