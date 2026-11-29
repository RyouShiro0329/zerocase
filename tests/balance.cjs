// 正式 QA-10 與數值平衡研究入口。
// 單局重現：node tests/balance.cjs --config <repro-config.json|seed-N.json|balance.json> --start <seed> --count 1
// 批次對照：node tests/balance.cjs --suite presets [--mode arena --lv A --foes infected,infected] --count 100 --start 1 --policy tactical --out test-results/balance-study
// 配對 A/B：node tests/balance.cjs --ab <A設定.json> <B設定.json> [--suite presets] --count 200 --start 1 --out test-results/balance-ab
const fs=require('node:fs'),path=require('node:path');
const {source,git,taipei}=require('./helpers/deep-report.cjs');
const {
 simulate,aggregate,pairedBootstrapCI,normalizeBuilds,
 classifyOutcome,isVictoryOutcome,POLICY_VERSION
}=require('./helpers/deep-sim.cjs');

const ACTIVE_ROSTER=[
 {id:'maggie',label:'麥琪・雷爾戈（律師／格鬥）',builds:[{kind:'maggie'}]},
 {id:'liao',label:'奈勒爾・克勞德（事件調查員／槍械）',builds:[{kind:'liao'}]},
 {id:'nurse',label:'艾琳・貝內特（急診護理師／急診檢傷＋臨床處置）',builds:[{kind:'nurse'}]},
 {id:'guard',label:'漢克・霍爾（夜班保全／夜巡老手＋防暴壓制）',builds:[{kind:'guard'}]},
 {id:'cook',label:'盧卡・貝里尼（廚師／庖丁解牛＋快刀斬亂）',builds:[{kind:'cook'}]},
 {id:'veteran',label:'艾德加・貝克（退伍軍人／老兵本色＋斷筋射擊）',builds:[{kind:'veteran'}]},
 {id:'chem',label:'文森特・韋伯（高中化學老師／實驗室常識＋化學調配）',builds:[{kind:'chem'}]},
 {id:'dar',label:'妲爾（訪客・靈媒／箱中靈護盾）',builds:[{kind:'dar'}]}
];

const SQUAD_ENTRIES=[
 {id:'solo_maggie',label:'單人：麥琪・雷爾戈',builds:[{kind:'maggie'}]},
 {id:'duo_maggie_nurse',label:'雙人：麥琪・雷爾戈＋艾琳・貝內特',builds:[{kind:'maggie'},{kind:'nurse'}]},
 {id:'duo_liao_guard',label:'雙人：奈勒爾・克勞德＋漢克・霍爾',builds:[{kind:'liao'},{kind:'guard'}]},
 {id:'trio_balanced',label:'三人：麥琪・雷爾戈＋奈勒爾・克勞德＋艾琳・貝內特',builds:[{kind:'maggie'},{kind:'liao'},{kind:'nurse'}]}
];

