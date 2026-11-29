// 正式 QA-10 與數值平衡研究入口。
// 單局重現：node tests/balance.cjs --count 1 --start <seed> [--actions 500] [--policy tactical] [--party maggie,nurse]
// 批次角色對照：node tests/balance.cjs --suite presets --count 100 --start 1 --policy tactical --out test-results/balance-study
const fs=require('node:fs'),path=require('node:path');
const {source,git,taipei}=require('./helpers/deep-report.cjs');
const {simulate,aggregate,normalizeBuilds}=require('./helpers/deep-sim.cjs');

const ACTIVE_ROSTER=[
 {id:'maggie',label:'麥琪（律師／格鬥）',builds:[{kind:'maggie'}]},
 {id:'liao',label:'了白（調查員／槍械）',builds:[{kind:'liao'}]},
 {id:'nurse',label:'急診護理師（急救／冷靜下來）',builds:[{kind:'nurse'}]},
 {id:'guard',label:'夜班保全（夜貓子／掩護）',builds:[{kind:'guard'}]},
 {id:'cook',label:'廚師（刀工／快刀）',builds:[{kind:'cook'}]},
 {id:'veteran',label:'退伍軍人（弓弩／瞄準要害）',builds:[{kind:'veteran'}]},
 {id:'chem',label:'高中化學老師（巧手／臨時調配）',builds:[{kind:'chem'}]},
 {id:'dar',label:'妲爾（訪客／箱中靈護盾）',builds:[{kind:'dar'}]}
];

function buildReproCmd(seed,opt){
 const parts=['node tests/balance.cjs','--count 1','--start '+seed,'--actions '+opt.maxActions];
 if(opt.policy&&opt.policy!=='baseline')parts.push('--policy '+opt.policy);
 if(opt.diff&&opt.diff!=='normal')parts.push('--diff '+opt.diff);
 if(opt.rngMode&&opt.rngMode!=='engine')parts.push('--rng '+opt.rngMode);
 if(opt.reactionRate!=null&&opt.reactionRate!==0.7)parts.push('--reaction '+opt.reactionRate);
 if(opt.mode==='arena'){
  parts.push('--mode arena','--lv '+(opt.arenaLv||'A'));
  if(opt.arenaSpec&&Array.isArray(opt.arenaSpec.types))parts.push('--foes '+opt.arenaSpec.types.join(','));
 }
 if(opt.builds){
  const kinds=opt.builds.map(b=>typeof b==='string'?b:b.kind);
  const simple=opt.builds.every(b=>typeof b==='string'||Object.keys(b).every(k=>['kind','pid','name'].includes(k)));
  if(simple)parts.push('--party '+kinds.join(','));
  else parts.push('--build '+JSON.stringify(JSON.stringify(opt.builds)));
 }
 return parts.join(' ');
}

