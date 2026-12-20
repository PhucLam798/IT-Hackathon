import {portfolio,V2} from '../phase4_bkr_v2/configs.mjs'
import {batch,read,dir,save,dump,note} from './base.mjs'
import {checkSolution} from '../core/checker.js'
import assert from 'node:assert/strict'
const old=read(dir+'collect_60.json')
const bad=old.filter(r=>Math.abs(9e6-r.setArea*r.n-r.WA)>1e-5)
assert.equal(bad.length,1)
const {file,config,split,seed,limit}=bad[0]
assert.equal(file,'disks3.json')
const [r]=await batch('collect_recheck',[{file,config,split,seed,limit,recheck:true,params:{...portfolio().find(c=>c.name===config).params,...V2}}])
const c=checkSolution(read('data/ood_ext/'+file),read(dir+'collect_recheck_solution.json'))
assert(r.valid&&c.strictValid&&c.minGap>=1.0001&&c.nValid===r.n&&c.WA===r.WA)
save('collect_quarantine',{excluded:bad[0],reason:'WA inconsistent with n',replacement:r,independentCheck:c})
dump('collect_60_checked',old.map(x=>x===bad[0]?r:x))
note('Đã đối chiếu lại disks3 K4 với checker độc lập. n='+c.nValid+', WA='+c.WA+'.')
console.log(c.nValid,c.WA,c.minGap)
