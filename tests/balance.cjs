// 正式 QA-10 與數值平衡研究入口。
// 單局重現：node tests/balance.cjs --config <repro-config.json|seed-N.json|balance.json> --start <seed> --count 1
// 批次角色對照：node tests/balance.cjs --suite presets --count 100 --start 1 --policy tactical --out test-results/balance-study
const fs=require('node:fs'),path=require('node:path');
const {source,git,taipei}=require('./helpers/deep-report.cjs');
const {simulate,aggregate,normalizeBuilds,classifyOutcome,POLICY_VERSION}=require('./helpers/deep-sim.cjs');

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

const CONFIG_ALLOWED_KEYS=new Set([
 'count','start','maxActions','faultSeed','policy','rngMode','builds','diff','mode',
 'startNode','goalDay','goalNode','arenaLv','arenaNode','arenaSpec','arenaSetup',
 'reactionRate','saveSeeds'
]);

const RUN_ALLOWED_KEYS=new Set([...CONFIG_ALLOWED_KEYS,'out','mdPath','quiet','configPath']);

function buildProvenance(game){
 return {
  tool:'QA-10',
  schema:3,
  toolCommit:git('rev-parse','HEAD'),
  toolCommitShort:git('rev-parse','--short','HEAD'),
  dirty:!!git('status','--porcelain'),
  gameVersion:game.version,
  gameBuild:game.build,
  gameSha256:game.sha256,
  nodeVersion:process.version,
  platform:process.platform,
  policyVersion:POLICY_VERSION
 };
}

function buildRunConfig(opt,party){
 const cfg={
  maxActions:opt.maxActions,
  policy:opt.policy,
  rngMode:opt.rngMode,
  diff:opt.diff,
  mode:opt.mode,
  builds:party,
  reactionRate:opt.reactionRate
 };
 if(opt.mode==='arena'){
  cfg.arenaLv=opt.arenaLv;
  cfg.arenaNode=opt.arenaNode;
  cfg.arenaSpec=opt.arenaSpec||{n:2,types:['infected']};
  cfg.arenaSetup=opt.arenaSetup||null;
 }else{
  cfg.startNode=opt.startNode;
  cfg.goalDay=opt.goalDay??null;
  cfg.goalNode=opt.goalNode??null;
 }
 return cfg;
}

function loadConfigFile(cfgPath){
 const abs=path.resolve(cfgPath);
 if(!fs.existsSync(abs))throw Error('找不到設定檔：'+cfgPath);
 const parsed=JSON.parse(fs.readFileSync(abs,'utf8'));
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('設定檔格式必須為 JSON 物件');
 const raw=parsed.config&&typeof parsed.config==='object'&&!Array.isArray(parsed.config)?parsed.config:parsed;
 for(const k of Object.keys(raw)){
  if(!CONFIG_ALLOWED_KEYS.has(k))throw Error('設定檔含未知欄位：'+k);
 }
 const defaultStart=Number.isInteger(parsed.seed)?parsed.seed:(Number.isInteger(raw.start)?raw.start:1);
 const defaultCount=Number.isInteger(parsed.seed)?1:(Number.isInteger(raw.count)?raw.count:1);
 return {raw,defaultStart,defaultCount,abs};
}

function buildReproCmd(configFile,seed){
 return `node tests/balance.cjs --config ${JSON.stringify(configFile)} --start ${seed} --count 1`;
}

