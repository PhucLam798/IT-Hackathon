// node phase1_foundation/e_score_speed.mjs --files 50 --threads 11 --params results/phase3/t1_best_params.json
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from '../common/pool.mjs';
import { parseArgs, selectFiles, RESULTS_DIR, writeResults, quantile, mdTable, readJson } from '../common/util.mjs';

const args = parseArgs(process.argv.slice(2), { files: 50, threads: 11, params: path.join(RESULTS_DIR,'phase3/t1_best_params.json') });
const files = selectFiles({files: args.files});
const limits = [5,10,20,30,60,90,120];
const names = ['GLS toàn tấm','BKR thuần','BKR + T1','BKR + T1 + T2'];
const paramsFile = path.resolve(args.params);
const journal = path.join(RESULTS_DIR,'phase1/score_speed.jsonl');
const tasks = limits.flatMap(limit => files.flatMap(file => names.map((config,i) => ({
  file, config, limit, paramsFile: i >= 2 ? paramsFile : null,
  params: { algo: i ? 'bkr' : 'full', controller: i === 3 ? 'bandit' : 'rule', timeLimit: limit, seed: 1, threads: 1 }
}))));
const key = r => [path.basename(r.file),r.config,r.limit].join('/');
const readRuns = () => fs.readFileSync(journal,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);

async function run() {
  const finished = new Set(args.resume ? readRuns().map(key) : []);
  const queue = tasks.filter(t => !finished.has(key(t)));
  const fd = fs.openSync(journal,args.resume ? 'a' : 'wx');
  const start = performance.now();
  const pool = new Pool(args.threads);
  let done = finished.size;
  async function lane() {
    let first = true;
    while (queue.length) {
      const {file,config,limit,params,paramsFile} = queue.shift();
      const row = {file:path.basename(file),config,limit,...params, coldStart:first};
      try {
        const benchmark = {paramsFile,start:first ? start : performance.now()};
        const r = await pool.run('solveFile',{file,params,benchmark});
        const {stats,timeline,time,timeToBest,...data} = r;
        const valid = r.events.filter(e=>e.valid);
        const last = valid.at(-1);
        Object.assign(row,data,{solverTime:time, overtime:r.elapsed>limit, outputLate:r.outputTime>limit,
          first:valid[0]?.t, t95:valid.find(e=>e.n>=Math.ceil(95*r.n/100))?.t, timeToBest:last?.t});
        if (!r.valid || !r.strictValid || r.minGap<1.0001 || r.n!==r.nValid || last?.n!==r.n)
          row.error='checker';
        if (valid.length!==r.events.length) row.rejected=r.events.length-valid.length;
      } catch(e) {row.error=String(e);}
      first=false;
      row.score = row.error || row.overtime ? null : row.n;
      row.finished = new Date().toISOString();
      fs.writeSync(fd,JSON.stringify(row)+'\n');
      console.log(row.finished,++done+'/'+tasks.length,key(row),row.elapsed,'n='+row.n,
        row.error || row.overtime || row.rejected ? 'WARNING '+JSON.stringify(row) : 'OK');
    }
  }
  try { await Promise.all(Array.from({length:args.threads},lane)); }
  finally { await pool.close(); fs.closeSync(fd); }
  console.log('wallSeconds',(performance.now()-start)/1000);
}

if (!args.report) await run();

