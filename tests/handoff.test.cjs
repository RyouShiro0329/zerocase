// docs/HANDOFF.md 只寫現況、固定 5 段、拿掉的東西要有去處（主人 2026-12-07 定案；docs/RULES.md 第七節）
// 1. 5 段固定標題；「目前版本」的版本、Build、SHA-256 和 src/version.json、index.html 一致；第 3～5 段每條有 D-／T-／K- 編號
// 2. 和基準分支（origin/main，CI 上是 PR 要合進去的分支）的 HANDOFF 比：拿掉的每一行，原文必須在 docs/archive/handoff/*.md 或 docs/VERSIONS.md
//    抓不到基準分支：本機寫未測試；CI（CI=true）直接失敗
// 3. 拿掉的編號要在 VERSIONS.md 結案紀錄寫「完成（#PR）」或「主人 日期 決定…」；結案過的編號不能再出現
// 4. 超過 30 KB 只在報告裡警告，不失敗
// 每一項都有反向檢查：在記憶體裡做一份違規的版本，證明抓得到（不改倉庫裡的檔案）
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('./helpers/handoff.cjs');

const cur=H.current();
const base=H.baseHandoff();
const noBase=t=>{
 const msg=`找不到基準分支 ${base.ref} 的 docs/HANDOFF.md（要先 git fetch origin main）`;
 if(process.env.CI==='true')assert.fail('CI 上一定要能比對：'+msg);
 t.skip('未測試：'+msg);
};
const sub=(s,a,b)=>{assert.equal(s.split(a).length,2,'反向檢查的取代目標要剛好一處：'+a);return s.replace(a,b)};

test('第 1 項：5 段固定標題、目前版本一致、項目都有編號',()=>{
 assert.deepEqual(H.checkStructure(cur.text,cur.ver,cur.sha),[]);
});

test('第 1 項反向：少一段、順序錯、版本／Build／SHA 不符、沒編號、編號重複或放錯段都抓得到',()=>{
 const T=cur.text,ck=t=>H.checkStructure(t,cur.ver,cur.sha);
 assert.ok(ck(sub(T,'## 5. 已知問題\n','')).length,'少一段');
 assert.ok(ck(sub(sub(T,'## 3. 待主人決定','## X'),'## 4. 待辦','## 3. 待主人決定').replace('## X','## 4. 待辦')).length,'順序錯');
 assert.ok(ck(T+'\n## 6. 其他\n').length,'多一段');
 assert.ok(ck(sub(T,'- 版本：v'+cur.ver.v,'- 版本：v0.0.1')).length,'版本不符');
 assert.ok(ck(sub(T,'- Build：'+cur.ver.b+'\n','- Build：1\n')).length,'Build 不符');
 assert.ok(ck(sub(T,cur.sha,'0'.repeat(64))).length,'SHA 不符');
 assert.ok(ck(sub(T,'## 4. 待辦\n','## 4. 待辦\n- 沒有編號的待辦\n')).length,'沒編號');
 assert.ok(ck(sub(T,'## 4. 待辦\n','## 4. 待辦\n- **T-001**：重複\n')).length,'編號重複');
 assert.ok(ck(sub(T,'## 4. 待辦\n','## 4. 待辦\n- **K-999**：放錯段\n')).length,'放錯段');
});

test('第 2 項：拿掉的每一行都原封不動在封存檔或 VERSIONS.md',t=>{
 if(base.text==null)return noBase(t);
 const miss=H.checkRemovedLines(base.text,cur.text,[...H.readArchive(),cur.versions]);
 assert.deepEqual(miss,[],'這些行從 HANDOFF 拿掉了，但封存檔和 VERSIONS.md 都找不到原文（改寫也算拿掉）');
});

