// 測試報告（Claude 2026-11-25，QA 升級 PR-A：QA-01 結果真實性、QA-02 結構化報告）
// run_all.sh 每跑完一個階段就記一筆，最後 finish 產生 test-results/report.json 和 report.md。
// 每個階段只能是六種狀態之一：
//   PASS 通過｜FAIL 失敗｜SKIP 刻意略過（FAST 模式、SKIP_LONG）｜NOT_RUN 該跑但沒跑成（缺 playwright 等）
//   ERROR 測試工具自己出錯（沒有結果可看）｜TODO 已知暫緩（只用在個別項目，階段本身不會是 TODO）
// 總結：只有每個階段都是 PASS 才會寫「全部通過」。有 SKIP／NOT_RUN 就寫出哪幾項沒跑。
// 用法（run_all.sh 會呼叫，平常不用自己打）：
//   node tests/helpers/test-reporter.cjs init <fast|full> [冒煙步數] [長路線動作數] [生存路線動作數]
//   node tests/helpers/test-reporter.cjs node <TAP 檔> <exit code> <秒數>
//   node tests/helpers/test-reporter.cjs stage <代號> <名稱> <狀態> <秒數> [說明] [細節 JSON 檔]
//   node tests/helpers/test-reporter.cjs finish
// 輸出資料夾：環境變數 QA_OUT，預設 test-results/（不進 git）。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execSync}=require('node:child_process');
const ROOT=path.resolve(__dirname,'../..');
const OUT=path.resolve(ROOT,process.env.QA_OUT||'test-results');
const RUN=path.join(OUT,'run.json');
const STATUS=['PASS','FAIL','SKIP','NOT_RUN','ERROR','TODO'];
const ZH={PASS:'通過',FAIL:'失敗',SKIP:'略過',NOT_RUN:'未測試',ERROR:'測試工具出錯',TODO:'暫緩'};

function taipei(d=new Date()){const t=new Date(d.getTime()+8*3600e3).toISOString().replace('Z','+08:00');return t.slice(0,19)+'+08:00'}
function git(cmd){try{return execSync('git '+cmd,{cwd:ROOT,stdio:['ignore','pipe','ignore']}).toString().trim()}catch(e){return null}}
function gameMeta(){
 const f=path.join(ROOT,'index.html');
 if(!fs.existsSync(f))return {error:'找不到 index.html'};
 const buf=fs.readFileSync(f),m=buf.toString('utf8').match(/ZC_VER=(\{[^}]*\})/);
 let v=null;try{v=m&&JSON.parse(m[1])}catch(e){}
 return {version:v&&v.v||null,build:v&&v.b||null,versionTime:v&&v.t||null,sha256:crypto.createHash('sha256').update(buf).digest('hex'),bytes:buf.length};
}
function pwVersion(){try{return require('playwright/package.json').version}catch(e){return null}}
function load(){if(!fs.existsSync(RUN))throw new Error('還沒有 init：'+RUN);return JSON.parse(fs.readFileSync(RUN,'utf8'))}
function save(r){fs.writeFileSync(RUN,JSON.stringify(r,null,1))}

// 必要階段清單（tests/stages.json，2026-12-01）：清單上的階段沒有結果＝未測試，重複＝測試工具出錯。
// 以前只看「有記錄到的階段」，run_all.sh 少跑一段照樣寫全部通過；現在 finish、merge 都要核對。
function stagesCfg(root=ROOT){try{return JSON.parse(fs.readFileSync(path.join(root,'tests','stages.json'),'utf8'))}catch(e){return null}}
function complete(stages,required){
 const out=stages.slice();
 if(!Array.isArray(required)||!required.length){out.push({id:'stages',name:'必要階段清單',status:'ERROR',seconds:0,note:'找不到或讀不出 tests/stages.json，無法核對階段是否齊全'});return out}
 const ids=stages.map(s=>s.id);
 for(const id of new Set(ids)){const n=ids.filter(x=>x===id).length;if(n>1)out.push({id:'dup-'+id,name:'重複的階段結果',status:'ERROR',seconds:0,note:`「${id}」有 ${n} 份結果，不知道哪一份才對`})}
 for(const r of required)if(!ids.includes(r.id))out.push({id:r.id,name:r.name,status:'NOT_RUN',seconds:0,note:'沒有這個階段的結果（沒有跑到）'});
 return out;
}

