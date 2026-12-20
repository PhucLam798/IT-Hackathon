import {portfolio,V2} from '../phase4_bkr_v2/configs.mjs'
import {manifest,old,batch,dump,features,save,note} from './base.mjs'
const train=[...new Set(old.map(x=>x.file))]
const ids=Array.from({length:12},(_,i)=>'set_'+String(i*80+3).padStart(6,'0')+'.json').filter(f=>!train.includes(f))
const sets=[...manifest.filter(x=>x.split!=='test'),...ids.map(file=>({file,split:'val'}))]
const long=[...train.filter((_,i)=>i%4===0).map(file=>({file,split:'train'})),...sets.filter(x=>x.split==='train'&&/[02]\.json/.test(x.file)),...sets.filter(x=>x.split==='val').slice(0,4),...sets.filter(x=>x.old&&/00.json/.test(x.file))]
if(long.length!==40)throw Error(long.length)
const grid=(files,limit)=>files.flatMap(({file,split})=>portfolio().map(({name,params})=>({file,split,config:name,params:{...params,...V2},seed:1,limit})))
const a=await batch('collect_60',grid(sets,60))
const all=old.map(({ops,...r})=>({...r,limit:60,split:'train',stat:features(r.file),runtime:r.time,t95:null,marks:null,legacy:true})).concat(a)
dump('collect_60',all)
const b=await batch('collect_120',grid(long,120))
dump('collect_120',b)
const best=rows=>rows.filter(x=>x.valid).sort((a,b)=>a.WA-b.WA||a.timeToBest-b.timeToBest)[0]
const pairs=long.map(({file})=>{
 const x=best(all.filter(r=>r.file===file)),y=b.filter(r=>r.file===file),z=best(y),u=y.find(r=>r.config===x?.config&&r.valid)
 return {file,c60:x?.config,c120:z?.config,same:x?.config===z?.config,regret:u?u.WA-z.WA:null}
})
save('collect_transfer',pairs)
note('Bước 2 xong. Cùng lựa chọn '+pairs.filter(x=>x.same).length+'/40. Chuẩn bị bước 3.')
