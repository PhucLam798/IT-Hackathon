import {Pool} from '../common/pool.mjs'
import fs from 'node:fs'
const pool=new Pool(11)
const rows=JSON.parse(fs.readFileSync('data/ood_ext/manifest.json')).filter(x=>!x.old&&x.split!=='test')
const out=await Promise.all(rows.map(({file})=>pool.run('solveFile',{file:'data/ood_ext/'+file,params:{timeLimit:10,threads:1}})))
await pool.close()
fs.writeFileSync('results/phase5_extension/dataset_check.json',JSON.stringify(out),{flag:'wx'})
console.log(out.length,out.filter(x=>!(x.valid&&x.strictValid&&x.n===x.nValid&&x.n>0&&x.minGap>=1.0001)).map(x=>[x.file,x.minGap,x.n]))