test('第 2 項反向：拿掉沒封存、封存時改了字都抓得到；目前版本那段不算',()=>{
 const before='# 標題\n\n## 1. 目前版本\n- 版本：v0.1.0\n\n## 4. 待辦\n- **T-001**：舊的寫法\n- **T-002**：還在\n';
 const after='# 標題\n\n## 1. 目前版本\n- 版本：v0.2.0\n\n## 4. 待辦\n- **T-002**：還在\n';
 assert.deepEqual(H.checkRemovedLines(before,after,[]),['- **T-001**：舊的寫法'],'拿掉沒封存');
 assert.deepEqual(H.checkRemovedLines(before,after,['- **T-001**：舊的寫法 ']),['- **T-001**：舊的寫法'],'封存時多一個空白也不算');
 assert.deepEqual(H.checkRemovedLines(before,after,['x\n- **T-001**：舊的寫法\ny']),[],'原文封存就通過');
 // 用真的檔案：從現在的 HANDOFF 拿掉一行、封存裡也沒有，要抓到
 const line=cur.text.split('\n').find(l=>/^- \*\*[DTK]-\d{3}\*\*/.test(l));
 assert.deepEqual(H.checkRemovedLines(cur.text+'\n- **T-998**：新加的一行，沒封存就拿掉\n',cur.text,[...H.readArchive(),cur.versions]),['- **T-998**：新加的一行，沒封存就拿掉']);
 if(!line)return; // 三段都清空時沒有現成的項目可以改，上面的假資料已經證明抓得到
 const changed=sub(cur.text,line,line+'（改了進度）');
 assert.deepEqual(H.checkRemovedLines(changed,cur.text,[...H.readArchive(),cur.versions]).length,1,'改了進度的那一行原文沒封存要抓到');
});

test('第 3 項：拿掉的編號都有結案紀錄、結案過的編號沒有再用',t=>{
 assert.ok(H.closures(cur.versions),'VERSIONS.md 要有結案紀錄表');
 if(base.text==null)return noBase(t);
 assert.deepEqual(H.checkIds(base.text,cur.text,cur.versions),[]);
});

test('第 3 項反向：沒紀錄、紀錄格式不對、結案編號重用都抓得到',()=>{
 const before='## 3. 待主人決定\n- **D-001**：甲\n## 4. 待辦\n- **T-001**：乙\n## 5. 已知問題\n- **K-001**：丙\n';
 const after='## 3. 待主人決定\n## 4. 待辦\n## 5. 已知問題\n';
 const V=rows=>'# 版本\n\n'+H.CLOSE_HEAD+'\n\n| 編號 | 結果 | 日期 | PR／依據 |\n|---|---|---|---|\n'+rows+'\n## 下一段\n| T-009 | 完成（#1） | x | x |\n';
 assert.equal(H.checkIds(before,after,V('')).length,3,'三個都沒紀錄');
 assert.equal(H.checkIds(before,after,V('| D-001 | 主人 2026-12-07 決定不做 | 2026-12-07 | 對話 |\n| T-001 | 完成（#141） | 2026-12-07 | #141 |\n| K-001 | 修好了 | 2026-12-07 | x |\n')).length,1,'K-001 格式不對');
 assert.deepEqual(H.checkIds(before,after,V('| D-001 | 主人 2026-12-07 決定改成 T-002 | 2026-12-07 | 對話 |\n| T-001 | 完成（#141） | 2026-12-07 | #141 |\n| K-001 | 完成（#142） | 2026-12-08 | #142 |\n')),[]);
 assert.equal(H.checkIds(before,before,V('| T-001 | 完成（#141） | 2026-12-07 | #141 |\n')).length,1,'結案過的 T-001 還在 HANDOFF');
 assert.ok(H.checkIds(before,after,'# 沒有表').length,'少了結案紀錄表');
 assert.equal(H.closures(V('')).has('T-009'),false,'表後面別的段落不算');
 // 用真的檔案：拿掉一個現有編號、VERSIONS 沒寫，要抓到
 const id=[...H.idsOf(cur.text)][0];
 if(!id)return; // 三段都清空時用上面的假資料就夠
 const line=cur.text.split('\n').find(l=>l.startsWith('- **'+id+'**'));
 assert.deepEqual(H.checkIds(cur.text,cur.text.replace(line+'\n',''),cur.versions),[`${id} 從 HANDOFF 拿掉了，但 VERSIONS.md 結案紀錄沒有這一列`]);
});