function formatSingleMarkdown(report){
 const g=report.game,o=report.options,d=report.distributions||{};
 const pct=v=>v==null?'—':(v*100).toFixed(1)+'%';
 const ci=arr=>!arr||arr[0]==null?'—':`[${(arr[0]*100).toFixed(1)}%, ${(arr[1]*100).toFixed(1)}%]`;
 const lines=[
  `# 《零號病例》QA-10 數值模擬摘要`,
  ``,
  `- 遊戲版本：\`v${g.version}／Build ${g.build}\`（commit \`${report.commit||'unknown'}\`）`,
  `- 生成成品 SHA-256：\`${g.sha256}\``,
  `- 模擬設定：模式 \`${o.mode}\`｜策略 \`${o.policy}\`｜難度 \`${o.diff}\`｜種子 \`${o.start}～${o.start+o.count-1}\`（共 ${report.seeds} 局）｜最大動作 ${o.maxActions}｜QTE 反應 ${(o.reactionSuccess*100).toFixed(0)}%｜耗時 ${report.seconds} 秒`,
  `- 隊伍配置：\`${o.partySummary}\``,
  `- 工具健康狀態：**${report.status}**（卡死 ${report.stuck}、引擎錯誤 ${report.errors}）`,
  ``,
  `## 結果與統計區間`,
  ``,
  `| 指標 | 數值 | 95% 信賴區間／分位數 |`,
  `|---|---:|---|`,
  `| 死亡率 | ${pct(report.deathRate)}（${report.deaths}/${report.seeds}） | ${ci(report.deathRateCI95)} |`,
  `| 未死率（含截尾／撤離／過關） | ${pct(report.nonDeathRate)} | ${ci(report.nonDeathRateCI95)} |`,
  `| 勝率／結局達成率 | ${pct(report.victoryOrClearRate)} | ${ci(report.victoryOrClearCI95)} |`,
  `| 達動作上限（截尾） | ${report.capped} 局 | — |`,
  `| 行動步數（平均／中位） | ${d.actions?`${d.actions.mean}／${d.actions.p50}`:'—'} | P10 ${d.actions?.p10??'—'}／P90 ${d.actions?.p90??'—'} |`,
  `| 抵達天數（平均／中位） | ${d.days?`${d.days.mean}／${d.days.p50}`:'—'} | P10 ${d.days?.p10??'—'}／P90 ${d.days?.p90??'—'} |`,
  `| 擊殺敵數（平均／中位） | ${d.kills?`${d.kills.mean}／${d.kills.p50}`:'—'} | P10 ${d.kills?.p10??'—'}／P90 ${d.kills?.p90??'—'} |`,
  `| 累計承傷（平均／中位） | ${d.damageTaken?`${d.damageTaken.mean}／${d.damageTaken.p50}`:'—'} | P10 ${d.damageTaken?.p10??'—'}／P90 ${d.damageTaken?.p90??'—'} |`
 ];
 const dc=Object.entries(report.deathCauses||{});
 if(dc.length){
  lines.push(``,`### 死因分布`,``,`| 死因 | 局數 |`,`|---|---:|`);
  const zh={hp:'生命歸零',infected:'感染滿百',mad:'壓力失控',fire:'第 12 天空襲'};
  for(const [k,n] of dc.sort((a,b)=>b[1]-a[1]))lines.push(`| ${zh[k]||k} | ${n} |`);
 }
 const locs=Object.entries(report.deathLocations||{}).sort((a,b)=>b[1]-a[1]).slice(0,8);
 if(locs.length){
  lines.push(``,`### 前段死亡熱點（最多列 8 處）`,``,`| 區域／節點 | 局數 |`,`|---|---:|`);
  for(const [k,n] of locs)lines.push(`| \`${k}\` | ${n} |`);
 }
 lines.push(``,`> 註：離線模擬使用正式引擎與可重現機器策略，用於相對比較與回歸檢測，不等同真人玩家實際死亡率。`);
 return lines.join('\n')+'\n';
}

async function run({
 count=5,
 start=1,
 maxActions=500,
 out=process.env.QA_OUT||'test-results/deep-pilot',
 faultSeed=null,
 policy='baseline',
 rngMode='engine',
 builds=null,
 diff='normal',
 mode='full',
 startNode='A1',
 goalDay=null,
 goalNode=null,
 arenaLv='A',
 arenaNode='A4',
 arenaSpec=null,
 arenaSetup=null,
 reactionRate=0.7,
 saveSeeds='all',
 mdPath=null,
 quiet=false
}={}){
 for(const [k,v,min,max] of [['count',count,1,10000],['start',start,0,4294967295],['maxActions',maxActions,20,10000]]){
  if(!Number.isInteger(v)||v<min||v>max)throw Error(k+' 超出允許範圍');
 }
 if(start+count>4294967296)throw Error('種子範圍不可溢位');
 if(!['baseline','tactical','conservative'].includes(policy))throw Error('未知的 policy：'+policy);
 if(!['engine','legacy'].includes(rngMode))throw Error('未知的 rngMode：'+rngMode);
 if(!['normal','hard','real'].includes(diff))throw Error('未知的難度：'+diff);
 if(!['full','arena'].includes(mode))throw Error('未知的模擬模式：'+mode);
 if(!(Number.isFinite(reactionRate)&&reactionRate>=0&&reactionRate<=1))throw Error('reactionRate 超出 0～1 範圍');
 if(!['all','fail','none'].includes(saveSeeds))throw Error('未知的 saveSeeds：'+saveSeeds);

 fs.mkdirSync(out,{recursive:true});
 const t=performance.now(),runs=[],game=source(),party=normalizeBuilds(builds);
 const includeTrace=saveSeeds==='all';

 for(let i=0;i<count;i++){
  const seed=start+i;
  const row=await simulate(seed,{
   maxActions,faultSeed,policy,rngMode,builds:party,diff,mode,startNode,goalDay,goalNode,arenaLv,arenaNode,arenaSpec,arenaSetup,reactionRate,
   includeTrace:includeTrace||faultSeed===seed
  });
  row.sourceSha256=game.sha256;
  row.reproduce=buildReproCmd(row.seed,{maxActions,policy,diff,rngMode,reactionRate,mode,arenaLv,arenaSpec,builds:party});
  runs.push(row);
  if(saveSeeds==='all'||(saveSeeds==='fail'&&row.status!=='PASS')){
   fs.writeFileSync(path.join(out,'seed-'+row.seed+'.json'),JSON.stringify(row,null,2));
  }
  if(!quiet)console.log(JSON.stringify({seed:row.seed,result:row.result,actions:row.actions,seconds:row.seconds,errors:row.errors.length}));
 }

 const partySummary=party.map(b=>b.kind+(b.tal?`(${b.tal}/${b.sk||'-'})`:'')).join('+');
 const report={
  schema:2,
  tool:'QA-10',
  startedAt:taipei(),
  commit:git('rev-parse','--short','HEAD'),
  game,
  options:{
   count,start,maxActions,policy,rngMode,diff,mode,partySummary,builds:party,
   ...(mode==='arena'?{arenaLv,arenaNode,arenaSpec:arenaSpec||{n:2,types:['infected']}}:{startNode,goalDay,goalNode}),
   reactionSuccess:reactionRate,password:'取消',godmode:false,saveSeeds
  },
  seconds:+((performance.now()-t)/1000).toFixed(3),
  ...aggregate(runs),
  status:runs.every(r=>r.status==='PASS')?'PASS':'FAIL',
  runs
 };
 fs.writeFileSync(path.join(out,'balance.json'),JSON.stringify(report,null,2));
 const md=formatSingleMarkdown(report);
 fs.writeFileSync(mdPath?path.resolve(mdPath):path.join(out,'balance.md'),md);
 return report;
}