// 解析 node --test 的 TAP 輸出。沒有總結行＝工具出錯，不能當通過。
function parseTap(txt,exit){
 const num=k=>{const m=txt.match(new RegExp('^# '+k+' (\\d+)','m'));return m?+m[1]:null};
 const c={tests:num('tests'),pass:num('pass'),fail:num('fail'),cancelled:num('cancelled'),skipped:num('skipped'),todo:num('todo')};
 const lines=txt.split('\n');
 const name=l=>l.replace(/^\s*(not )?ok \d+ - /,'').replace(/\s*#\s*(TODO|SKIP).*$/i,'').trim();
 const failed=lines.filter(l=>/^\s*not ok \d+ - /.test(l)&&!/#\s*(TODO|SKIP)/i.test(l)).map(name);
 const todo=lines.filter(l=>/^\s*(not )?ok \d+ - .*#\s*TODO/i.test(l)).map(name);
 const skipped=lines.filter(l=>/^\s*ok \d+ - .*#\s*SKIP/i.test(l)).map(name);
 let status,note;
 if(c.tests==null||c.pass==null){status='ERROR';note='沒有測試總結（Node 測試沒有正常跑完），exit '+exit}
 else if(c.tests===0){status='ERROR';note='一項測試都沒有跑到'}
 else if((c.fail||0)>0||(c.cancelled||0)>0){status='FAIL';note=`失敗 ${c.fail||0} 項${c.cancelled?`、中斷 ${c.cancelled} 項`:''}`}
 else if(exit!==0){status='ERROR';note='沒有失敗的測試，但 node --test 回傳 exit '+exit}
 else {status='PASS';note=`${c.tests} 項：通過 ${c.pass}${c.todo?`、暫緩 ${c.todo}`:''}${c.skipped?`、略過 ${c.skipped}`:''}`}
 return {status,note,counts:c,failed:[...new Set(failed)].slice(0,50),todo,skipped};
}

function summarize(r){
 const st=r.stages,has=s=>st.some(x=>x.status===s),list=s=>st.filter(x=>x.status===s).map(x=>x.name);
 let overall,text;
 if(has('FAIL')){overall='FAIL';text='有失敗：'+list('FAIL').join('、')}
 else if(has('ERROR')){overall='ERROR';text='測試工具出錯，沒有結果可以判斷：'+list('ERROR').join('、')}
 else if(has('NOT_RUN')){overall='NOT_RUN';text='沒有完整跑完，未測試：'+list('NOT_RUN').join('、')+(has('SKIP')?'；略過：'+list('SKIP').join('、'):'')}
 else if(has('SKIP')){overall='PARTIAL';text='跑了的都通過，但有略過：'+list('SKIP').join('、')}
 else if(st.length){overall='PASS';text='全部通過'}
 else {overall='ERROR';text='沒有任何階段的結果'}
 const todo=st.flatMap(x=>(x.todo||[]).map(t=>x.name+'：'+t));
 if(todo.length&&overall!=='FAIL'&&overall!=='ERROR')text+=`（另有暫緩 ${todo.length} 項）`;
 // exit code：失敗、出錯 → 1；完整模式缺階段 → 1；CI 上完整模式不准略過 → 1
 const ci=!!process.env.CI&&process.env.CI!=='false';
 let exit=0;
 if(overall==='FAIL'||overall==='ERROR')exit=1;
 else if(overall==='NOT_RUN'&&r.mode==='full')exit=1;
 else if(overall==='PARTIAL'&&r.mode==='full'&&ci)exit=1;
 return {overall,overallZh:ZH[overall]||'部分通過',text,todo,exit,warnings:st.flatMap(x=>(x.warnings||[]).map(w=>x.name+'：'+w))};
}

function md(rep){
 const g=rep.game,L=[];
 L.push(`## 零號病例 測試報告：${rep.summary.text}`,'');
 L.push(`- 模式：${rep.mode==='full'?'完整':'FAST'}　遊戲 v${g.version}／Build ${g.build}　commit ${(rep.commit||'').slice(0,7)}${rep.dirty?'（有未提交修改）':''}`);
 if(rep.args&&rep.args.seed!=null)L.push(`- 種子：${rep.args.seed}（重現：\`QA_SEED=${rep.args.seed} bash tests/run_all.sh full ${rep.args.smokeSteps||40} ${rep.args.longSteps||480}${rep.args.survivalSteps?' '+rep.args.survivalSteps:''}\`）`);
 L.push(`- index.html SHA-256：\`${g.sha256}\``,`- 開始 ${rep.started}　結束 ${rep.finished}　共 ${rep.seconds} 秒`,'');
 L.push('| 階段 | 狀態 | 秒 | 說明 |','|---|---|---|---|');
 for(const s of rep.stages)L.push(`| ${s.name} | ${ZH[s.status]}（${s.status}） | ${s.seconds} | ${String(s.note||'').replace(/\|/g,'／')} |`);
 if(rep.summary.warnings.length){L.push('','**警告**');for(const w of rep.summary.warnings)L.push('- '+w)}
 if(rep.summary.todo.length){L.push('','**暫緩（TODO）**');for(const t of rep.summary.todo)L.push('- '+t)}
 for(const s of rep.stages)if(s.failed&&s.failed.length){L.push('',`**${s.name} 失敗項目**`);for(const f of s.failed.slice(0,20))L.push('- '+f)}
 return L.join('\n')+'\n';
}

// CI 總結工作（2026-12-01）：把各工作交上來的結果合成一份報告。任何一層不對都不能寫全部通過：
//   1. 工作層：tests/stages.json 的 ci.jobs 每個都要在 needs 裡、結果是 success（skipped／cancelled＝未測試，failure＝失敗，沒列到＝出錯）
//   2. 結果層：主體報告、自我驗收結果都要在；commit、index.html SHA-256 要和總結工作自己 checkout 的一致；
//      主體要是完整模式、冒煙步數與長路線動作數不能低於 ci.minArgs
//   3. 階段層：主體的階段照 runAll 清單核對（缺＝未測試、重複＝出錯），自我驗收另成一個階段
// 參數：runAll＝主體 report.json 內容（null＝沒有），selfcheck＝selfcheck.json 內容，needs＝toJSON(needs)，expect＝{commit,sha256}
function merge({runAll,selfcheck,needs,expect,cfg,attempt}){
 const stages=[],warn=[];
 const C=cfg&&cfg.ci;
 if(!C||!Array.isArray(C.jobs)||!C.selfcheck||!C.minArgs){stages.push({id:'stages',name:'必要階段清單',status:'ERROR',seconds:0,note:'tests/stages.json 沒有 ci 設定，無法核對'});return {stages,warnings:warn}}
 // 1. 工作層
 {const s={id:'jobs',name:'CI 工作結果',seconds:0};const miss=[],bad=[],skip=[];
  if(!needs||typeof needs!=='object'){s.status='ERROR';s.note='沒有收到各工作的結果（NEEDS_JSON）'}
  else{for(const j of C.jobs){const n=needs[j];if(!n||!n.result)miss.push(j);else if(n.result==='failure')bad.push(j);else if(n.result!=='success')skip.push(j+'（'+n.result+'）')}
   const extra=Object.keys(needs).filter(j=>!C.jobs.includes(j));if(extra.length)warn.push('總結工作多等了不在清單上的工作：'+extra.join('、'));
   s.status=miss.length?'ERROR':bad.length?'FAIL':skip.length?'NOT_RUN':'PASS';
   // 狀態取最嚴重的一種，說明把每一類都寫出來（2026-12-01：以前只寫最嚴重那類，失敗＋略過時看不到略過）
   const parts=[miss.length&&'總結工作沒有等到：'+miss.join('、'),bad.length&&'工作失敗：'+bad.join('、'),skip.length&&'工作沒有跑完：'+skip.join('、')].filter(Boolean);
   s.note=parts.length?parts.join('；'):C.jobs.join('、')+' 都成功'}
  if(attempt>1)warn.push(`這是第 ${attempt} 次執行（有重跑過），之前的失敗可能是不穩定的測試`);
  if(warn.length)s.warnings=warn.slice();
  stages.push(s)}
 // 2、3. 主體
 const same=(o,what)=>{const p=[];if(!o)return p;
  if(o.commit!==expect.commit)p.push(`${what}的 commit ${String(o.commit).slice(0,7)} 和這次 ${String(expect.commit).slice(0,7)} 不同`);
  if(o.sha!==expect.sha256)p.push(`${what}的 index.html SHA-256 和這次不同`);return p};
 if(!runAll||!Array.isArray(runAll.stages)){stages.push({id:'run_all',name:'主體報告',status:'ERROR',seconds:0,note:'沒有主體報告（report.json），沒有結果可以判斷'});stages.push(...complete([],cfg.runAll).filter(x=>x.id!=='stages'))}
 else{const p=same({commit:runAll.commit,sha:runAll.game&&runAll.game.sha256},'主體報告');
  if(runAll.mode!=='full')p.push('主體不是完整模式（'+runAll.mode+'）');
  const ar=runAll.args||{};for(const k of Object.keys(C.minArgs))if(!(+ar[k]>=C.minArgs[k]))p.push(`${k} 是 ${ar[k]}，少於規定的 ${C.minArgs[k]}`);
  if(p.length)stages.push({id:'run_all',name:'主體報告核對',status:'ERROR',seconds:0,note:p.join('；')});
  stages.push(...complete(runAll.stages,cfg.runAll))}
 // 自我驗收
 {const S=C.selfcheck,s={id:S.id,name:S.name,seconds:0};
  if(!selfcheck||!Array.isArray(selfcheck.checks)){s.status='ERROR';s.note='沒有自我驗收結果（selfcheck.json）'}
  else{const ck=selfcheck.checks,f=ck.filter(c=>c.status==='失敗'),nr=ck.filter(c=>c.status!=='失敗'&&c.status!=='通過');
   s.seconds=+(+selfcheck.seconds||0).toFixed(1);const p=same({commit:selfcheck.commit,sha:selfcheck.sha256},'自我驗收');
   if(p.length){s.status='ERROR';s.note=p.join('；')}
   else if(!ck.length){s.status='ERROR';s.note='自我驗收一項都沒有跑到'}
   else if(f.length){s.status='FAIL';s.note=`${ck.length} 項：失敗 ${f.length}`;s.failed=f.map(c=>c.id+(c.note?'：'+c.note:''))}
   else if(nr.length){s.status='NOT_RUN';s.note=`${ck.length} 項：未測試 ${nr.length}（${nr.map(c=>c.id).join('、')}）`}
   else{s.status='PASS';s.note=`${ck.length} 項全部通過`}}
  stages.push(s)}
 return {stages,warnings:warn};
}
function mergeCli(runDir,scDir){
 fs.mkdirSync(OUT,{recursive:true});
 const rd=f=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch(e){return null}};
 const runAll=runDir?rd(path.join(runDir,'report.json')):null,selfcheck=scDir?rd(path.join(scDir,'selfcheck.json')):null;
 let needs=null;try{needs=process.env.NEEDS_JSON?JSON.parse(process.env.NEEDS_JSON):null}catch(e){}
 const game=gameMeta(),commit=git('rev-parse HEAD')||process.env.GITHUB_SHA||null,attempt=+(process.env.GITHUB_RUN_ATTEMPT||1);
 const m=merge({runAll,selfcheck,needs,expect:{commit,sha256:game.sha256},cfg:stagesCfg(),attempt});
 const r={mode:'full',stages:m.stages};
 const rep={schema:1,tool:'CI 總結工作（test-reporter merge）',mode:'full',args:runAll&&runAll.args||null,started:runAll&&runAll.started||null,finished:taipei(),
  seconds:Math.max(+(runAll&&runAll.seconds)||0,+(selfcheck&&selfcheck.seconds)||0),
  parts:{run_all:runAll?{seconds:runAll.seconds,started:runAll.started,finished:runAll.finished}:null,selfcheck:selfcheck?{seconds:selfcheck.seconds,count:(selfcheck.checks||[]).length}:null},
  game,commit,branch:process.env.GITHUB_HEAD_REF||null,dirty:false,
  ci:process.env.GITHUB_ACTIONS?{run:process.env.GITHUB_RUN_ID,attempt,event:process.env.GITHUB_EVENT_NAME,base:process.env.GITHUB_BASE_REF||null}:null,
  env:runAll&&runAll.env||null,stages:m.stages};
 rep.summary=summarize(r);
 fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(rep,null,1));
 let txt=md(rep);
 txt=txt.replace(/(- 開始 .*\n)/,`$1- 各工作實際時間：主體 ${rep.parts.run_all?rep.parts.run_all.seconds+' 秒':'沒有結果'}、自我驗收 ${rep.parts.selfcheck&&rep.parts.selfcheck.seconds!=null?rep.parts.selfcheck.seconds+' 秒':'沒有結果'}（兩個同時跑）\n`);
 fs.writeFileSync(path.join(OUT,'report.md'),txt);
 if(process.env.GITHUB_STEP_SUMMARY)try{fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,txt)}catch(e){}
 for(const s of rep.stages)console.log(`[${s.status}] ${s.name}${s.note?'：'+s.note:''}`);
 console.log(`== 總結（CI 合併）：${rep.summary.text}`);
 console.log(`   v${game.version}／Build ${game.build}　SHA-256 ${game.sha256}`);
 process.exit(rep.summary.exit);
}

function cli(cmd,a){
if(cmd==='init'){
 fs.mkdirSync(OUT,{recursive:true});
 for(const f of ['report.json','report.md','node-tap.txt','node-warnings.txt'])fs.rmSync(path.join(OUT,f),{force:true});
 const mode=a[0]==='fast'?'fast':'full';
 save({schema:1,mode,args:{smokeSteps:a[1]?+a[1]:null,longSteps:a[2]?+a[2]:null,survivalSteps:a[3]?+a[3]:null,seed:process.env.QA_SEED!=null&&process.env.QA_SEED!==''?+process.env.QA_SEED:null},t0:Date.now(),started:taipei(),stages:[]});
}else if(cmd==='node'){
 const [file,exit,sec]=a,r=load();
 const txt=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'';
 const p=parseTap(txt,+exit);
 // 測試寫在 node-warnings.txt 的警告（例：tests/handoff.test.cjs 的 HANDOFF 超過 30 KB）放進這一段的「警告」，不影響結果
 const wf=path.join(OUT,'node-warnings.txt'),nw=fs.existsSync(wf)?[...new Set(fs.readFileSync(wf,'utf8').split('\n').filter(Boolean))]:[];
 r.stages.push({id:'node',name:'Node 邏輯測試',status:p.status,seconds:+(+sec).toFixed(1),note:p.note,counts:p.counts,failed:p.failed,todo:p.todo,skipped:p.skipped,...(nw.length?{warnings:nw}:{})});
 save(r);console.log(`[${p.status}] Node 邏輯測試：${p.note}`);for(const w of nw)console.log('  警告：'+w);for(const f of p.failed.slice(0,20))console.log('  失敗：'+f);for(const t of p.todo)console.log('  暫緩：'+t);
}else if(cmd==='stage'){
 const [id,name,status,sec,note,detailFile]=a,r=load();
 if(!STATUS.includes(status)||status==='TODO')throw new Error('階段狀態只能是 PASS／FAIL／SKIP／NOT_RUN／ERROR：'+status);
 const s={id,name,status,seconds:+(+sec||0).toFixed(1),note:note||''};
 if(detailFile&&fs.existsSync(detailFile)){try{const d=JSON.parse(fs.readFileSync(detailFile,'utf8'));s.detail=d;if(d.warnings)s.warnings=d.warnings;if(d.failed)s.failed=d.failed}catch(e){s.status='ERROR';s.note+='（細節檔讀不出來：'+e.message+'）'}}
 else if(detailFile&&(status==='PASS'||status==='FAIL')){s.status='ERROR';s.note+='（沒有產生細節檔 '+path.basename(detailFile)+'）'}
 r.stages.push(s);save(r);console.log(`[${s.status}] ${name}${s.note?'：'+s.note:''}`);for(const w of s.warnings||[])console.log('  警告：'+w);
}else if(cmd==='merge'){
 mergeCli(a[0],a[1]);
}else if(cmd==='finish'){
 const r=load();
 r.stages=complete(r.stages,(stagesCfg()||{}).runAll);
 const rep={schema:1,tool:'tests/run_all.sh',mode:r.mode,args:r.args,started:r.started,finished:taipei(),seconds:Math.round((Date.now()-r.t0)/100)/10,
  game:gameMeta(),commit:git('rev-parse HEAD')||process.env.GITHUB_SHA||null,branch:process.env.GITHUB_HEAD_REF||git('rev-parse --abbrev-ref HEAD'),dirty:!!git('status --porcelain'),
  ci:process.env.GITHUB_ACTIONS?{run:process.env.GITHUB_RUN_ID,event:process.env.GITHUB_EVENT_NAME,base:process.env.GITHUB_BASE_REF||null}:null,
  env:{node:process.version,playwright:pwVersion(),platform:process.platform},stages:r.stages};
 rep.summary=summarize(r);
 fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(rep,null,1));
 const m=md(rep);fs.writeFileSync(path.join(OUT,'report.md'),m);
 if(process.env.GITHUB_STEP_SUMMARY)try{fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,m)}catch(e){}
 console.log(`== 總結（${rep.mode==='full'?'完整':'FAST'} 模式）：${rep.summary.text}`);
 console.log(`   報告：${path.relative(ROOT,path.join(OUT,'report.json'))}　v${rep.game.version}／Build ${rep.game.build}　SHA-256 ${rep.game.sha256}`);
 process.exit(rep.summary.exit);
}else{console.error('用法見檔案開頭');process.exit(2)}
}
if(require.main===module)cli(process.argv[2],process.argv.slice(3));
module.exports={parseTap,summarize,complete,merge,stagesCfg};
