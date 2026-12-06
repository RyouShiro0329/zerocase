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