const CONFIG_ALLOWED_KEYS=new Set([
 'label','count','start','maxActions','faultSeed','policy','rngMode','builds','diff','mode',
 'startNode','goalDay','goalNode','arenaLv','arenaNode','arenaSpec','arenaSetup',
 'reactionRate','qteKeyP','lockGear','initialWear','saveSeeds'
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
  lockGear:!!opt.lockGear,
  ...(opt.initialWear?{initialWear:opt.initialWear}:{})
 };
 if(opt.qteKeyP!=null)cfg.qteKeyP=opt.qteKeyP;
 else cfg.reactionRate=opt.reactionRate;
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

function loadConfigFile(cfgInput){
 if(cfgInput&&typeof cfgInput==='object'&&!Array.isArray(cfgInput)){
  const raw={...cfgInput};
  for(const k of Object.keys(raw)){
   if(!CONFIG_ALLOWED_KEYS.has(k))throw Error('設定物件含未知欄位：'+k);
  }
  return {raw,defaultStart:raw.start??1,defaultCount:raw.count??1,abs:null};
 }
 const abs=path.resolve(String(cfgInput));
 if(!fs.existsSync(abs))throw Error('找不到設定檔：'+cfgInput);
 const parsed=JSON.parse(fs.readFileSync(abs,'utf8'));
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('設定檔格式必須為 JSON 物件');
 const raw=parsed.config&&typeof parsed.config==='object'&&!Array.isArray(parsed.config)?parsed.config:parsed;
 for(const k of Object.keys(raw)){
  if(!CONFIG_ALLOWED_KEYS.has(k))throw Error('設定檔含未知欄位：'+k);
 }
 if(raw.qteKeyP!=null&&raw.reactionRate!==undefined)throw Error('設定檔不可同時指定 qteKeyP 與 reactionRate');
 const defaultStart=Number.isInteger(parsed.seed)?parsed.seed:(Number.isInteger(raw.start)?raw.start:1);
 const defaultCount=Number.isInteger(parsed.seed)?1:(Number.isInteger(raw.count)?raw.count:1);
 return {raw,defaultStart,defaultCount,abs};
}

function buildReproCmd(configFile,seed){
 return `node tests/balance.cjs --config ${JSON.stringify(configFile)} --start ${seed} --count 1`;
}

function qteDesc(o){
 return o.qteKeyP!=null?`逐鍵 p＝${o.qteKeyP}`:`歷史整場 ${(o.reactionSuccess*100).toFixed(0)}%`;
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
  `- 模擬設定：模式 \`${o.mode}\`｜策略 \`${o.policy}\`（\`${report.provenance?.policyVersion||POLICY_VERSION}\`）｜難度 \`${o.diff}\`｜種子 \`${o.start}～${o.start+o.count-1}\`（嘗試 ${c.attempted}／有效 ${c.valid}／無效 ${c.invalid}）｜最大動作 ${o.maxActions}｜QTE ${qteDesc(o)}${o.lockGear?'｜防具鎖定':''}｜耗時 ${report.seconds} 秒`,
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
  `| 實際生命損失（平均／中位，不含溢傷與護盾） | ${d.actualHpLost&&d.actualHpLost.mean!=null?`${d.actualHpLost.mean}／${d.actualHpLost.p50}`:'—'} | P10 ${d.actualHpLost?.p10??'—'}／P90 ${d.actualHpLost?.p90??'—'} |`,
  `| 引擎累計承傷 taken（平均／中位，含溢傷） | ${d.damageTaken&&d.damageTaken.mean!=null?`${d.damageTaken.mean}／${d.damageTaken.p50}`:'—'} | P10 ${d.damageTaken?.p10??'—'}／P90 ${d.damageTaken?.p90??'—'} |`,
  `| 原始敵傷骰／護盾吸收／溢傷（平均） | ${d.rawFoeDamage?.mean??'—'}／${d.shieldAbsorbed?.mean??'—'}／${d.overkill?.mean??'—'} | 防具耗損 ${d.armorWearHits?.mean??'—'}／環境失血 ${d.envHpLost?.mean??'—'} |`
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
 if(rawOpt.qteKeyP!=null&&rawOpt.reactionRate!==undefined){
  throw Error('不可同時指定 qteKeyP 與 reactionRate');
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
  qteKeyP=null,
  lockGear=false,
  initialWear=null,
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
 if(qteKeyP!=null&&!(Number.isFinite(qteKeyP)&&qteKeyP>=0&&qteKeyP<=1))throw Error('qteKeyP 超出 0～1 範圍');
 if(typeof lockGear!=='boolean')throw Error('lockGear 必須為布林值');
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
 const config=buildRunConfig({maxActions,policy,rngMode,diff,mode,startNode,goalDay,goalNode,arenaLv,arenaNode,arenaSpec,arenaSetup,reactionRate,qteKeyP,lockGear,initialWear},party);
 const configFile=path.join(outDir,'repro-config.json');
 fs.writeFileSync(configFile,JSON.stringify(config,null,2));
 const includeTrace=saveSeeds==='all';
 const qteOpt=qteKeyP!=null?{qteKeyP}:{reactionRate};
 const simBase=mode==='arena'
  ?{maxActions,faultSeed,policy,rngMode,builds:party,diff,mode,arenaLv,arenaNode,arenaSpec:config.arenaSpec,arenaSetup:config.arenaSetup,lockGear,initialWear,...qteOpt}
  :{maxActions,faultSeed,policy,rngMode,builds:party,diff,mode,startNode,goalDay,goalNode,lockGear,initialWear,...qteOpt};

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
   qteMode:qteKeyP!=null?'key':'legacy-reaction',
   ...(qteKeyP!=null?{qteKeyP}:{reactionSuccess:reactionRate}),
   lockGear,
   ...(initialWear?{initialWear}:{}),
   password:'取消',godmode:false,saveSeeds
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
 rngMode='engine',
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
 qteKeyP=null,
 lockGear=false,
 initialWear=null,
 out='test-results/balance-suite',
 mdPath=null,
 quiet=false
}={}){
 if(!['presets','squads'].includes(suite))throw Error('未知的 suite：'+suite);
 if(!['full','arena'].includes(mode))throw Error('未知的模擬模式：'+mode);
 const outDir=path.resolve(out);
 fs.mkdirSync(outDir,{recursive:true});
 const t0=performance.now(),game=source(),provenance=buildProvenance(game),commit=provenance.toolCommitShort;
 const entries=suite==='squads'?SQUAD_ENTRIES:ACTIVE_ROSTER;
 const qteOpt=qteKeyP!=null?{qteKeyP}:{reactionRate};

 const groups=[];
 for(const item of entries){
  const subOut=path.join(outDir,item.id);
  const modeOpt=mode==='arena'?{mode:'arena',arenaLv,arenaNode,arenaSpec,arenaSetup}:{mode:'full',startNode,goalDay,goalNode};
  const r=await run({
   count,start,maxActions,policy,rngMode,diff,builds:item.builds,lockGear,initialWear,
   ...qteOpt,...modeOpt,
   saveSeeds:'fail',out:subOut,quiet:true
  });
  const {runs:_omit,...summary}=r;
  groups.push({id:item.id,label:item.label,...summary});
  if(!quiet){
   console.log(JSON.stringify({
    group:item.id,mode,seeds:r.seeds,valid:r.validSeeds,
    winRate:r.victoryOrClearRate,deathRate:r.deathRate,
    avgActions:r.averageSurvivalActions,avgActualHpLost:r.distributions.actualHpLost.mean,
    seconds:r.seconds,status:r.status
   }));
  }
 }

 const totalSeconds=+((performance.now()-t0)/1000).toFixed(3);
 const optionsSummary={
  count,start,maxActions,policy,rngMode,diff,mode,
  ...(mode==='arena'?{arenaLv,arenaNode,arenaSpec:arenaSpec||{n:2,types:['infected']},arenaSetup}:{startNode,goalDay,goalNode}),
  qteMode:qteKeyP!=null?'key':'legacy-reaction',
  ...(qteKeyP!=null?{qteKeyP}:{reactionSuccess:reactionRate}),
  lockGear,
  ...(initialWear?{initialWear}:{})
 };
 const suiteReport={
  schema:3,
  tool:'QA-10-suite',
  suite,
  generatedAt:taipei(),
  commit,
  provenance,
  game,
  options:optionsSummary,
  seconds:totalSeconds,
  status:groups.every(g=>g.status==='PASS')?'PASS':'FAIL',
  groups
 };
 fs.writeFileSync(path.join(outDir,'suite.json'),JSON.stringify(suiteReport,null,2));

 const pct=v=>v==null?'—':(v*100).toFixed(1)+'%';
 const ci=arr=>!arr||arr[0]==null?'—':`${(arr[0]*100).toFixed(0)}–${(arr[1]*100).toFixed(0)}%`;
 const titleKind=suite==='squads'?'小隊規模對照':'現有角色對照';
 const modeTitle=mode==='arena'?`固定遭遇戰（${arenaLv}/${arenaNode}）`:'整局探索';
 const mdLines=[
  `# 《零號病例》角色與配隊模擬報告（${titleKind}・${modeTitle}）`,
  ``,
  `- **遊戲版本**：\`v${game.version}／Build ${game.build}\`（commit \`${commit||'unknown'}\`）`,
  `- **成品 SHA-256**：\`${game.sha256}\``,
  `- **配對種子設定**：每組皆使用相同種子 \`${start}～${start+count-1}\`（每組 **${count} 局**，最大動作 ${maxActions}）`,
  `- **策略與環境**：\`${policy}\`｜難度 \`${diff}\`｜QTE ${qteDesc(optionsSummary)}${lockGear?'｜防具鎖定':''}｜總耗時 **${totalSeconds} 秒**`,
  `- **工具檢查狀態**：**${suiteReport.status}**（全組卡死 0、引擎錯誤 0、未識別結果 0 才算通過）`,
  ``,
  `## 各組表現摘要`,
  ``
 ];
 if(mode==='arena'){
  mdLines.push(
   `| 角色／配隊 | 勝率（95% CI） | 撤離／死亡 | 回合（均） | 擊殺（均） | 實際失血（均） | 引擎承傷（均） | 傷勢（均） | 耗時 |`,
   `|---|---:|---:|---:|---:|---:|---:|---:|---:|`
  );
  for(const g of groups){
   const d=g.distributions;
   mdLines.push(`| ${g.label} | ${pct(g.victoryOrClearRate)}（${ci(g.victoryOrClearCI95)}） | ${g.evacuated||0}/${g.deaths} | ${d.rounds.mean??'—'} | ${d.kills.mean??'—'} | ${d.actualHpLost.mean??'—'} | ${d.damageTaken.mean??'—'} | ${d.woundsTotal.mean??'—'} | ${g.seconds}s |`);
  }
 }else{
  mdLines.push(
   `| 角色／配隊 | 死亡率（95% CI） | 通關／截尾 | 步數（均／中位） | 天數（均／P90） | 擊殺（均） | 實際失血／承傷 | 耗時 |`,
   `|---|---:|---:|---:|---:|---:|---:|---:|`
  );
  for(const g of groups){
   const d=g.distributions;
   const clears=Math.round((g.victoryOrClearRate||0)*(g.validSeeds||0));
   mdLines.push(`| ${g.label} | ${pct(g.deathRate)}（${ci(g.deathRateCI95)}） | ${clears}/${g.capped} | ${d.actions.mean??'—'}／${d.actions.p50??'—'} | ${d.days.mean??'—'}／${d.days.p90??'—'} | ${d.kills.mean??'—'} | ${d.actualHpLost.mean??'—'}／${d.damageTaken.mean??'—'} | ${g.seconds}s |`);
  }
 }
 mdLines.push(
  ``,
  `## 解讀說明`,
  `- **配對種子公平比較**：各組以相同初始 \`G.sd\` 開局；「實際失血」不含溢傷與護盾吸收，避免低傷害保底或致命一擊打穿高估減傷。`,
  `- **單局重現範例**：\`node tests/balance.cjs --config ${JSON.stringify(path.join(outDir,entries[0].id,'repro-config.json'))} --start ${start} --count 1\``
 );
 const md=mdLines.join('\n')+'\n';
 fs.writeFileSync(mdPath?path.resolve(mdPath):path.join(outDir,'suite.md'),md);
 return suiteReport;
}

function summarizePairRuns(repA,repB,{bootstrapSamples=2000,bootstrapSeed=20261129}={}){
 const mapA=new Map(repA.runs.map(r=>[r.seed,r]));
 const mapB=new Map(repB.runs.map(r=>[r.seed,r]));
 const allSeeds=[...new Set([...mapA.keys(),...mapB.keys()])].sort((a,b)=>a-b);
 const isValid=r=>!!(r&&r.status==='PASS'&&!['stuck','error','unknown'].includes(classifyOutcome(r)));
 let validA=0,validB=0;
 const pairedSeeds=[],pairs=[];
 const victory={bothWin:0,aOnlyWin:0,bOnlyWin:0,bothLose:0};
 const survival={bothSurvive:0,aOnlySurvive:0,bOnlySurvive:0,bothDie:0};
 const hpCmp={bLessDamage:0,aLessDamage:0,equalDamage:0};

 for(const seed of allSeeds){
  const a=mapA.get(seed),b=mapB.get(seed);
  const va=isValid(a),vb=isValid(b);
  if(va)validA++;
  if(vb)validB++;
  if(!va||!vb)continue;
  pairedSeeds.push(seed);
  const ocA=classifyOutcome(a),ocB=classifyOutcome(b);
  const winA=isVictoryOutcome(a,ocA),winB=isVictoryOutcome(b,ocB);
  if(winA&&winB)victory.bothWin++;
  else if(winA)victory.aOnlyWin++;
  else if(winB)victory.bOnlyWin++;
  else victory.bothLose++;

  const survA=ocA!=='death',survB=ocB!=='death';
  if(survA&&survB)survival.bothSurvive++;
  else if(survA)survival.aOnlySurvive++;
  else if(survB)survival.bOnlySurvive++;
  else survival.bothDie++;

  const tA=a.metrics.telemetry,tB=b.metrics.telemetry;
  if(tB.actualHpLost<tA.actualHpLost)hpCmp.bLessDamage++;
  else if(tB.actualHpLost>tA.actualHpLost)hpCmp.aLessDamage++;
  else hpCmp.equalDamage++;

  pairs.push({
   seed,
   resultA:ocA,
   resultB:ocB,
   winA:winA?1:0,
   winB:winB?1:0,
   deltaVictory:(winB?1:0)-(winA?1:0),
   deltaDeath:(ocB==='death'?1:0)-(ocA==='death'?1:0),
   actualHpLostA:tA.actualHpLost,
   actualHpLostB:tB.actualHpLost,
   deltaActualHpLost:tB.actualHpLost-tA.actualHpLost,
   mitigatedHp:tA.actualHpLost-tB.actualHpLost,
   combatHpLostA:tA.combatHpLost,
   combatHpLostB:tB.combatHpLost,
   deltaCombatHpLost:tB.combatHpLost-tA.combatHpLost,
   damageTakenA:a.metrics.damageTaken,
   damageTakenB:b.metrics.damageTaken,
   deltaDamageTaken:b.metrics.damageTaken-a.metrics.damageTaken,
   overkillA:tA.overkill,
   overkillB:tB.overkill,
   deltaOverkill:tB.overkill-tA.overkill,
   armorWearHitsA:tA.armorWearHits,
   armorWearHitsB:tB.armorWearHits,
   woundsA:a.metrics.woundsTotal,
   woundsB:b.metrics.woundsTotal,
   deltaWounds:b.metrics.woundsTotal-a.metrics.woundsTotal,
   roundsA:a.metrics.rounds,
   roundsB:b.metrics.rounds,
   deltaRounds:b.metrics.rounds-a.metrics.rounds,
   actionsA:a.actions,
   actionsB:b.actions,
   deltaActions:b.actions-a.actions,
   killsA:a.metrics.kills,
   killsB:b.metrics.kills,
   deltaKills:b.metrics.kills-a.metrics.kills
  });
 }

 const attempted=allSeeds.length,bothValid=pairedSeeds.length;
 const bs=(arr,off,digits=4)=>pairedBootstrapCI(arr,{samples:bootstrapSamples,seed:(bootstrapSeed+off)>>>0,digits});
 return {
  validity:{
   attempted,
   validA,
   validRateA:attempted?+(validA/attempted).toFixed(4):null,
   validB,
   validRateB:attempted?+(validB/attempted).toFixed(4):null,
   bothValid,
   intersectionRate:attempted?+(bothValid/attempted).toFixed(4):null,
   pairedSeeds
  },
  contingency:{victory,survival,actualHpLost:hpCmp},
  deltas:{
   victoryOrClearRate:bs(pairs.map(p=>p.deltaVictory),1,4),
   deathRate:bs(pairs.map(p=>p.deltaDeath),2,4),
   actualHpLost:bs(pairs.map(p=>p.deltaActualHpLost),3,3),
   mitigatedHp:bs(pairs.map(p=>p.mitigatedHp),4,3),
   combatHpLost:bs(pairs.map(p=>p.deltaCombatHpLost),5,3),
   damageTaken:bs(pairs.map(p=>p.deltaDamageTaken),6,3),
   overkill:bs(pairs.map(p=>p.deltaOverkill),7,3),
   woundsTotal:bs(pairs.map(p=>p.deltaWounds),8,3),
   rounds:bs(pairs.map(p=>p.deltaRounds),9,3),
   actions:bs(pairs.map(p=>p.deltaActions),10,3),
   kills:bs(pairs.map(p=>p.deltaKills),11,3)
  },
  pairs
 };
}

function formatABMarkdown(ab){
 const pct=v=>v==null?'—':(v*100).toFixed(1)+'%';
 const spct=v=>v==null?'—':(v>=0?'+':'')+(v*100).toFixed(1)+'%';
 const snum=v=>v==null?'—':(v>=0?'+':'')+v.toFixed(2);
 const ciPct=a=>!a||a[0]==null?'—':`[${spct(a[0])}, ${spct(a[1])}]`;
 const ciNum=a=>!a||a[0]==null?'—':`[${snum(a[0])}, ${snum(a[1])}]`;
 const v=ab.validity,d=ab.deltas,ct=ab.contingency;
 const lines=[
  `# 《零號病例》QA-10 配對 A/B 對照報告`,
  ``,
  `- **遊戲版本**：\`v${ab.game.version}／Build ${ab.game.build}\`（commit \`${ab.commit||'unknown'}\`｜SHA-256 \`${ab.game.sha256}\`）`,
  `- **對照組別**：A＝\`${ab.labelA}\` vs. B＝\`${ab.labelB}\``,
  `- **配對有效率**：嘗試 ${v.attempted} 組｜A 有效 ${v.validA}（${pct(v.validRateA)}）｜B 有效 ${v.validB}（${pct(v.validRateB)}）｜**雙方皆有效交集 ${v.bothValid} 組（${pct(v.intersectionRate)}）**`,
  `- **工具健康狀態**：**${ab.status}**｜耗時 ${ab.seconds} 秒`,
  ``,
  `## 配對差值與 95% Bootstrap 信賴區間（B − A，交集 N＝${v.bothValid}）`,
  ``,
  `| 指標 | A 組平均 | B 組平均 | 配對差值（B − A） | 95% Bootstrap 區間 |`,
  `|---|---:|---:|---:|---|`,
  `| 勝率／通關率 | ${pct(ab.summaryA.victoryOrClearRate)} | ${pct(ab.summaryB.victoryOrClearRate)} | **${spct(d.victoryOrClearRate.mean)}** | ${ciPct(d.victoryOrClearRate.ci95)} |`,
  `| 死亡率 | ${pct(ab.summaryA.deathRate)} | ${pct(ab.summaryB.deathRate)} | **${spct(d.deathRate.mean)}** | ${ciPct(d.deathRate.ci95)} |`,
  `| 實際生命損失（不含溢傷） | ${ab.summaryA.distributions.actualHpLost.mean??'—'} | ${ab.summaryB.distributions.actualHpLost.mean??'—'} | **${d.actualHpLost.mean==null?'—':snum(d.actualHpLost.mean)}**（實際少扣 **${d.mitigatedHp.mean==null?'—':d.mitigatedHp.mean.toFixed(2)}**） | ${ciNum(d.actualHpLost.ci95)} |`,
  `| 引擎承傷 taken（含溢傷） | ${ab.summaryA.distributions.damageTaken.mean??'—'} | ${ab.summaryB.distributions.damageTaken.mean??'—'} | ${d.damageTaken.mean==null?'—':snum(d.damageTaken.mean)} | ${ciNum(d.damageTaken.ci95)} |`,
  `| 部位傷勢數 | ${ab.summaryA.distributions.woundsTotal.mean??'—'} | ${ab.summaryB.distributions.woundsTotal.mean??'—'} | ${d.woundsTotal.mean==null?'—':snum(d.woundsTotal.mean)} | ${ciNum(d.woundsTotal.ci95)} |`,
  `| 戰鬥回合數 | ${ab.summaryA.distributions.rounds.mean??'—'} | ${ab.summaryB.distributions.rounds.mean??'—'} | ${d.rounds.mean==null?'—':snum(d.rounds.mean)} | ${ciNum(d.rounds.ci95)} |`,
  `| 行動步數 | ${ab.summaryA.distributions.actions.mean??'—'} | ${ab.summaryB.distributions.actions.mean??'—'} | ${d.actions.mean==null?'—':snum(d.actions.mean)} | ${ciNum(d.actions.ci95)} |`,
  ``,
  `## 配對勝負交叉表（交集 N＝${v.bothValid}）`,
  ``,
  `- **勝利對照**：雙方皆勝 ${ct.victory.bothWin}｜僅 B 勝 **${ct.victory.bOnlyWin}**｜僅 A 勝 **${ct.victory.aOnlyWin}**｜雙方未勝 ${ct.victory.bothLose}`,
  `- **實際失血對照**：B 失血較少 **${ct.actualHpLost.bLessDamage}**｜A 失血較少 **${ct.actualHpLost.aLessDamage}**｜失血持平 ${ct.actualHpLost.equalDamage}`
 ];
 return lines.join('\n')+'\n';
}

async function runAB({
 configA,
 configB,
 labelA=null,
 labelB=null,
 suite=null,
 count=null,
 start=null,
 saveSeeds='fail',
 bootstrapSamples=2000,
 bootstrapSeed=20261129,
 out='test-results/balance-ab',
 mdPath=null,
 quiet=false
}={}){
 if(!configA||!configB)throw Error('runAB 必須提供 configA 與 configB');
 const loadedA=loadConfigFile(configA),loadedB=loadConfigFile(configB);
 const effCount=count??loadedA.defaultCount??100;
 const effStart=start??loadedA.defaultStart??1;
 const nameA=labelA||loadedA.raw.label||(loadedA.abs?path.basename(loadedA.abs,'.json'):'A');
 const nameB=labelB||loadedB.raw.label||(loadedB.abs?path.basename(loadedB.abs,'.json'):'B');
 const outDir=path.resolve(out);
 fs.mkdirSync(outDir,{recursive:true});

 if(suite){
  if(!['presets','squads'].includes(suite))throw Error('未知的 suite：'+suite);
  const t0=performance.now(),game=source(),provenance=buildProvenance(game),commit=provenance.toolCommitShort;
  const entries=suite==='squads'?SQUAD_ENTRIES:ACTIVE_ROSTER;
  const groups=[];
  for(const item of entries){
   const sub=await runAB({
    configA:{...loadedA.raw,builds:item.builds},
    configB:{...loadedB.raw,builds:item.builds},
    labelA:nameA,
    labelB:nameB,
    count:effCount,
    start:effStart,
    saveSeeds,
    bootstrapSamples,
    bootstrapSeed,
    out:path.join(outDir,item.id),
    quiet:true
   });
   const {pairs:_omitPairs,...compact}=sub;
   groups.push({id:item.id,label:item.label,...compact});
   if(!quiet){
    console.log(JSON.stringify({
     group:item.id,bothValid:sub.validity.bothValid,
     winA:sub.summaryA.victoryOrClearRate,winB:sub.summaryB.victoryOrClearRate,
     deltaWin:sub.deltas.victoryOrClearRate.mean,
     mitigatedHp:sub.deltas.mitigatedHp.mean,
     status:sub.status
    }));
   }
  }
  const totalSeconds=+((performance.now()-t0)/1000).toFixed(3);
  const suiteAB={
   schema:3,
   tool:'QA-10-ab-suite',
   suite,
   labelA:nameA,
   labelB:nameB,
   generatedAt:taipei(),
   commit,
   provenance,
   game,
   options:{count:effCount,start:effStart,saveSeeds,bootstrapSamples},
   seconds:totalSeconds,
   status:groups.every(g=>g.status==='PASS')?'PASS':'FAIL',
   groups
  };
  fs.writeFileSync(path.join(outDir,'ab-suite.json'),JSON.stringify(suiteAB,null,2));
  const pct=v=>v==null?'—':(v*100).toFixed(1)+'%';
  const spct=v=>v==null?'—':(v>=0?'+':'')+(v*100).toFixed(1)+'%';
  const ciPct=a=>!a||a[0]==null?'—':`[${spct(a[0])}, ${spct(a[1])}]`;
  const ciNum=a=>!a||a[0]==null?'—':`[${a[0].toFixed(2)}, ${a[1].toFixed(2)}]`;
  const mdLines=[
   `# 《零號病例》角色配對 A/B 批次對照報告（${nameA} vs. ${nameB}）`,
   ``,
   `- **遊戲版本**：\`v${game.version}／Build ${game.build}\`（commit \`${commit||'unknown'}\`｜SHA-256 \`${game.sha256}\`）`,
   `- **配對規模**：${entries.length} 組 × 種子 \`${effStart}～${effStart+effCount-1}\`（每組 ${effCount} 對，共 **${entries.length*effCount*2} 局**）｜總耗時 **${totalSeconds} 秒**`,
   `- **工具檢查狀態**：**${suiteAB.status}**`,
   ``,
   `| 角色／配隊 | 有效交集 | A 勝率 | B 勝率 | 勝率差（B−A，95% CI） | 實際少扣血（A−B，95% CI） | 僅B勝／僅A勝 | B防具耗損（均） |`,
   `|---|---:|---:|---:|---|---|---:|---:|`
  ];
  for(const g of groups){
   const d=g.deltas,ct=g.contingency.victory;
   mdLines.push(`| ${g.label} | ${g.validity.bothValid}/${g.validity.attempted} | ${pct(g.summaryA.victoryOrClearRate)} | ${pct(g.summaryB.victoryOrClearRate)} | **${spct(d.victoryOrClearRate.mean)}** ${ciPct(d.victoryOrClearRate.ci95)} | **${d.mitigatedHp.mean==null?'—':d.mitigatedHp.mean.toFixed(2)}** ${ciNum(d.mitigatedHp.ci95)} | ${ct.bOnlyWin}/${ct.aOnlyWin} | ${g.summaryB.distributions.armorWearHits.mean??'—'} |`);
  }
  const md=mdLines.join('\n')+'\n';
  fs.writeFileSync(mdPath?path.resolve(mdPath):path.join(outDir,'ab-suite.md'),md);
  return suiteAB;
 }

 const t0=performance.now(),game=source(),provenance=buildProvenance(game);
 const {label:_la,...runOptA}=loadedA.raw;
 const {label:_lb,...runOptB}=loadedB.raw;
 const repA=await run({...runOptA,count:effCount,start:effStart,saveSeeds,out:path.join(outDir,'A'),quiet:true});
 const repB=await run({...runOptB,count:effCount,start:effStart,saveSeeds,out:path.join(outDir,'B'),quiet:true});
 const pairStats=summarizePairRuns(repA,repB,{bootstrapSamples,bootstrapSeed});
 const {runs:_ra,...summaryA}=repA;
 const {runs:_rb,...summaryB}=repB;
 const status=(repA.status==='PASS'&&repB.status==='PASS'&&pairStats.validity.bothValid===effCount)?'PASS':'FAIL';
 const abReport={
  schema:3,
  tool:'QA-10-ab',
  generatedAt:taipei(),
  commit:provenance.toolCommitShort,
  provenance,
  game,
  labelA:nameA,
  labelB:nameB,
  configA:repA.config,
  configB:repB.config,
  seconds:+((performance.now()-t0)/1000).toFixed(3),
  status,
  summaryA,
  summaryB,
  ...pairStats
 };
 fs.writeFileSync(path.join(outDir,'ab.json'),JSON.stringify(abReport,null,2));
 const md=formatABMarkdown(abReport);
 fs.writeFileSync(mdPath?path.resolve(mdPath):path.join(outDir,'ab.md'),md);
 if(!quiet){
  console.log(JSON.stringify({
   status:abReport.status,attempted:abReport.validity.attempted,bothValid:abReport.validity.bothValid,
   deltaVictory:abReport.deltas.victoryOrClearRate.mean,
   mitigatedHp:abReport.deltas.mitigatedHp.mean,
   seconds:abReport.seconds
  }));
 }
 return abReport;
}

function parseBoolFlag(v,k){
 if(['1','true','yes'].includes(v))return true;
 if(['0','false','no'].includes(v))return false;
 throw Error(k+' 必須為 true／false 或 1／0');
}

function parseCliArgs(argv){
 const allowed=new Set([
  '--ab','--config','--count','--start','--actions','--policy','--preset','--party','--build',
  '--diff','--mode','--foes','--lv','--arena-node','--arena-spec','--arena-setup',
  '--start-node','--goal-day','--goal-node','--reaction','--qte-key-p','--lock-gear','--wear',
  '--rng','--save-seeds','--out','--md','--suite'
 ]);
 const map=new Map();
 for(let i=0;i<argv.length;){
  const k=argv[i];
  if(!allowed.has(k))throw Error('未知或缺少數值的參數：'+k);
  if(map.has(k))throw Error('重複指定參數：'+k);
  if(k==='--ab'){
   const vA=argv[i+1],vB=argv[i+2];
   if(!vA||!vB||vA.startsWith('--')||vB.startsWith('--'))throw Error('--ab 必須接兩個設定檔路徑：<A設定> <B設定>');
   map.set('--ab',[vA,vB]);
   i+=3;
   continue;
  }
  const v=argv[i+1];
  if(v==null||v.startsWith('--'))throw Error('未知或缺少數值的參數：'+k);
  map.set(k,v);
  i+=2;
 }

 const partyFlags=['--build','--party','--preset'].filter(f=>map.has(f));
 if(partyFlags.length>1)throw Error('不可同時指定多個隊伍參數：'+partyFlags.join('、'));
 if(map.has('--suite')&&partyFlags.length)throw Error('--suite 不可同時指定單組隊伍參數');
 if(map.has('--qte-key-p')&&map.has('--reaction'))throw Error('不可同時指定 --qte-key-p 與 --reaction');

 if(map.has('--ab')){
  const abAllowed=new Set(['--ab','--suite','--count','--start','--save-seeds','--out','--md']);
  for(const k of map.keys()){
   if(!abAllowed.has(k))throw Error('--ab 模式不可混用單組模擬參數：'+k);
  }
  const [configA,configB]=map.get('--ab');
  return {
   ab:true,
   configA,
   configB,
   suite:map.get('--suite')||null,
   ...(map.has('--count')?{count:Number(map.get('--count'))}:{}),
   ...(map.has('--start')?{start:Number(map.get('--start'))}:{}),
   saveSeeds:map.get('--save-seeds')||'fail',
   out:map.get('--out')||(process.env.QA_OUT||'test-results/balance-ab'),
   mdPath:map.get('--md')||null
  };
 }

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
 const initialWear=map.has('--wear')?map.get('--wear').split(',').map(s=>s.trim()).filter(Boolean):null;
 if(map.has('--wear')&&!initialWear.length)throw Error('--wear 不可為空');

 const outObj={
  count:intArg('--count',map.has('--suite')?100:5),
  start:intArg('--start',1),
  maxActions:intArg('--actions',mode==='arena'?80:500),
  policy:map.get('--policy')||(map.has('--suite')?'tactical':'baseline'),
  rngMode:map.get('--rng')||'engine',
  builds,
  diff:map.get('--diff')||'normal',
  mode,
  ...(map.has('--qte-key-p')?{qteKeyP:Number(map.get('--qte-key-p'))}:{reactionRate:map.has('--reaction')?Number(map.get('--reaction')):0.7}),
  lockGear:map.has('--lock-gear')?parseBoolFlag(map.get('--lock-gear'),'--lock-gear'):false,
  ...(initialWear?{initialWear}:{}),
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
  let task;
  if(opt.ab){
   const {ab:_omit,...abOpt}=opt;
   task=runAB(abOpt);
  }else if(opt.suite){
   const {suite,...rest}=opt;
   task=runSuite({suite,...rest});
  }else{
   task=run(opt);
  }
  task.then(r=>{
   if(opt.ab){
    console.log(JSON.stringify({status:r.status,tool:r.tool,seconds:r.seconds}));
   }else if(opt.suite){
    console.log(JSON.stringify({status:r.status,suite:r.suite,mode:r.options.mode,groups:r.groups.length,seconds:r.seconds}));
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

module.exports={run,runSuite,runAB,parseCliArgs,loadConfigFile,buildReproCmd,ACTIVE_ROSTER,SQUAD_ENTRIES};