async function runSuite({
 suite='presets',
 count=100,
 start=1,
 maxActions=500,
 policy='tactical',
 diff='normal',
 reactionRate=0.7,
 out='test-results/balance-suite',
 mdPath=null
}={}){
 fs.mkdirSync(out,{recursive:true});
 const t0=performance.now(),game=source(),commit=git('rev-parse','--short','HEAD');
 const entries=suite==='squads'?[
  {id:'solo_maggie',label:'單人：麥琪',builds:[{kind:'maggie'}]},
  {id:'duo_maggie_nurse',label:'雙人：麥琪＋護理師',builds:[{kind:'maggie'},{kind:'nurse'}]},
  {id:'duo_liao_guard',label:'雙人：了白＋夜班保全',builds:[{kind:'liao'},{kind:'guard'}]},
  {id:'trio_balanced',label:'三人：麥琪＋了白＋護理師',builds:[{kind:'maggie'},{kind:'liao'},{kind:'nurse'}]}
 ]:ACTIVE_ROSTER;

 const groups=[];
 for(const item of entries){
  const subOut=path.join(out,item.id);
  const r=await run({
   count,start,maxActions,policy,diff,reactionRate,builds:item.builds,
   saveSeeds:'fail',out:subOut,quiet:true
  });
  const {runs:_omit,...summary}=r;
  groups.push({id:item.id,label:item.label,...summary});
  console.log(JSON.stringify({group:item.id,seeds:r.seeds,deathRate:r.deathRate,avgActions:r.averageSurvivalActions,avgDays:r.distributions.days.mean,avgKills:r.distributions.kills.mean,seconds:r.seconds,status:r.status}));
 }

 const totalSeconds=+((performance.now()-t0)/1000).toFixed(3);
 const suiteReport={
  schema:1,
  tool:'QA-10-suite',
  suite,
  generatedAt:taipei(),
  commit,
  game,
  options:{count,start,maxActions,policy,diff,reactionSuccess:reactionRate},
  seconds:totalSeconds,
  status:groups.every(g=>g.status==='PASS')?'PASS':'FAIL',
  groups
 };
 fs.writeFileSync(path.join(out,'suite.json'),JSON.stringify(suiteReport,null,2));

 const pct=v=>v==null?'—':(v*100).toFixed(1)+'%';
 const ci=arr=>!arr||arr[0]==null?'—':`${(arr[0]*100).toFixed(0)}–${(arr[1]*100).toFixed(0)}%`;
 const mdLines=[
  `# 《零號病例》角色與配隊基準模擬報告（${suite==='squads'?'小隊規模對照':'現有角色對照'}）`,
  ``,
  `- **遊戲版本**：\`v${game.version}／Build ${game.build}\`（commit \`${commit||'unknown'}\`）`,
  `- **成品 SHA-256**：\`${game.sha256}\``,
  `- **配對種子設定**：每組皆使用相同種子 \`${start}～${start+count-1}\`（每組 **${count} 局**，最大動作 ${maxActions}）`,
  `- **策略與環境**：\`${policy}\`（自動裝填／清卡彈／技能與特殊欄道具／防具穿戴／傷勢醫療照護）｜難度 \`${diff}\`｜QTE 反應 ${(reactionRate*100).toFixed(0)}%｜總耗時 **${totalSeconds} 秒**`,
  `- **工具檢查狀態**：**${suiteReport.status}**（全組卡死 0、引擎錯誤 0 才算通過）`,
  ``,
  `## 各組表現摘要`,
  ``,
  `| 角色／配隊 | 死亡率（95% CI） | 截尾／未死 | 步數（均／中位） | 天數（均／P90） | 擊殺（均） | 承傷（均） | 耗時 |`,
  `|---|---:|---:|---:|---:|---:|---:|---:|`
 ];
 for(const g of groups){
  const d=g.distributions;
  mdLines.push(`| ${g.label} | ${pct(g.deathRate)}（${ci(g.deathRateCI95)}） | ${g.capped}/${g.seeds-g.deaths} | ${d.actions.mean}／${d.actions.p50} | ${d.days.mean}／${d.days.p90} | ${d.kills.mean} | ${d.damageTaken.mean} | ${g.seconds}s |`);
 }
 mdLines.push(
  ``,
  `## 解讀說明`,
  `- **配對種子公平比較**：各組以相同初始 \`G.sd\` 開局；因不同角色檢定能力、武器射程與分支選擇不同，中後段事件與亂數流會自然分岔。`,
  `- **截尾樣本**：達 ${maxActions} 動作上限而尚未死亡或進結局者計入「截尾」，不視為工具錯誤。`,
  `- **用途邊界**：本表用於後續「天賦與技能第一階段＋輔助道具」調整前後的 A/B 對照基準，不等同真人玩家實際通關率。`,
  `- **單局重現範例**：\`node tests/balance.cjs --count 1 --start 1 --actions ${maxActions} --policy ${policy} --party maggie\``
 );
 const md=mdLines.join('\n')+'\n';
 fs.writeFileSync(mdPath?path.resolve(mdPath):path.join(out,'suite.md'),md);
 return suiteReport;
}