const rows = readRuns();
const index = new Map(rows.map(r=>[key(r),r]));
if (rows.length!==tasks.length || tasks.some(t=>!index.has(key(t)))) throw Error('Lưới chưa đủ hoặc trùng lượt');
const runs = tasks.map(t=>index.get(key(t)));
const med = a => a.length ? quantile(a,0.5) : null;
const sum = a => a.reduce((s,x)=>s+x,0);
const group = (limit,config) => runs.filter(r=>r.config===config && r.limit===limit);
const scored = (limit,config) => group(limit,config).filter(r=>r.score!=null);
const scores = names.flatMap(config=>limits.map(limit=>{
  const all = group(limit,config);
  const ok = scored(limit,config);
  const checked = all.filter(r=>!r.error);
  return {config,limit,sumN:sum(ok.map(r=>r.score)),utilPct:med(ok.map(r=>100*r.util)),
    count:ok.length,checked:checked.length,checkedN:sum(checked.map(r=>r.n)),
    outputN:sum(checked.filter(r=>!r.outputLate).map(r=>r.n)),
    overtime:all.filter(r=>r.overtime).length,outputLate:all.filter(r=>r.outputLate).length,
    errors:all.length-checked.length};
}));
const get = (limit,config)=>scores.find(s=>s.limit===limit && s.config===config);
const events = r=>r.events.filter(e=>e.valid);
const reach = (r,n)=>events(r).find(e=>e.n>=n).t;
const pairs = (limit,configs)=>files.map(file=>configs.map(config=>index.get(key({file,config,limit}))))
  .filter(pair=>pair.every(r=>r.score!=null));
const shared = pairs(120,names);
const speed = names.map((config,i)=>{
  const ok = scored(120,config);
  const result = {config,count:ok.length};
  for (const k of ['first','t95','timeToBest','elapsed','outputTime','loadMs','controllerMs'])
    result[k]=med(ok.map(r=>r[k]).filter(Number.isFinite));
  result.common = med(shared.map(rs=>reach(rs[i],Math.min(...rs.map(r=>r.score)))));
  return result;
});
const labels=['Điểm cao hơn, nhanh hơn','Điểm cao hơn, chậm hơn','Điểm bằng, nhanh hơn',
  'Điểm bằng, chậm hơn','Điểm thấp hơn','Hòa hoàn toàn','Điểm cao hơn, cùng thời gian','Không đủ hai lượt tính điểm'];
