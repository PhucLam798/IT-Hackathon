import {selectorVector} from '../core/controller.js'
import {V2} from '../phase4_bkr_v2/configs.mjs'
import {neighbors,choose,predict,configs,mean} from './model.mjs'
import {dir,read} from './base.mjs'
const cache={}
export function decide({model,method},stat,{threshold,epsilon}){
 const x=selectorVector(stat),d=mean(neighbors(model,x).map(p=>p.d))
 const scores=predict(model,x,method),raw=choose(scores)
 const gain=(scores[0][0]-scores[raw][0])/9000000
 const reason=d>threshold?'distance':raw!==0&&gain<epsilon?'margin':null
 return {raw,d,gain,reason,choice:reason?0:raw}
}
export function deploy(mode,stat){
 const tag=mode.endsWith('_checked')?'_checked':''
 mode=mode.replace('_checked','')
 cache[tag]??={t:read(dir+'train_t1'+tag+'.json'),g:read(dir+'guard_params'+tag+'.json'),prior:read(dir+'train_t2'+tag+'.json').prior}
 const {t,g,prior}=cache[tag]
 const info=decide(t,stat,g)
 if(mode==='off'){info.choice=info.raw;info.reason=null}
 const ns=neighbors({points:g.points,sd:t.model.sd},selectorVector(stat))
 info.expected=mean(ns.map(p=>p.density))
 info.switched=false
 return {params:{...configs[info.choice].params,...V2,opPrior:prior},info,
  inspect(density,elapsed){
   if(mode==='on'&&density<info.expected-g.delta){
    info.switched=true;info.switchTime=elapsed
   }
  },
  // x[4] = timeSpent/elapsed, x[1] = k/K. Both denominators are shared.
  // Returning this arm only changes allocation. The packers remain in solve().
  rule(ctx){
   const cost=ctx.map(x=>x[4]/Math.sqrt(x[1]))
   return cost.indexOf(Math.min(...cost))
  }}
}
