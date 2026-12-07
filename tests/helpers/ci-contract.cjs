// CI 設定核對（2026-12-01）：完整測試拆成「主體」「自我驗收」「總結」三個工作後，
// 確認 test.yml 沒有少掉工作、總結有等每一個工作而且一定會跑、步數沒有被調低、run_all.sh 每個必要階段都有跑。
// 只讀文字，不依賴 YAML 套件。tests/ci-workflow.test.cjs 用它檢查倉庫；自我驗收 V28 拿改壞的副本確認它抓得到。
// 用法：checkWorkflow(test.yml 文字, tests/stages.json 內容, run_all.sh 文字) → 問題清單（空＝沒問題）
function jobBlocks(yml){
 const lines=yml.split('\n');const at=lines.findIndex(l=>/^jobs:\s*$/.test(l));const jobs={};if(at<0)return jobs;
 let cur=null;
 for(const l of lines.slice(at+1)){
  if(/^\S/.test(l))break;
  const m=l.match(/^  ([\w-]+):\s*$/);
  if(m){cur=m[1];jobs[cur]=[];continue}
  if(cur)jobs[cur].push(l);
 }
 for(const k of Object.keys(jobs))jobs[k]=jobs[k].join('\n');
 return jobs;
}
function checkWorkflow(yml,cfg,runAllSh){
 const P=[],C=cfg&&cfg.ci;
 if(!C||!Array.isArray(C.jobs)||!cfg.runAll){P.push('tests/stages.json 缺 runAll 或 ci 設定');return P}
 if(!/^\s*pull_request:/m.test(yml))P.push('完整測試沒有在 PR 時觸發（缺 pull_request）');
 const J=jobBlocks(yml);
 for(const j of C.jobs){
  if(!J[j]){P.push(`缺少工作 ${j}`);continue}
  if(/^    if:/m.test(J[j]))P.push(`工作 ${j} 有條件（if:），可能被略過`);
  if(/continue-on-error/.test(J[j]))P.push(`工作 ${j} 有 continue-on-error，失敗會被吞掉`);
 }
 const S=J.summary;
 if(!S)P.push('缺少總結工作 summary');
 else{
  const nm=S.match(/^    needs:\s*\[([^\]]*)\]/m);const needs=nm?nm[1].split(',').map(s=>s.trim()).filter(Boolean):[];
  for(const j of C.jobs)if(!needs.includes(j))P.push(`總結工作沒有等 ${j}（needs 少了它）`);
  if(!/^    if:\s*always\(\)\s*$/m.test(S))P.push('總結工作不是 if: always()（前面失敗時它不會跑）');
  if(!/test-reporter\.cjs merge/.test(S))P.push('總結工作沒有跑 test-reporter.cjs merge');
  if(!/NEEDS_JSON:\s*\$\{\{\s*toJSON\(needs\)\s*\}\}/.test(S))P.push('總結工作沒有把 needs 交給 NEEDS_JSON');
 }
 if(J.run_all){
  const m=J.run_all.match(/bash tests\/run_all\.sh full (\d+) (\d+)/);
  if(!m)P.push('主體工作沒有跑 bash tests/run_all.sh full <冒煙步數> <長路線動作數>');
  else{if(+m[1]<C.minArgs.smokeSteps)P.push(`冒煙步數 ${m[1]} 少於規定 ${C.minArgs.smokeSteps}`);if(+m[2]<C.minArgs.longSteps)P.push(`長路線動作數 ${m[2]} 少於規定 ${C.minArgs.longSteps}`)}
 }
 // 2026-12-07（HANDOFF T-013）：重播證明鏈的舊檔在 git 紀錄裡，主體工作要先抓被引用的 commit，而且要在跑測試之前
 if(J.run_all){const f=J.run_all.indexOf('node tools/archive-fetch.cjs --pr'),r=J.run_all.indexOf('bash tests/run_all.sh full');if(f<0)P.push('主體工作沒有先跑 node tools/archive-fetch.cjs --pr（重播證明鏈的舊檔取不到）');else if(r>=0&&f>r)P.push('主體工作的 archive-fetch 要在 run_all.sh 之前')}
 // 2026-12-08（主人選 A）：主體工作用完整歷史（fetch-depth: 0），git fetch 不加 --depth／--filter／--unshallow
 //   （淺層 clone 用 --filter --unshallow 補歷史會讓 git 2.56.1 當掉；完整歷史的倉庫 fetch --depth 會變回淺層）
 if(J.run_all){if(!/^\s+fetch-depth:\s*0\s*$/m.test(J.run_all))P.push('主體工作的 actions/checkout 沒有 fetch-depth: 0（重播證明鏈要完整歷史判斷 HEAD 祖先）');
  for(const l of J.run_all.split('\n'))if(!/^\s*#/.test(l)&&/git fetch/.test(l)&&/--depth|--filter|--unshallow/.test(l))P.push('主體工作的 git fetch 不能加 --depth／--filter／--unshallow：'+l.trim())}
 if(J.selfcheck&&!/bash tests\/qa-selfcheck\.sh/.test(J.selfcheck))P.push('自我驗收工作沒有跑 tests/qa-selfcheck.sh');
 for(const s of cfg.runAll){
  const ok=s.id==='node'?/\$REP node /.test(runAllSh):new RegExp(`(\\$REP stage ${s.id} |'${s.id}\\|)`).test(runAllSh);
  if(!ok)P.push(`run_all.sh 沒有跑必要階段 ${s.id}（${s.name}）`);
 }
 return P;
}
module.exports={checkWorkflow,jobBlocks};
