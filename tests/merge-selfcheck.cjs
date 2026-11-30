// 自我驗收 V26、V28（2026-12-01，完整測試拆成主體／自我驗收／總結三個工作）
// V26：用真正的 test-reporter.cjs merge 指令，餵故意做壞的各工作結果，每一種都必須讓總結失敗（exit≠0），
//      而且要是預期的那一層抓到（不是剛好別的原因失敗）；完整無誤的對照組必須通過。
// V28：把 test.yml、run_all.sh 的文字故意改壞（總結少等一個工作、拿掉 if: always()、長路線調低、工作加條件、少跑一個階段……），
//      ci-contract 都要抓到；倉庫原本的設定要沒有問題。
// 全部在暫存資料夾做，不碰倉庫檔案。輸出：每行「編號|通過或失敗|說明」，qa-selfcheck.sh 會收進 selfcheck.json。
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync,execFileSync}=require('node:child_process'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'..');
const {checkWorkflow}=require('./helpers/ci-contract.cjs');
const cfg=JSON.parse(fs.readFileSync(path.join(ROOT,'tests/stages.json'),'utf8'));
const say=(id,ok,note)=>console.log([id,ok?'通過':'失敗',String(note).replace(/[\n|]/g,' ')].join('|'));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-merge-'));
try{
 const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT}).toString().trim();
 const sha=crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,'index.html'))).digest('hex');
 const good=()=>({
  runAll:{mode:'full',commit,game:{sha256:sha,version:'x',build:0},args:{smokeSteps:40,longSteps:480,seed:1},seconds:10,started:'s',finished:'f',
   stages:cfg.runAll.map(s=>({id:s.id,name:s.name,status:'PASS',seconds:1,note:''}))},
  sc:{commit,sha256:sha,seconds:5,checks:[{id:'V01',status:'通過',note:''},{id:'V02',status:'通過',note:''}]},
  needs:Object.fromEntries(cfg.ci.jobs.map(j=>[j,{result:'success',outputs:{}}])),ci:'true'});
 let n=0;
 function run(name,mut){
  const d=path.join(tmp,String(n++));const ra=path.join(d,'ra'),sc=path.join(d,'sc'),out=path.join(d,'out');
  fs.mkdirSync(ra,{recursive:true});fs.mkdirSync(sc,{recursive:true});
  const g=good();mut&&mut(g);
  if(g.runAll)fs.writeFileSync(path.join(ra,'report.json'),JSON.stringify(g.runAll));
  if(g.sc)fs.writeFileSync(path.join(sc,'selfcheck.json'),JSON.stringify(g.sc));
  const env={...process.env,QA_OUT:out,CI:g.ci};delete env.GITHUB_STEP_SUMMARY;delete env.GITHUB_ACTIONS;
  if(g.needs===undefined)delete env.NEEDS_JSON;else env.NEEDS_JSON=JSON.stringify(g.needs);
  const r=spawnSync(process.execPath,[path.join(ROOT,'tests/helpers/test-reporter.cjs'),'merge',ra,sc],{cwd:ROOT,env,encoding:'utf8',timeout:60000});
  let rep=null;try{rep=JSON.parse(fs.readFileSync(path.join(out,'report.json'),'utf8'))}catch(e){}
  return {exit:r.status,rep,st:id=>rep&&(rep.stages.find(s=>s.id===id)||{}).status,log:(r.stdout||'')+(r.stderr||'')};
 }
 // 對照組：完整無誤要通過
 {const r=run('ok');say('V26-control',r.exit===0&&r.rep&&r.rep.summary.overall==='PASS'&&r.rep.stages.length===cfg.runAll.length+2,`完整的結果合併後通過（exit ${r.exit}）`)}
 // 每一種故障：exit≠0、總結不是 PASS、指定的階段是指定狀態
 const cases=[
  ['V26-missing-stage','主體少一個階段（QTE）→ 未測試',g=>{g.runAll.stages=g.runAll.stages.filter(s=>s.id!=='qte')},'qte','NOT_RUN'],
  ['V26-dup-stage','同一階段有兩份結果 → 出錯',g=>{g.runAll.stages.push({id:'smoke',name:'瀏覽器冒煙',status:'PASS',seconds:1})},'dup-smoke','ERROR'],
  ['V26-stage-fail','主體有一階段失敗',g=>{g.runAll.stages.find(s=>s.id==='long').status='FAIL'},'long','FAIL'],
  ['V26-stage-skip','CI 上主體有一階段略過',g=>{g.runAll.stages.find(s=>s.id==='long').status='SKIP'},'long','SKIP'],
  ['V26-no-run_all','沒有主體報告',g=>{g.runAll=null},'run_all','ERROR'],
  ['V26-fast','主體只跑了 FAST',g=>{g.runAll.mode='fast'},'run_all','ERROR'],
  ['V26-short-long','長路線被調低成 220',g=>{g.runAll.args.longSteps=220},'run_all','ERROR'],
  ['V26-commit','主體的 commit 不是這次的',g=>{g.runAll.commit='0'.repeat(40)},'run_all','ERROR'],
  ['V26-sha','主體測的 index.html 不是這次的',g=>{g.runAll.game.sha256='0'.repeat(64)},'run_all','ERROR'],
  ['V26-no-selfcheck','沒有自我驗收結果',g=>{g.sc=null},'selfcheck','ERROR'],
  ['V26-sc-fail','自我驗收有一項失敗',g=>{g.sc.checks[1].status='失敗'},'selfcheck','FAIL'],
  ['V26-sc-empty','自我驗收一項都沒跑',g=>{g.sc.checks=[]},'selfcheck','ERROR'],
  ['V26-sc-notrun','自我驗收有一項未測試',g=>{g.sc.checks[1].status='未測試'},'selfcheck','NOT_RUN'],
  ['V26-sc-sha','自我驗收測的 index.html 不是這次的',g=>{g.sc.sha256='0'.repeat(64)},'selfcheck','ERROR'],
  ['V26-job-fail','自我驗收工作失敗',g=>{g.needs.selfcheck.result='failure'},'jobs','FAIL'],
  ['V26-job-skipped','自我驗收工作被略過',g=>{g.needs.selfcheck.result='skipped'},'jobs','NOT_RUN'],
  ['V26-job-cancelled','主體工作被取消',g=>{g.needs.run_all.result='cancelled'},'jobs','NOT_RUN'],
  ['V26-job-missing','總結沒有等自我驗收工作',g=>{delete g.needs.selfcheck},'jobs','ERROR'],
  ['V26-no-needs','沒有收到工作結果',g=>{g.needs=undefined},'jobs','ERROR'],
 ];
 for(const [id,what,mut,stage,want] of cases){
  const r=run(id,mut);const got=r.st(stage);
  say(id,r.exit!==0&&r.exit!==null&&r.rep&&r.rep.summary.overall!=='PASS'&&got===want,`${what}：exit ${r.exit}、${stage}＝${got}（要 ${want}）、總結 ${r.rep&&r.rep.summary.overall}`);
 }
 // V28：設定被改壞要抓到
 const yml=fs.readFileSync(path.join(ROOT,'.github/workflows/test.yml'),'utf8'),sh=fs.readFileSync(path.join(ROOT,'tests/run_all.sh'),'utf8');
 {const p=checkWorkflow(yml,cfg,sh);say('V28-control',p.length===0,p.length?p.join('；'):'倉庫目前的設定沒有問題')}
 const muts=[
  ['V28-needs','總結少等自我驗收',y=>y.replace('needs: [run_all, selfcheck]','needs: [run_all]'),'沒有等 selfcheck'],
  ['V28-always','總結拿掉 if: always()',y=>y.replace(/^    if: always\(\)\n/m,''),'always'],
  ['V28-long','長路線調低成 220',y=>y.replace('run_all.sh full 40 480','run_all.sh full 40 220'),'長路線動作數'],
  ['V28-smoke','冒煙調低成 10',y=>y.replace('run_all.sh full 40 480','run_all.sh full 10 480'),'冒煙步數'],
  ['V28-if','自我驗收工作加條件',y=>y.replace('    name: 測試工具自我驗收\n','    name: 測試工具自我驗收\n    if: false\n'),'有條件'],
  ['V28-coe','主體工作加 continue-on-error',y=>y.replace('    name: 主體（run_all.sh full）\n','    name: 主體（run_all.sh full）\n    continue-on-error: true\n'),'continue-on-error'],
  ['V28-nojob','刪掉自我驗收工作',y=>y.replace(/^  selfcheck:\n[\s\S]*?(?=^  summary:)/m,''),'缺少工作 selfcheck'],
  ['V28-nosummary','刪掉總結工作',y=>y.replace(/^  summary:\n[\s\S]*$/m,''),'缺少總結工作'],
 ];
 for(const [id,what,f,needle] of muts){const y=f(yml);const p=checkWorkflow(y,cfg,sh);say(id,y!==yml&&p.some(x=>x.includes(needle)),`${what}：${y===yml?'改不到（測試本身要更新）':p.join('；')||'沒抓到'}`)}
 {const s2=sh.split('\n').filter(l=>!/\$REP stage qte /.test(l)).join('\n');const p=checkWorkflow(yml,cfg,s2);say('V28-runall',s2!==sh&&p.some(x=>x.includes('qte')),`run_all.sh 少跑 QTE：${p.join('；')||'沒抓到'}`)}
}catch(e){say('V26-tool',false,'自我驗收工具出錯：'+e.message)}
finally{fs.rmSync(tmp,{recursive:true,force:true})}
