// CI 設定與必要階段清單（2026-12-01，完整測試拆出自我驗收工作＋總結工作）
const {test}=require('node:test');const assert=require('node:assert');const fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
const {checkWorkflow}=require('./helpers/ci-contract.cjs');
const {complete,merge}=require('./helpers/test-reporter.cjs');
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const cfg=JSON.parse(rd('tests/stages.json'));

test('test.yml：主體、自我驗收都在，總結一定會跑而且等每個工作，步數不低於規定',()=>{
 assert.deepStrictEqual(checkWorkflow(rd('.github/workflows/test.yml'),cfg,rd('tests/run_all.sh')),[]);
});
test('必要階段：缺的補成未測試，重複的算測試工具出錯',()=>{
 const st=cfg.runAll.filter(s=>s.id!=='qte').map(s=>({id:s.id,name:s.name,status:'PASS'}));st.push({id:'node',status:'PASS'});
 const out=complete(st,cfg.runAll);
 assert.equal(out.find(s=>s.id==='qte').status,'NOT_RUN');
 assert.equal(out.find(s=>s.id==='dup-node').status,'ERROR');
 assert.equal(complete([],null).find(s=>s.id==='stages').status,'ERROR');
});
test('合併：全部齊全才通過，自我驗收沒有結果就不算通過',()=>{
 const expect={commit:'c1',sha256:'s1'};
 const runAll={mode:'full',commit:'c1',game:{sha256:'s1'},args:{smokeSteps:40,longSteps:480},stages:cfg.runAll.map(s=>({id:s.id,name:s.name,status:'PASS',seconds:1}))};
 const needs={run_all:{result:'success'},selfcheck:{result:'success'}};
 const sc={commit:'c1',sha256:'s1',seconds:3,checks:[{id:'V01',status:'通過'}]};
 const ok=merge({runAll,selfcheck:sc,needs,expect,cfg});
 assert(ok.stages.every(s=>s.status==='PASS'),JSON.stringify(ok.stages));
 assert.equal(merge({runAll,selfcheck:null,needs,expect,cfg}).stages.find(s=>s.id==='selfcheck').status,'ERROR');
});
test('合併：工作同時有失敗和被略過時，狀態是失敗，說明兩個都寫出來',()=>{
 const runAll={mode:'full',commit:'c1',game:{sha256:'s1'},args:{smokeSteps:40,longSteps:480},stages:cfg.runAll.map(s=>({id:s.id,name:s.name,status:'PASS',seconds:1}))};
 const j=merge({runAll,selfcheck:null,needs:{run_all:{result:'failure'},selfcheck:{result:'skipped'}},expect:{commit:'c1',sha256:'s1'},cfg}).stages.find(s=>s.id==='jobs');
 assert.equal(j.status,'FAIL');
 assert.match(j.note,/工作失敗：run_all/);assert.match(j.note,/工作沒有跑完：selfcheck（skipped）/);
});
test('archive-chain.yml：每週日台北 04:17＋手動觸發，完整歷史，抓全部封存檔並確認 main 祖先，跑完整驗證（主人 2026-12-07）',()=>{
 const y=rd('.github/workflows/archive-chain.yml');
 assert.match(y,/^\s*schedule:\s*\n\s*- cron: '17 20 \* \* 6'/m,'排程要是 UTC 週六 20:17（台北週日 04:17）');
 assert.match(y,/^\s*workflow_dispatch:/m);
 assert.match(y,/fetch-depth: 0/,'要完整歷史才能確認 main 祖先');
 assert.match(y,/node tools\/archive-fetch\.cjs --all --check-main/);
 assert.match(y,/node --test tests\/archive-chain-full\.cjs/);
 assert.doesNotMatch(y,/continue-on-error|^\s{4}if:/m,'不能吞掉失敗或加條件略過');
 // run_all.sh 每個 PR 不跑完整驗證（檔名不是 *.test.cjs），但檔案要在
 assert.ok(fs.existsSync(path.join(ROOT,'tests/archive-chain-full.cjs'))&&!/\.test\.cjs$/.test('archive-chain-full.cjs'));
});
test('ci-contract：主體工作拿掉 archive-fetch 或放到測試之後都要抓到',()=>{
 const y=rd('.github/workflows/test.yml'),sh=rd('tests/run_all.sh');
 assert.match(checkWorkflow(y.replace(/\n\s*- name: 取得封存的舊 commit[^\n]*\n\s*run: node tools\/archive-fetch\.cjs --pr/,''),cfg,sh).join('\n'),/archive-fetch/);
 const moved=y.replace('run: node tools/archive-fetch.cjs --pr','run: echo x').replace('bash tests/run_all.sh full 40 480','bash tests/run_all.sh full 40 480 && node tools/archive-fetch.cjs --pr');
 assert.match(checkWorkflow(moved,cfg,sh).join('\n'),/之前/);
});
test('ci-contract：主體工作拿掉完整歷史（fetch-depth: 0）、或 git fetch 加 --depth／--filter／--unshallow 都要抓到（2026-12-08）',()=>{
 const y=rd('.github/workflows/test.yml'),sh=rd('tests/run_all.sh');
 assert.deepEqual(checkWorkflow(y,cfg,sh),[],'現在的設定通過');
 assert.match(checkWorkflow(y.replace(/\n\s*with:\n\s*fetch-depth: 0/,''),cfg,sh).join('\n'),/fetch-depth: 0/,'拿掉 fetch-depth: 0');
 for(const bad of ['--depth=1','--filter=blob:none','--filter=tree:0 --unshallow'])
  assert.match(checkWorkflow(y.replace('run: git fetch --no-tags origin','run: git fetch --no-tags '+bad+' origin'),cfg,sh).join('\n'),/不能加/,'取得比對基準加 '+bad);
});