function formatSingleMarkdown(report){
 const g=report.game,o=report.options,d=report.distributions||{},c=report.counts||{attempted:report.seeds,valid:report.validSeeds,invalid:report.invalidSeeds||0};
 const pct=v=>v==null?'—':(v*100).toFixed(1)+'%';
 const ci=arr=>!arr||arr[0]==null?'—':`[${(arr[0]*100).toFixed(1)}%, ${(arr[1]*100).toFixed(1)}%]`;
 const lines=[
  `# 《零號病例》QA-10 數值模擬摘要`,
  ``,
  `- 遊戲版本：\`v${g.version}／Build ${g.build}\`（工具 commit \`${report.commit||'unknown'}\`${report.provenance?.dirty?'・含未提交修改':''}）`,
  `- 生成成品 SHA-256：\`${g.sha256}\``,
  `- 模擬設定：模式 \`${o.mode}\`｜策略 \`${o.policy}\`（\`${report.provenance?.policyVersion||POLICY_VERSION}\`）｜難度 \`${o.diff}\`｜種子 \`${o.start}～${o.start+o.count-1}\`（嘗試 ${c.attempted}／有效 ${c.valid}／無效 ${c.invalid}）｜最大動作 ${o.maxActions}｜QTE 反應 ${(o.reactionSuccess*100).toFixed(0)}%｜耗時 ${report.seconds} 秒`,
  `- 隊伍配置：\`${o.partySummary}\``,
  `- 工具健康狀態：**${report.status}**（卡死 ${report.stuck}、引擎錯誤 ${report.errors}、未識別結果 ${report.unknown||0}）`,
  ``,
  `## 結果與統計區間（有效局分母 N＝${c.valid}）`,
  ``,
  `| 指標 | 數值 | 95% 信賴區間／分位數 |`,
  `|---|---:|---|`,
  `| 死亡率 | ${pct(report.deathRate)}（${report.deaths}/${c.valid}） | ${ci(report.deathRateCI95)} |`,
  `| 未死率（含截尾／撤離／目標／過關） | ${pct(report.nonDeathRate)} | ${ci(report.nonDeathRateCI95)} |`,
  `| 勝率／通關結局率 | ${pct(report.victoryOrClearRate)} | ${ci(report.victoryOrClearCI95)} |`,
  `| 撤離率 | ${pct(report.evacuatedRate)}（${report.evacuated||0}/${c.valid}） | ${ci(report.evacuatedCI95)} |`,
  `| 達動作上限（截尾） | ${report.capped} 局 | — |`,
  `| 行動步數（平均／中位） | ${d.actions&&d.actions.mean!=null?`${d.actions.mean}／${d.actions.p50}`:'—'} | P10 ${d.actions?.p10??'—'}／P90 ${d.actions?.p90??'—'} |`,
  `| 抵達天數（平均／中位） | ${d.days&&d.days.mean!=null?`${d.days.mean}／${d.days.p50}`:'—'} | P10 ${d.days?.p10??'—'}／P90 ${d.days?.p90??'—'} |`,
  `| 擊殺敵數（平均／中位） | ${d.kills&&d.kills.mean!=null?`${d.kills.mean}／${d.kills.p50}`:'—'} | P10 ${d.kills?.p10??'—'}／P90 ${d.kills?.p90??'—'} |`,
  `| 累計承傷（平均／中位） | ${d.damageTaken&&d.damageTaken.mean!=null?`${d.damageTaken.mean}／${d.damageTaken.p50}`:'—'} | P10 ${d.damageTaken?.p10??'—'}／P90 ${d.damageTaken?.p90??'—'} |`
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

async function run(rawOpt={}){
 if(!rawOpt||typeof rawOpt!=='object'||Array.isArray(rawOpt))throw Error('run 參數必須為物件');
 for(const k of Object.keys(rawOpt)){
  if(!RUN_ALLOWED_KEYS.has(k))throw Error('未知的設定欄位：'+k);
 }
 let eff=rawOpt;
 if(rawOpt.configPath){
  const loaded=loadConfigFile(rawOpt.configPath);
  eff={
   ...loaded.raw,
   count:rawOpt.count!==undefined?rawOpt.count:loaded.defaultCount,
   start:rawOpt.start!==undefined?rawOpt.start:loaded.defaultStart,
   saveSeeds:rawOpt.saveSeeds!==undefined?rawOpt.saveSeeds:(loaded.raw.saveSeeds||'all'),
   out:rawOpt.out,
   mdPath:rawOpt.mdPath,
   quiet:rawOpt.quiet,
   ...(rawOpt.faultSeed!==undefined?{faultSeed:rawOpt.faultSeed}:{})
  };
 }
 const {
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
 }=eff;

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
 if(mode==='full'&&(eff.arenaSpec!=null||eff.arenaSetup!=null||eff.arenaLv!==undefined||eff.arenaNode!==undefined)){
  throw Error('full 模式不可搭配 arena 專屬參數');
 }
 if(mode==='arena'&&(eff.goalDay!=null||eff.goalNode!=null||eff.startNode!==undefined)){
  throw Error('arena 模式不可搭配 full 專屬參數');
 }

 const outDir=path.resolve(out);
 fs.mkdirSync(outDir,{recursive:true});
 const t=performance.now(),runs=[],game=source(),provenance=buildProvenance(game),party=normalizeBuilds(builds);
 const config=buildRunConfig({maxActions,policy,rngMode,diff,mode,startNode,goalDay,goalNode,arenaLv,arenaNode,arenaSpec,arenaSetup,reactionRate},party);
 const configFile=path.join(outDir,'repro-config.json');
 fs.writeFileSync(configFile,JSON.stringify(config,null,2));
 const includeTrace=saveSeeds==='all';
 const simBase=mode==='arena'
  ?{maxActions,faultSeed,policy,rngMode,builds:party,diff,mode,arenaLv,arenaNode,arenaSpec:config.arenaSpec,arenaSetup:config.arenaSetup,reactionRate}
  :{maxActions,faultSeed,policy,rngMode,builds:party,diff,mode,startNode,goalDay,goalNode,reactionRate};

 for(let i=0;i<count;i++){
  const seed=start+i;
  const row=await simulate(seed,{
   ...simBase,
   includeTrace
  });
  row.sourceSha256=game.sha256;
  row.provenance=provenance;
  row.config=config;
  row.reproduce=buildReproCmd(configFile,row.seed);
  runs.push(row);
  const isInvalid=row.status!=='PASS'||classifyOutcome(row)==='unknown';
  if(saveSeeds==='all'||(saveSeeds==='fail'&&isInvalid)){
   fs.writeFileSync(path.join(outDir,'seed-'+row.seed+'.json'),JSON.stringify(row,null,2));
  }
  if(!quiet)console.log(JSON.stringify({seed:row.seed,result:row.result,actions:row.actions,seconds:row.seconds,errors:row.errors.length}));
 }

 const partySummary=party.map(b=>b.kind+(b.tal?`(${b.tal}/${b.sk||'-'})`:'')).join('+');
 const agg=aggregate(runs);
 const report={
  schema:3,
  tool:'QA-10',
  startedAt:taipei(),
  commit:provenance.toolCommitShort,
  provenance,
  game,
  config,
  options:{
   count,start,maxActions,policy,rngMode,diff,mode,partySummary,builds:party,
   ...(mode==='arena'?{arenaLv,arenaNode,arenaSpec:config.arenaSpec,arenaSetup:config.arenaSetup}:{startNode,goalDay,goalNode}),
   reactionSuccess:reactionRate,password:'取消',godmode:false,saveSeeds
  },
  seconds:+((performance.now()-t)/1000).toFixed(3),
  ...agg,
  runs
 };
 fs.writeFileSync(path.join(outDir,'balance.json'),JSON.stringify(report,null,2));
 const md=formatSingleMarkdown(report);
 fs.writeFileSync(mdPath?path.resolve(mdPath):path.join(outDir,'balance.md'),md);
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
 if(!['presets','squads'].includes(suite))throw Error('未知的 suite：'+suite);
 fs.mkdirSync(out,{recursive:true});
 const t0=performance.now(),game=source(),provenance=buildProvenance(game),commit=provenance.toolCommitShort;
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
  schema:3,
  tool:'QA-10-suite',
  suite,
  generatedAt:taipei(),
  commit,
  provenance,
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
  `- **工具檢查狀態**：**${suiteReport.status}**（全組卡死 0、引擎錯誤 0、未識別結果 0 才算通過）`,
  ``,
  `## 各組表現摘要`,
  ``,
  `| 角色／配隊 | 死亡率（95% CI） | 截尾／未死 | 步數（均／中位） | 天數（均／P90） | 擊殺（均） | 承傷（均） | 耗時 |`,
  `|---|---:|---:|---:|---:|---:|---:|---:|`
 ];
 for(const g of groups){
  const d=g.distributions;
  mdLines.push(`| ${g.label} | ${pct(g.deathRate)}（${ci(g.deathRateCI95)}） | ${g.capped}/${g.validSeeds-g.deaths} | ${d.actions.mean??'—'}／${d.actions.p50??'—'} | ${d.days.mean??'—'}／${d.days.p90??'—'} | ${d.kills.mean??'—'} | ${d.damageTaken.mean??'—'} | ${g.seconds}s |`);
 }
 mdLines.push(
  ``,
  `## 解讀說明`,
  `- **配對種子公平比較**：各組以相同初始 \`G.sd\` 開局；因不同角色檢定能力、武器射程與分支選擇不同，中後段事件與亂數流會自然分岔。`,
  `- **截尾樣本**：達 ${maxActions} 動作上限而尚未死亡或進結局者計入「截尾」，不視為工具錯誤。`,
  `- **用途邊界**：本表用於後續「天賦與技能第一階段＋輔助道具」調整前後的 A/B 對照基準，不等同真人玩家實際通關率。`,
  `- **單局重現範例**：\`node tests/balance.cjs --config ${JSON.stringify(path.join(out,entries[0].id,'repro-config.json'))} --start ${start} --count 1\``
 );
 const md=mdLines.join('\n')+'\n';
 fs.writeFileSync(mdPath?path.resolve(mdPath):path.join(out,'suite.md'),md);
 return suiteReport;
}

function parseCliArgs(argv){
 const allowed=new Set([
  '--config','--count','--start','--actions','--policy','--preset','--party','--build',
  '--diff','--mode','--foes','--lv','--arena-node','--arena-spec','--arena-setup',
  '--start-node','--goal-day','--goal-node','--reaction','--rng','--save-seeds','--out','--md','--suite'
 ]);
 const map=new Map();
 for(let i=0;i<argv.length;i+=2){
  const k=argv[i],v=argv[i+1];
  if(!allowed.has(k)||v==null||v.startsWith('--'))throw Error('未知或缺少數值的參數：'+k);
  if(map.has(k))throw Error('重複指定參數：'+k);
  map.set(k,v);
 }
 const partyFlags=['--build','--party','--preset'].filter(f=>map.has(f));
 if(partyFlags.length>1)throw Error('不可同時指定多個隊伍參數：'+partyFlags.join('、'));
 if(map.has('--suite')&&partyFlags.length)throw Error('--suite 不可同時指定單組隊伍參數');

 if(map.has('--config')){
  const execAllowed=new Set(['--config','--count','--start','--out','--md','--save-seeds']);
  for(const k of map.keys()){
   if(!execAllowed.has(k))throw Error('--config 重現模式不可混用會改變模擬條件的參數：'+k);
  }
  const res={configPath:map.get('--config')};
  if(map.has('--count'))res.count=Number(map.get('--count'));
  if(map.has('--start'))res.start=Number(map.get('--start'));
  if(map.has('--save-seeds'))res.saveSeeds=map.get('--save-seeds');
  if(map.has('--out'))res.out=map.get('--out');
  if(map.has('--md'))res.mdPath=map.get('--md');
  return res;
 }

 if(map.has('--foes')&&map.has('--arena-spec'))throw Error('不可同時指定 --foes 與 --arena-spec');
 const mode=map.get('--mode')||'full';
 if(mode==='full'){
  for(const ak of ['--foes','--lv','--arena-node','--arena-spec','--arena-setup']){
   if(map.has(ak))throw Error('full 模式不可搭配 '+ak);
  }
 }else if(mode==='arena'){
  for(const fk of ['--start-node','--goal-day','--goal-node']){
   if(map.has(fk))throw Error('arena 模式不可搭配 '+fk);
  }
 }

 const intArg=(k,d)=>map.has(k)?Number(map.get(k)):d;
 let builds=null;
 if(map.has('--build'))builds=JSON.parse(map.get('--build'));
 else if(map.has('--party')){
  const rawList=map.get('--party').split(',').map(k=>k.trim()).filter(Boolean);
  if(!rawList.length)throw Error('--party 不可為空');
  builds=rawList.map(k=>({kind:k}));
 }else if(map.has('--preset'))builds=[{kind:map.get('--preset').trim()}];

 const foes=map.has('--foes')?map.get('--foes').split(',').map(s=>s.trim()).filter(Boolean):null;
 if(map.has('--foes')&&!foes.length)throw Error('--foes 不可為空');
 const arenaSpec=map.has('--arena-spec')?JSON.parse(map.get('--arena-spec')):(foes?{n:foes.length,types:foes}:null);
 const arenaSetup=map.has('--arena-setup')?JSON.parse(map.get('--arena-setup')):null;

 const outObj={
  count:intArg('--count',map.has('--suite')?100:5),
  start:intArg('--start',1),
  maxActions:intArg('--actions',500),
  policy:map.get('--policy')||(map.has('--suite')?'tactical':'baseline'),
  rngMode:map.get('--rng')||'engine',
  builds,
  diff:map.get('--diff')||'normal',
  mode,
  reactionRate:map.has('--reaction')?Number(map.get('--reaction')):0.7,
  saveSeeds:map.get('--save-seeds')||'all',
  out:map.get('--out')||(process.env.QA_OUT||'test-results/deep-pilot'),
  mdPath:map.get('--md')||null
 };
 if(mode==='arena'){
  outObj.arenaLv=map.get('--lv')||'A';
  outObj.arenaNode=map.get('--arena-node')||'A4';
  outObj.arenaSpec=arenaSpec;
  outObj.arenaSetup=arenaSetup;
 }else{
  outObj.startNode=map.get('--start-node')||'A1';
  outObj.goalDay=map.has('--goal-day')?Number(map.get('--goal-day')):null;
  outObj.goalNode=map.get('--goal-node')||null;
 }
 if(map.has('--suite'))return {...outObj,suite:map.get('--suite')};
 return outObj;
}

if(require.main===module){
 try{
  const opt=parseCliArgs(process.argv.slice(2));
  const {suite,...rest}=opt;
  const task=suite?runSuite({suite,...rest}):run(rest);
  task.then(r=>{
   if(suite){
    console.log(JSON.stringify({status:r.status,suite:r.suite,groups:r.groups.length,seconds:r.seconds}));
   }else{
    console.log(JSON.stringify({status:r.status,seeds:r.seeds,validSeeds:r.validSeeds,seconds:r.seconds,deathRate:r.deathRate,deathRateCI95:r.deathRateCI95,averageSurvivalActions:r.averageSurvivalActions,stuck:r.stuck,errors:r.errors}));
   }
   process.exitCode=r.status==='PASS'?0:1;
  }).catch(e=>{console.error(e.stack);process.exitCode=3});
 }catch(e){
  console.error(e.message);
  process.exitCode=3;
 }
}

module.exports={run,runSuite,parseCliArgs,loadConfigFile,buildReproCmd,ACTIVE_ROSTER};