test('第 4 項：超過 30 KB 只警告、不失敗',t=>{
 const w=H.sizeWarning(cur.bytes);
 if(w){H.reportWarning('HANDOFF：'+w);t.diagnostic('警告：'+w)}
 assert.ok(true);
});

test('第 4 項反向：30 KB 以內沒有警告、超過才有',()=>{
 assert.equal(H.sizeWarning(H.WARN_BYTES),null);
 assert.match(H.sizeWarning(H.WARN_BYTES+1),/超過 30 KB/);
 assert.match(H.sizeWarning(74444),/74444 位元組/,'改版前的 74 KB HANDOFF 會被警告');
});

// ---- 第 5 項：tools/handoff-sync.cjs（主人 2026-12-07 定案）----
// 上面 4 項用 tests/helpers/handoff.cjs 獨立判斷，不呼叫 handoff-sync 的程式；
// 下面反向檢查反過來，拿那 4 項的獨立判斷驗收工具的輸出，工具出錯時兩邊不會一起錯。
const os=require('node:os'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const ROOT=path.join(__dirname,'..'),SYNC=path.join(ROOT,'tools','handoff-sync.cjs');
const S=require(SYNC);
const runSync=(args,cwd=ROOT)=>cp.spawnSync(process.execPath,[SYNC,...args],{cwd,encoding:'utf8'});
const TODAY='2026-12-07';
const HO=(items={})=>['# 測試','','## 1. 目前版本','- 版本：v0.1.0','- Build：1','- index.html SHA-256：`'+'a'.repeat(64)+'`','- main commit：`1234567`（PR #1 合併；正式站 https://ryoushiro0329.github.io/zerocase/）','','## 2. 進行中的 PR','','## 3. 待主人決定',...(items.D||[]),'','## 4. 待辦',...(items.T||[]),'','## 5. 已知問題',...(items.K||[]),''].join('\n');
const VER=(rows,tail='')=>'# 版本\n\n'+H.CLOSE_HEAD+'\n\n說明\n\n| 編號 | 結果 | 日期 | PR／依據 |\n|---|---|---|---|\n'+(rows||'')+'\n## 後面\n'+tail;
const ctx=o=>({handoff:HO(),versions:VER(),archives:{},base:null,ver:{v:'0.1.0',b:1},sha:'a'.repeat(64),main:{hash:'1234567',pr:'1'},today:TODAY,check:false,...o});

test('第 5 項：handoff-sync --check 通過（HANDOFF 已經同步過）',()=>{
 const r=runSync(['--check']);
 assert.equal(r.status,0,'請先跑 node tools/handoff-sync.cjs：\n'+r.stdout+r.stderr);
});

test('第 5 項反向（目前版本）：版本、Build、SHA、main commit 改寫；check 模式只列不改、不比 main commit；少一行報錯',()=>{
 const c=ctx({ver:{v:'0.2.0',b:2},sha:'b'.repeat(64),main:{hash:'89abcde',pr:'7'}});
 const r=S.sync(c);
 assert.deepEqual(r.errors,[]);
 assert.equal(r.changes.length,4);
 assert.match(r.handoff,/^- 版本：v0\.2\.0$/m);assert.match(r.handoff,/^- Build：2$/m);
 assert.match(r.handoff,new RegExp('^- index\\.html SHA-256：`'+'b'.repeat(64)+'`$','m'));
 assert.match(r.handoff,/^- main commit：`89abcde`（PR #7 合併；正式站 /m);
 assert.deepEqual(H.checkStructure(r.handoff,{v:'0.2.0',b:2},'b'.repeat(64)),[],'獨立檢查認可工具的輸出');
 const k=S.sync({...c,check:true});
 assert.equal(k.changes.length,3,'check 模式不比 main commit');
 assert.ok(!k.changes.some(x=>x.includes('main commit')));
 assert.deepEqual(S.sync(ctx({main:null})).changes,[],'抓不到 git 時 main commit 那一行不動');
 assert.ok(S.sync(ctx({handoff:HO().replace(/^- Build：1\n/m,'')})).errors.length,'少了 Build 那一行要報錯');
 assert.equal(S.sync(ctx()).changes.length,0,'已經同步就沒有變化');
});

test('第 5 項反向（配號）：T-? 換成沒用過的下一號（結案、封存、origin/main 的都算），放錯段報錯',()=>{
 const c=ctx({handoff:HO({T:['- **T-004**：甲','- **T-?**：新一','- **T-?**：新二'],D:['- **D-?**：新決定']}),
  versions:VER('| T-009 | 完成（#3） | 2026-12-01 | #3 |\n'),archives:{'2026-11.md':'- **D-012**：舊的'},base:HO({K:['- **K-020**：main 上的']})});
 const r=S.sync(c);
 assert.deepEqual(r.errors,[]);
 assert.match(r.handoff,/^- \*\*T-010\*\*：新一$/m,'跳過結案過的 T-009');
 assert.match(r.handoff,/^- \*\*T-011\*\*：新二$/m);
 assert.match(r.handoff,/^- \*\*D-013\*\*：新決定$/m,'封存檔裡的 D-012 也不重用');
 assert.match(S.sync({...c,handoff:HO({K:['- **K-?**：x']})}).handoff,/K-021/,'origin/main 上的 K-020 也不重用');
 assert.equal(S.sync({...c,handoff:HO({T:['- **T-?**：x']}),versions:VER('','- T-050 只是內文提到\n')}).handoff.match(/T-(\d+)/)[1],'051','VERSIONS 內文提到的號碼也算用過');
 assert.deepEqual(H.checkStructure(r.handoff,c.ver,c.sha),[],'獨立檢查認可配號結果');
 assert.ok(H.checkStructure(c.handoff,c.ver,c.sha).length,'沒配號前獨立檢查會失敗');
 const bad=S.sync(ctx({handoff:HO({T:['- **K-?**：放錯段']})}));
 assert.equal(bad.errors.length,1,'放錯段要報錯');assert.equal(bad.handoff,HO({T:['- **K-?**：放錯段']}),'報錯時什麼都不改');
 assert.ok(S.sync({...c,check:true}).changes.some(x=>x.startsWith('配號')),'check 模式列出未配號');
});

test('第 5 項反向（結案搬移）：完成／不做搬進 VERSIONS 與封存，獨立檢查第 2、3 項認可；標記寫錯報錯不改',()=>{
 const base=HO({T:['- **T-001**：舊寫法','- **T-002**：留著','- **T-003**：有子項目','  - 子項目一'],D:['- **D-001**：要不要做']});
 const now=HO({T:['- **T-001**：新寫法 [完成 #143]','- **T-002**：留著','- **T-003**：有子項目 [完成 #143]','  - 子項目一'],D:['- **D-001**：要不要做 [不做 主人 2026-12-06 太複雜]']});
 const c=ctx({handoff:now,base,archives:{'2026-12.md':'# 舊封存\n'}});
 const r=S.sync(c);
 assert.deepEqual(r.errors,[]);
 assert.ok(!/T-001|T-003|D-001|子項目一/.test(r.handoff),'從 HANDOFF 拿掉（含子項目）');
 assert.match(r.handoff,/^- \*\*T-002\*\*：留著$/m,'沒標記的留著');
 assert.match(r.versions,/^\| T-001 \| 完成（#143） \| 2026-12-07 \| #143 \|$/m);
 assert.match(r.versions,/^\| D-001 \| 主人 2026-12-06 決定不做：太複雜 \| 2026-12-06 \| 對話 \|$/m);
 assert.ok(r.versions.indexOf('| D-001 |')<r.versions.indexOf('## 後面'),'寫在結案紀錄表裡');
 const a=r.archives['2026-12.md'];
 assert.ok(a.startsWith('# 舊封存\n'),'接在原本的封存檔後面');
 for(const l of ['- **T-001**：新寫法','- **T-001**：舊寫法','- **T-003**：有子項目','  - 子項目一','- **D-001**：要不要做'])assert.ok(a.split('\n').includes(l),'封存原文：'+l);
 assert.ok(!a.includes('[完成'),'封存的是去掉標記的原文');
 // 用獨立的第 2、3 項檢查驗收
 assert.deepEqual(H.checkRemovedLines(base,r.handoff,[a,r.versions]),[],'第 2 項認可');
 assert.deepEqual(H.checkIds(base,r.handoff,r.versions),[],'第 3 項認可');
 assert.ok(H.checkIds(base,r.handoff,c.versions).length,'沒寫 VERSIONS 時第 3 項會失敗');
 assert.ok(H.checkRemovedLines(base,r.handoff,[r.versions]).length,'沒封存時第 2 項會失敗');
 // 新月份的封存檔自動建立
 assert.match(S.sync({...c,archives:{},today:'2027-01-02'}).archives['2027-01.md'],/^# HANDOFF 封存：2027-01/);
 // 先配號再結案
 const nn=S.sync(ctx({handoff:HO({T:['- **T-?**：一做就完 [完成 #150]']})}));
 assert.deepEqual(nn.errors,[]);assert.match(nn.versions,/\| T-001 \| 完成（#150）/);
 // 標記寫錯：報錯、三個檔都不改
 for(const m of ['[完成]','[完成 #?]','[完成 143]','[不做 2026-12-06 原因]','[不做 主人 2026-12-06]']){
  const h=HO({T:['- **T-001**：x '+m]}),e=S.sync(ctx({handoff:h}));
  assert.equal(e.errors.length,1,'要報錯：'+m);
  assert.equal(e.handoff,h);assert.deepEqual(e.archives,{});
 }
 assert.ok(S.sync(ctx({handoff:now,versions:'# 沒有表\n'})).errors.length,'VERSIONS 沒有結案表要報錯');
 assert.ok(S.sync({...c,check:true}).changes.some(x=>x.startsWith('結案')),'check 模式列出待搬移');
});

test('第 5 項反向（指令）：--check 不改檔、需要同步就失敗；寫入後 --check 通過、再跑一次沒有變化',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'handoff-sync-'));
 try{
  fs.mkdirSync(path.join(dir,'docs','archive','handoff'),{recursive:true});fs.mkdirSync(path.join(dir,'src'));
  fs.writeFileSync(path.join(dir,'index.html'),'<!doctype html>測試');
  fs.writeFileSync(path.join(dir,'src','version.json'),JSON.stringify({v:'0.1.0',b:1}));
  const sha=crypto.createHash('sha256').update(fs.readFileSync(path.join(dir,'index.html'))).digest('hex');
  const ho=HO({T:['- **T-001**：做完了 [完成 #143]','- **T-?**：新的']});
  fs.writeFileSync(path.join(dir,'docs','HANDOFF.md'),ho);fs.writeFileSync(path.join(dir,'docs','VERSIONS.md'),VER());
  const snap=()=>['docs/HANDOFF.md','docs/VERSIONS.md'].map(f=>fs.readFileSync(path.join(dir,f),'utf8')).concat(fs.readdirSync(path.join(dir,'docs','archive','handoff')).join(','));
  const before=snap();
  const k=runSync(['--check','--root',dir,'--today',TODAY],dir);
  assert.equal(k.status,1,'需要同步要失敗');
  for(const w of ['SHA-256','T-? → T-002','結案：T-001'])assert.ok(k.stderr.includes(w),'列出：'+w+'\n'+k.stderr);
  assert.deepEqual(snap(),before,'--check 不改任何檔案');
  const w=runSync(['--root',dir,'--today',TODAY],dir);
  assert.equal(w.status,0,w.stderr);
  const out=fs.readFileSync(path.join(dir,'docs','HANDOFF.md'),'utf8');
  assert.ok(out.includes(sha)&&out.includes('- **T-002**：新的')&&!out.includes('T-001'));
  assert.ok(fs.existsSync(path.join(dir,'docs','archive','handoff','2026-12.md')));
  assert.equal(runSync(['--check','--root',dir,'--today',TODAY],dir).status,0,'寫入後 --check 通過');
  const again=snap();
  assert.equal(runSync(['--root',dir,'--today',TODAY],dir).status,0);
  assert.deepEqual(snap(),again,'再跑一次沒有變化');
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

test('第 5 項：tools/release.py 升版重建後會執行 handoff-sync（反向：拿掉那一行要抓到）',()=>{
 const src=fs.readFileSync(path.join(ROOT,'tools','release.py'),'utf8');
 const ok=t=>{const b=t.indexOf("'build.cjs'), '--check']"),h=t.indexOf("'handoff-sync.cjs')], cwd=root, check=True)");return b>=0&&h>b};
 assert.ok(ok(src),'release.py 要在 build.cjs --check 之後呼叫 tools/handoff-sync.cjs（check=True）');
 assert.equal(ok(src.replace(/^subprocess\.run\(\['node', str\(root \/ 'tools' \/ 'handoff-sync\.cjs'\)\].*\n/m,'')),false,'拿掉呼叫要抓到');
});

// ---- 第 6 項（主人 2026-12-07 定案）：「進行中的 PR」只列其他還開著的 PR；已合併的由 handoff-sync 讀 origin/main 的合併紀錄自動拿掉並封存原文 ----
const HOP=prs=>HO().replace('## 2. 進行中的 PR\n','## 2. 進行中的 PR\n'+prs.join('\n')+'\n');
test('第 6 項：已合併的 PR 從「進行中的 PR」拿掉（連同縮排的下一行），原文封存；沒合併的、只是提到號碼的都不動',()=>{
 const c=ctx({handoff:HOP(['- #142（`chore/a`）：做甲。等完整測試。','  - 補充：第二行','- #150（`chore/b`）：做乙。','- 參考 #142 的寫法（不是 PR 條目）']),merged:[141,142]});
 const r=S.sync(c);
 assert.deepEqual(r.errors,[]);
 const sec=r.handoff.split('## 2. 進行中的 PR')[1].split('## 3.')[0];
 assert.ok(!sec.includes('- #142')&&!sec.includes('補充：第二行'),'#142 和它縮排的下一行要拿掉');
 assert.ok(sec.includes('- #150')&&sec.includes('- 參考 #142 的寫法'),'沒合併的、不是「- #N」開頭的都不動');
 assert.ok(!sec.includes(S.NO_PR),'還有其他 PR 時不寫「目前沒有」');
 const a=r.archives['2026-12.md'];
 assert.ok(a&&a.includes('#142 已合併進 main')&&a.includes('- #142（`chore/a`）：做甲。等完整測試。\n  - 補充：第二行'),'原文一字不差封存');
 assert.ok(r.changes.some(x=>x.startsWith('已合併：#142')));
 // check 模式：列出來（CLI 會因此失敗），不封存以外的東西也一樣算
 assert.ok(S.sync({...c,check:true}).changes.some(x=>x.startsWith('已合併：#142')));
 // 再跑一次沒有變化
 assert.deepEqual(S.sync({...c,handoff:r.handoff,archives:r.archives}).changes,[]);
});
test('第 6 項反向：號碼要完全相同（#14 不是 #142、#1420 不是 #142），沒給合併紀錄就不判斷',()=>{
 for(const [line,merged] of [['- #142（x）：甲',[14]],['- #14（x）：甲',[142]],['- #1420（x）：甲',[142]],['- #142（x）：甲',[]]]){
  const r=S.sync(ctx({handoff:HOP([line]),merged}));
  assert.deepEqual(r.changes,[],line+' 對 '+JSON.stringify(merged)+' 不該有變化');
 }
 assert.deepEqual(S.sync(ctx({handoff:HOP(['- #142（x）：甲'])})).changes,[],'ctx 沒有 merged 不判斷');
});
test('第 6 項：拿掉最後一條時寫「目前沒有其他還開著的 PR」；之後有新的 PR 寫進來就拿掉這一句；本來就空的段落不動',()=>{
 const r=S.sync(ctx({handoff:HOP(['- #142（x）：甲']),merged:[142]}));
 const sec=r.handoff.split('## 2. 進行中的 PR\n')[1].split('## 3.')[0];
 assert.equal(sec,S.NO_PR+'\n\n','只剩那一句，後面的空行保留');
 const r2=S.sync(ctx({handoff:r.handoff.replace(S.NO_PR,S.NO_PR+'\n- #160（x）：新的'),merged:[142]}));
 assert.ok(!r2.handoff.includes(S.NO_PR)&&r2.handoff.includes('- #160'));
 assert.deepEqual(S.sync(ctx({merged:[142]})).changes,[],'本來就空的段落不動');
 assert.deepEqual(H.checkStructure(r.handoff,{v:'0.1.0',b:1},'a'.repeat(64)),[],'獨立檢查認可工具的輸出');
});
test('第 6 項（指令）：讀 origin/main 的「Merge pull request #N」，--check 失敗並列出、寫入後通過',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'handoff-merged-'));
 const g=(...a)=>cp.execFileSync('git',a,{cwd:dir,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 try{
  g('init','-q','-b','main');g('config','user.email','t@t');g('config','user.name','t');
  fs.mkdirSync(path.join(dir,'docs','archive','handoff'),{recursive:true});fs.mkdirSync(path.join(dir,'src'));
  fs.writeFileSync(path.join(dir,'index.html'),'測試');fs.writeFileSync(path.join(dir,'src','version.json'),JSON.stringify({v:'0.1.0',b:1}));
  const sha=crypto.createHash('sha256').update('測試').digest('hex');
  fs.writeFileSync(path.join(dir,'docs','HANDOFF.md'),HOP(['- #7（`chore/x`）：做完了，等合併。','- #8（`chore/y`）：還開著。']).replace('a'.repeat(64),sha));
  fs.writeFileSync(path.join(dir,'docs','VERSIONS.md'),VER());
  g('add','.');g('commit','-q','-m','開始');
  g('checkout','-q','-b','x');g('commit','-q','--allow-empty','-m','x');g('checkout','-q','main');
  g('merge','-q','--no-ff','x','-m','Merge pull request #7 from someone/chore/x');
  g('update-ref','refs/remotes/origin/main','HEAD');
  const main=g('rev-parse','--short=7','HEAD');
  fs.writeFileSync(path.join(dir,'docs','HANDOFF.md'),fs.readFileSync(path.join(dir,'docs','HANDOFF.md'),'utf8').replace('`1234567`（PR #1','`'+main+'`（PR #7'));
  const k=runSync(['--check','--root',dir,'--today',TODAY],dir);
  assert.equal(k.status,1,'#7 已合併還留著，--check 要失敗\n'+k.stdout+k.stderr);assert.match(k.stderr,/已合併：#7/);assert.doesNotMatch(k.stderr,/#8/);
  assert.equal(runSync(['--root',dir,'--today',TODAY],dir).status,0);
  const out=fs.readFileSync(path.join(dir,'docs','HANDOFF.md'),'utf8');
  assert.ok(!out.includes('- #7')&&out.includes('- #8'));
  assert.ok(fs.readFileSync(path.join(dir,'docs','archive','handoff','2026-12.md'),'utf8').includes('- #7（`chore/x`）：做完了，等合併。'));
  const k2=runSync(['--check','--root',dir,'--today',TODAY],dir);assert.equal(k2.status,0,k2.stdout+k2.stderr);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