const comparison = [20,120].map(limit=>{
  const counts=labels.map(()=>0);
  const matched=pairs(limit,[names[1],names[3]]);
  counts[7]=files.length-matched.length;
  const byFile=matched.map(([base,ai])=>{
    const dn=ai.score-base.score, dt=ai.timeToBest-base.timeToBest;
    const category=dn<0 ? 4 : dt===0 ? (dn ? 6 : 5) : (dn ? 0 : 2)+(dt>0 ? 1 : 0);
    counts[category]++;
    return {file:ai.file,category,dn,dt,elapsedDelta:ai.elapsed-base.elapsed};
  });
  const delta=sum(byFile.map(r=>r.dn));
  return {limit,counts,delta,pct:100*delta/sum(matched.map(rs=>rs[0].score)),
    elapsedDelta:med(byFile.map(r=>r.elapsedDelta)),bestDelta:med(byFile.map(r=>r.dt)),byFile};
});
// Dùng các file tính điểm ở cả bảy mốc để sự thay đổi số lượt quá hạn không tạo tăng giả.
const gains = names.map(config=>{
  const matched=files.map(file=>limits.map(limit=>index.get(key({file,limit,config}))))
    .filter(rs=>rs.every(r=>r.score!=null));
  const totals=limits.map((_,j)=>sum(matched.map(rs=>rs[j].score)));
  const changes=totals.slice(1).map((x,i)=>100*(x-totals[i])/totals[i]);
  const j=changes.findIndex((_,i)=>changes.slice(i).every(x=>x<0.5));
  return {config,count:matched.length,totals,changes,from:j<0 ? null : limits[j]};
});
const decimal = (x,d=3)=>x==null?'—':x.toFixed(d).replace('.',',');
const tables=[
  [['Phiên bản',...limits.map(t=>t+' s')],names.map(name=>[name,...limits.map(t=>{
    const s=get(t,name);
    return [s.sumN,decimal(s.utilPct,2)+'%',s.count].join(' / ');
  })])],
  [['Phiên bản','Đầu (s)','95% (s)','Tốt nhất (s)','Tổng (s)','Nạp T1 (ms)','T2 (ms)','Cùng đích (s)'],
    speed.map(s=>[s.config,...['first','t95','timeToBest','elapsed','loadMs','controllerMs','common'].map(k=>decimal(s[k]))])],
  [['So với BKR thuần','20 s','120 s'],labels.map((l,i)=>[l,...comparison.map(c=>c.counts[i])]).filter((a,i)=>i<5||a[1]||a[2])]
];
const notes=[
  'Σn / tỷ lệ sử dụng trung vị / số lượt tính điểm. Mỗi giới hạn chạy riêng. Cùng '+files.length+' mẫu, seed 1, một luồng/lượt, '+args.threads+' worker.',
  'Trung vị ở 120 s. Đích chung trên từng mẫu là n cuối nhỏ nhất của bốn phiên bản ('+shared.length+' mẫu). T1 chọn ngoại tuyến, chi phí chọn chưa đo được. T2 đo khởi tạo, pick và update của UCB1.',
  'BKR + T1 + T2 so với BKR thuần. Nhanh hơn khi đạt n cuối sớm hơn. So thời gian chưa làm tròn.'
];
const md=['# Phase 1.1 – Score & Speed Benchmark','',
  'Tính giờ từ lúc giao việc (gồm khởi động Pool ở lượt đầu mỗi worker), đọc đề, giải, xuất và kiểm tra nghiệm cuối. Hậu kiểm các sự kiện riêng sau lượt giải. Chỉ tính điểm khi đúng hạn, valid, đủ n và khe ≥ 1,0001 mm. Thời điểm là lúc sinh nghiệm đã được hậu kiểm. Mốc 95% dùng ceil(95 × n / 100).','',
  ...tables.flatMap(([h,b],i)=>['## Bảng '+(i+1),'',notes[i],'',mdTable(h,b),'']),
  '## Đối chiếu thời hạn','',mdTable(['Phiên bản','s','Qua checker','Σn qua checker','Σn xuất đúng hạn','Xuất muộn','Quá hạn cả kiểm tra','Lỗi'],
    scores.map(s=>[s.config,s.limit,s.checked,s.checkedN,s.outputN,s.outputLate,s.overtime,s.errors])),'',
  '## Chênh lệch ghép cặp và mức tăng liên tiếp','',
  ...comparison.map(c=>'- '+c.limit+' s, AI so với BKR thuần trên '+c.byFile.length+' cặp, ΔΣn = '+c.delta+' ('+decimal(c.pct)+'%), trung vị Δ tổng thời gian = '+decimal(c.elapsedDelta,6)+' s, Δ thời gian đạt điểm cuối = '+decimal(c.bestDelta,6)+' s.'),
  ...gains.map(g=>'- '+g.config+' ('+g.count+' mẫu đủ bảy mốc), mức tăng so với mốc trước (%) '+g.changes.map(x=>decimal(x)).join(' / ')+'. Các khoảng sau đều tăng dưới 0,5% kể từ '+(g.from?g.from+' s':'mốc chưa xác định')+'.'),
  '', 'Một seed, cắt giờ theo đồng hồ thực. Với các chênh lệch nhỏ, chưa phân biệt được tác động của cấu hình và nhiễu thời gian.'].join('\n');
const json={names,limits,tuned:readJson(paramsFile).params,threads:args.threads,scores,speed,labels,comparison,gains,tables,notes,runs};
const csv=runs.map(r=>Object.fromEntries(('file config limit algo controller seed threads coldStart score n nValid valid strictValid minGap util WA first t95 timeToBest solverTime outputTime elapsed loadMs controllerMs outputLate overtime rejected error finished').split(' ').map(k=>[k,r[k]])));
writeResults('phase1','score_speed',{json,csv,md});
console.log(md);