function parseCliArgs(argv){
 const allowed=new Set(['--count','--start','--actions','--policy','--preset','--party','--build','--diff','--mode','--foes','--lv','--reaction','--rng','--save-seeds','--out','--md','--suite']);
 const map=new Map();
 for(let i=0;i<argv.length;i+=2){
  const k=argv[i],v=argv[i+1];
  if(!allowed.has(k)||v==null||v.startsWith('--'))throw Error('未知或缺少數值的參數：'+k);
  map.set(k,v);
 }
 const intArg=(k,d)=>map.has(k)?Number(map.get(k)):d;
 let builds=null;
 if(map.has('--build'))builds=JSON.parse(map.get('--build'));
 else if(map.has('--party'))builds=map.get('--party').split(',').filter(Boolean).map(k=>({kind:k.trim()}));
 else if(map.has('--preset'))builds=[{kind:map.get('--preset').trim()}];

 const foes=map.has('--foes')?map.get('--foes').split(',').map(s=>s.trim()).filter(Boolean):null;
 return {
  suite:map.get('--suite')||null,
  count:intArg('--count',map.has('--suite')?100:5),
  start:intArg('--start',1),
  maxActions:intArg('--actions',500),
  policy:map.get('--policy')||(map.has('--suite')?'tactical':'baseline'),
  rngMode:map.get('--rng')||'engine',
  builds,
  diff:map.get('--diff')||'normal',
  mode:map.get('--mode')||'full',
  arenaLv:map.get('--lv')||'A',
  arenaSpec:foes?{n:foes.length,types:foes}:null,
  reactionRate:map.has('--reaction')?Number(map.get('--reaction')):0.7,
  saveSeeds:map.get('--save-seeds')||'all',
  out:map.get('--out')||(process.env.QA_OUT||'test-results/deep-pilot'),
  mdPath:map.get('--md')||null
 };
}

if(require.main===module){
 try{
  const opt=parseCliArgs(process.argv.slice(2));
  const task=opt.suite?runSuite(opt):run(opt);
  task.then(r=>{
   if(opt.suite){
    console.log(JSON.stringify({status:r.status,suite:r.suite,groups:r.groups.length,seconds:r.seconds}));
   }else{
    console.log(JSON.stringify({status:r.status,seeds:r.seeds,seconds:r.seconds,deathRate:r.deathRate,deathRateCI95:r.deathRateCI95,averageSurvivalActions:r.averageSurvivalActions,stuck:r.stuck,errors:r.errors}));
   }
   process.exitCode=r.status==='PASS'?0:1;
  }).catch(e=>{console.error(e.stack);process.exitCode=3});
 }catch(e){
  console.error(e.message);
  process.exitCode=3;
 }
}

module.exports={run,runSuite,parseCliArgs,ACTIVE_ROSTER};
