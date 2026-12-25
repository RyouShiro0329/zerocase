#!/usr/bin/env node
// 證明「差異說明檔瘦身＋舊檔改指向 git」之後，證明鏈的檢查力和原本相同（主人 2026-12-07，HANDOFF T-013 第 3 項）
// 做法：同一組竄改案例，分別丟給
//   舊檢查：PR #142 合併時（3ff8fcd）tests/replay.test.cjs 的「重記過的重播基準接得上舊基準」原文，讀原本的完整差異檔與複製檔（都從 git 取出、先驗 SHA-256）
//   新檢查：tests/helpers/archive-chain.cjs（structure＋每一段 segment／fnSegment），讀瘦身檔與 git 紀錄
// 每一個案例兩邊都必須擋下；沒有竄改時兩邊都必須通過。結果印成表格（--md 檔名 另外寫成 Markdown）。
// 用法：node tools/archive-equivalence.cjs [--md docs/qa/archive-git/equivalence.md]
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),cp=require('node:child_process');
const ROOT=path.join(__dirname,'..');
const AG=require('../tests/helpers/archive-git.cjs'),C=require('../tests/helpers/archive-chain.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const git=a=>cp.execFileSync('git',a,{cwd:ROOT,maxBuffer:512*1024*1024});

// ---- 兩種格式的檔案庫 ----
const ch=AG.chain();
// 舊格式：3ff8fcd 的 chain.json＋完整差異檔＋複製檔（路徑相對 tests/baselines/replay/）
const OLD_REV='3ff8fcd25792362437c383bc2cb1e11547f4376c';
let oldChain;
function oldStore(){
 oldChain=JSON.parse(git(['show',OLD_REV+':tests/baselines/replay/archive/chain.json']).toString());
 const s={'archive/chain.json':oldChain};
 const idx=AG.index(ch);
 for(const [i,c] of oldChain.紀錄.entries())for(const k of ['舊基準','新基準','差異','舊成品','新成品','函式效果舊基準','函式效果新基準','函式效果差異']){
  const p=c[k];if(!p||s[p])continue;
  // 3ff8fcd 當時「現在用的」replay.json／fn-effects.json：之後重記過的話，現在的 chain.json 同一段同一欄改成了 git 紀錄（2026-12-07 v0.82.1 起），照紀錄取出
  if(p==='replay.json'||p==='fn-effects.json'){const now=ch.紀錄[i]&&ch.紀錄[i][k];s[p]=AG.isRef(now)?AG.json(now):JSON.parse(fs.readFileSync(path.join(AG.DIR,p),'utf8'));continue}
  const name=p.slice('archive/'.length);
  // 差異檔：完整版；其他：複製檔（git 紀錄，先驗 SHA-256）
  const ref=idx['完整版/'+name]||idx[name];if(!ref)throw new Error('找不到 '+p);
  const b=AG.buf(ref);s[p]=p.endsWith('.html')?b:JSON.parse(b.toString('utf8'));
 }
 return s;
}
// 新格式：鍵是 chain.json 的值（名稱或檔名）
function newStore(segs=ch.紀錄){
 const s={};const add=v=>{if(v===undefined)return;const k=AG.isRef(v)?v.名稱:v;if(s[k])return;
  s[k]=AG.isRef(v)?(v.路徑.endsWith('.html')?AG.buf(v):AG.json(v)):JSON.parse(fs.readFileSync(path.join(AG.DIR,v),'utf8'))};
 for(const c of segs)for(const k of ['舊基準','新基準','差異','舊成品','新成品','函式效果舊基準','函式效果新基準','函式效果差異'])add(c[k]);
 return s;
}

// ---- 舊檢查：照 3ff8fcd 的 tests/replay.test.cjs 原文執行那一段測試，fs 換成讀檔案庫 ----
function runOld(store){
 const oldSrc=git(['show',OLD_REV+':tests/replay.test.cjs']).toString();
 const tests={};
 const fakeFs={readFileSync:(p,enc)=>{const k=path.relative('/R',p).split(path.sep).join('/');if(!(k in store))throw new Error('舊檢查讀不到 '+k);const v=store[k];
  if(Buffer.isBuffer(v))return enc?v.toString(enc):v;const t=JSON.stringify(v);return enc?t:Buffer.from(t)}};
 const req=m=>({'node:test':(n,f)=>{tests[n]=f},'node:assert':require('node:assert'),'node:fs':fakeFs,'node:path':path,'node:crypto':crypto,'node:os':require('node:os'),
  '../tools/replay-compare.cjs':{BASELINE:'/R/replay.json',FE_BASELINE:'/R/fn-effects.json'},'./helpers/fn-equivalence.cjs':{}})[m]||(()=>{throw new Error('舊檢查不該 require '+m)})();
 vm.runInNewContext(oldSrc,{require:req,__dirname:'/tests',console,Buffer});
 const name=Object.keys(tests).find(n=>n.startsWith('重記過的重播基準接得上舊基準'));
 tests[name]();
}
// ---- 新檢查 ----
// segs：要逐段檢查的段（每個 PR 只檢查最新一段；結構永遠檢查整條鏈）
function runNew(store,chain,segs=chain){
 const key=v=>AG.isRef(v)?v.名稱:v;
 const J=v=>{const k=key(v);if(!(k in store))throw new Error('新檢查讀不到 '+k);return store[k]};
 const H=v=>sha(J(v));
 C.structure({...ch,紀錄:chain});
 for(const c of segs){C.segment(c,J,H);if(c.函式效果差異)C.fnSegment(c,J)}
}
// 對某一段套用竄改案例（只跑新檢查）；回傳 [{id, 說明, 訊息}]，訊息是 null 表示沒擋下
function mutateNew(seg,store){
 const out=[];
 for(const m of CASES){
  if(seg[m.role]===undefined)continue;
  const nk=AG.isRef(seg[m.role])?seg[m.role].名稱:seg[m.role];
  if(m.when&&!m.when(store[nk]))continue;
  const ns=Object.assign({},store);ns[nk]=m.buf?store[nk]:structuredClone(store[nk]);m.f(ns[nk],'new',ns,nk);
  out.push({id:m.id,說明:m.說明,訊息:caught(()=>runNew(ns,ch.紀錄,[seg]))});
 }
 return out;
}

// ---- 竄改案例：role（舊基準、新基準、差異…）＋怎麼改；fmt 是 'old' 或 'new'（只有格式不同的地方才分開寫） ----
const ff='f'.repeat(20);
const recalc=r=>{r.all=sha(r.steps.join(''))};
const stepLists=g=>g.差異步驟||g.負血量步驟||g.白名單步驟||g.逐步證明||null;
const hrS=o=>o.組.find(g=>g.id===21).差異步驟;/* hotel-risk：第 21 組的差異步驟 */
const h1g=o=>o.組.find(g=>g.第一步);/* hospital-1f：第一個有差異的組 */
const h2g=o=>o.組.find(g=>'第一個差異步驟' in g),h2u=o=>o.組.find(g=>g.往上的步驟);/* hospital-2f：第一個有差異的組、第一個往上走的組（hospital-3f 共用） */
const CASES=[
 {id:'M01',說明:'舊基準某一組改一步（總雜湊照著重算）',role:'舊基準',f:(o)=>{const r=o.紀錄[0];r.steps[0]=ff;recalc(r)}},
 {id:'M02',說明:'新基準某一組改一步（總雜湊照著重算）',role:'新基準',f:(o)=>{const r=o.紀錄[1];r.steps[r.steps.length-1]=ff;recalc(r)}},
 {id:'M03',說明:'舊基準某一組的總雜湊被改',role:'舊基準',f:(o)=>{o.紀錄[2].all='0'.repeat(64)}},
 {id:'M04',說明:'差異檔某一組「刪除前總雜湊」被改',role:'差異',f:(o)=>{o.組[0].刪除前總雜湊='0'.repeat(64)}},
 {id:'M05',說明:'差異檔某一組「刪除後總雜湊」被改',role:'差異',f:(o)=>{o.組[0].刪除後總雜湊='0'.repeat(64)}},
 {id:'M06',說明:'差異檔少列一筆不同的步驟',role:'差異',when:o=>o.組.some(g=>(stepLists(g)||[]).length),f:(o)=>{const g=o.組.find(g=>(stepLists(g)||[]).length);stepLists(g).splice(0,1)}},
 {id:'M07',說明:'差異檔某一步標成「不一致」',role:'差異',when:o=>o.組.some(g=>(g.差異步驟||g.負血量步驟||g.白名單步驟||[]).length),f:(o)=>{const g=o.組.find(g=>(g.差異步驟||g.負血量步驟||g.白名單步驟||[]).length);(g.差異步驟||g.負血量步驟||g.白名單步驟)[0].一致=false}},
 {id:'M08',說明:'差異檔「種類」被改',role:'差異',f:(o)=>{o.種類=(o.種類||'drop')==='drop'?'ev-id':'drop'}},
 {id:'M09',說明:'差異檔「沒有解釋的差異」多一筆',role:'差異',f:(o)=>{o.沒有解釋的差異=['x']}},
 {id:'M10',說明:'舊基準少一組',role:'舊基準',f:(o)=>{o.紀錄.pop()}},
 {id:'M11',說明:'差異檔多列一筆不存在的不同步驟',role:'差異',when:o=>o.組.some(g=>(g.差異步驟||[]).length),f:(o)=>{const g=o.組.find(g=>(g.差異步驟||[]).length);const s={...g.差異步驟[0],步:g.差異步驟[0].步+100000};g.差異步驟.push(s)}},
 {id:'M12',說明:'reading-pace：某一步的狀態雜湊兩邊不同',role:'差異',when:o=>o.種類==='reading-pace',f:(o,fmt)=>{const s=o.組[0].逐步證明[0];s.狀態雜湊=fmt==='old'?[s.狀態雜湊[0],'0'.repeat(64)]:[s.狀態雜湊,'0'.repeat(64)]}},
 {id:'M13',說明:'reading-pace：亂數狀態兩邊不同',role:'差異',when:o=>o.種類==='reading-pace',f:(o,fmt)=>{const s=o.組[0].逐步證明[5];s.亂數狀態=fmt==='old'?[s.亂數狀態[0],s.亂數狀態[0]+1]:[s.亂數狀態,s.亂數狀態+1]}},
 {id:'M14',說明:'reading-pace：把閱讀確認拿掉一筆',role:'差異',when:o=>o.種類==='reading-pace',f:(o)=>{const s=o.組[0].逐步證明.find(s=>s.閱讀確認);s.閱讀確認=false}},
 {id:'M21',說明:'rain-until：某一步的事件雨晚結束分鐘數被改',role:'差異',when:o=>o.種類==='rain-until',f:(o)=>{const g=o.組.find(g=>g.差異步驟.length);g.差異步驟[0].事件雨[0].新+=1}},
 {id:'M22',說明:'rain-until：差異檔「延長分鐘」被改',role:'差異',when:o=>o.種類==='rain-until',f:(o)=>{o.延長分鐘=o.延長分鐘+1}},
 {id:'M23',說明:'rain-until：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='rain-until',f:(o)=>{o.適用版本='v0.82.2'}},
 {id:'M24',說明:'rain-until：某一步的事件雨清單被清空',role:'差異',when:o=>o.種類==='rain-until',f:(o)=>{const g=o.組.find(g=>g.差異步驟.length);g.差異步驟[0].事件雨=[]}},
 {id:'M25',說明:'hotelcost：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='hotelcost',f:(o)=>{o.適用版本='v0.84.1'}},
 {id:'M26',說明:'hotelcost：允許的選項代號少一個',role:'差異',when:o=>o.種類==='hotelcost',f:(o)=>{o.允許的選項代號=o.允許的選項代號.slice(1)}},
 {id:'M27',說明:'hotelcost：分歧標成「解釋不了」',role:'差異',when:o=>o.種類==='hotelcost'&&o.組.some(g=>g.分歧),f:(o)=>{o.組.find(g=>g.分歧).分歧.解釋得了=false}},
 {id:'M28',說明:'hotelcost：分歧那一步選的換成白名單以外的選項',role:'差異',when:o=>o.種類==='hotelcost'&&o.組.some(g=>g.分歧),f:(o)=>{for(const g of o.組.filter(g=>g.分歧)){const q=g.分歧;q.新版選項='ZZ.0';q.舊版選項='ZZ.0';q.同一格不同選項=false;if(q.上一次的選擇)q.上一次的選擇.選項='ZZ.0'}}},
 {id:'M29',說明:'hotelcost：分歧的步驟往後挪一步',role:'差異',when:o=>o.種類==='hotelcost'&&o.組.some(g=>g.分歧),f:(o)=>{o.組.find(g=>g.分歧).分歧.步+=1}},
 {id:'M35',說明:'hotelchoice：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='hotelchoice',f:(o)=>{o.適用版本='v0.86.1'}},
 {id:'M36',說明:'hotelchoice：允許的選項代號少一個',role:'差異',when:o=>o.種類==='hotelchoice',f:(o)=>{o.允許的選項代號=o.允許的選項代號.slice(1)}},
 {id:'M37',說明:'hotelchoice：分歧標成「解釋不了」',role:'差異',when:o=>o.種類==='hotelchoice'&&o.組.some(g=>g.分歧),f:(o)=>{o.組.find(g=>g.分歧).分歧.解釋得了=false}},
 {id:'M38',說明:'hotelchoice：分歧那個畫面新增的選項換成白名單以外的',role:'差異',when:o=>o.種類==='hotelchoice'&&o.組.some(g=>g.分歧),f:(o)=>{const q=o.組.find(g=>g.分歧).分歧;q.新增的選項=['ZZ.0']}},
 {id:'M39',說明:'hotelchoice：分歧的步驟往後挪一步',role:'差異',when:o=>o.種類==='hotelchoice'&&o.組.some(g=>g.分歧),f:(o)=>{o.組.find(g=>g.分歧).分歧.步+=1}},
 {id:'M40',說明:'hotelchoice：分歧那一步兩邊其實選了同一個舊選項',role:'差異',when:o=>o.種類==='hotelchoice'&&o.組.some(g=>g.分歧),f:(o)=>{const q=o.組.find(g=>g.分歧).分歧;q.新版是白名單=false;q.新版選項=q.舊版選項}},
 {id:'M41',說明:'hotelchoice：白名單步驟套用了白名單以外的選項',role:'差異',when:o=>o.種類==='hotelchoice'&&o.組.some(g=>g.白名單步驟.length),f:(o)=>{o.組.find(g=>g.白名單步驟.length).白名單步驟[0].套用.選項=['ZZ.0']}},
 {id:'M30',說明:'hoteltext：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='hoteltext',f:(o)=>{o.適用版本='v0.85.9'}},
 {id:'M31',說明:'hoteltext：文字白名單少掉實際用到的一條',role:'差異',when:o=>o.種類==='hoteltext'&&o.組.some(g=>g.差異步驟.length),f:(o)=>{const u=o.組.find(g=>g.差異步驟.length).差異步驟[0].套用;const k=u.文字[0]||u.選項文字[0];o.文字白名單=o.文字白名單.filter(x=>x!==k)}},
 {id:'M32',說明:'hoteltext：某一步套用的文字換成白名單以外的路徑',role:'差異',when:o=>o.種類==='hoteltext'&&o.組.some(g=>g.差異步驟.length),f:(o)=>{const u=o.組.find(g=>g.差異步驟.length).差異步驟[0].套用;u.文字=['N.ZZ.t']}},
 {id:'M33',說明:'hoteltext：範圍被放寬',role:'差異',when:o=>o.種類==='hoteltext',f:(o)=>{o.範圍={...o.範圍,層:[...o.範圍.層,'B']}}},
 {id:'M34',說明:'hoteltext：文字白名單混進檢定能力欄位',role:'差異',when:o=>o.種類==='hoteltext',f:(o)=>{o.文字白名單=[...o.文字白名單,'N.A3.c[2].k']}},
 {id:'M42',說明:'hoteltext：動作欄白名單的舊字被改',role:'差異',when:o=>o.種類==='hoteltext'&&o.動作欄白名單,f:(o)=>{o.動作欄白名單={...o.動作欄白名單,舊:o.動作欄白名單.舊+'x'}}},
 {id:'M43',說明:'hoteltext：某一步的動作欄規則換成別條文字',role:'差異',when:o=>o.種類==='hoteltext'&&o.組.some(g=>g.差異步驟.some(s=>s.套用.動作欄與選擇紀錄)),f:(o)=>{o.組.find(g=>g.差異步驟.some(s=>s.套用.動作欄與選擇紀錄)).差異步驟.find(s=>s.套用.動作欄與選擇紀錄).套用.動作欄與選擇紀錄=[o.文字白名單.find(x=>x!==o.動作欄白名單.路徑)||'N.ZZ.c[0].l']}},
 {id:'M44',說明:'hoteltext：沒有動作欄規則的版本，某一步卻套用了動作欄規則',role:'差異',when:o=>o.種類==='hoteltext'&&!o.動作欄白名單&&o.組.some(g=>g.差異步驟.length),f:(o)=>{o.組.find(g=>g.差異步驟.length).差異步驟[0].套用.動作欄與選擇紀錄=[o.文字白名單[0]]}},
 {id:'M45',說明:'hoteltext：動作欄白名單整個被拿掉',role:'差異',when:o=>o.種類==='hoteltext'&&o.動作欄白名單,f:(o)=>{delete o.動作欄白名單}},
 {id:'M46',說明:'codex-ch：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='codex-ch',f:(o)=>{o.適用版本='v0.87.3'}},
 {id:'M47',說明:'codex-ch：某一步多了別的欄位（想塞放行）',role:'差異',when:o=>o.種類==='codex-ch',f:(o)=>{o.組.find(g=>g.差異步驟.length).差異步驟[0].放行=['G.flags']}},
 {id:'M48',說明:'codex-ch：某一步的「換成代號」不是條數',role:'差異',when:o=>o.種類==='codex-ch',f:(o)=>{o.組.find(g=>g.差異步驟.length).差異步驟[0].換成代號=-1}},
 {id:'M49',說明:'codex-ch：圖鑑版本被改',role:'差異',when:o=>o.種類==='codex-ch',f:(o)=>{o.圖鑑版本=[3,5]}},
 {id:'M50',說明:'codex-ch：換過的路線被清空',role:'差異',when:o=>o.種類==='codex-ch',f:(o)=>{o.組.find(g=>g.換過的路線.length).換過的路線=[]}},
 {id:'M51',說明:'fight-reading：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='fight-reading',f:(o)=>{o.適用版本='v0.87.6'}},
 {id:'M52',說明:'fight-reading：某一步多了別的欄位（想塞放行）',role:'差異',when:o=>o.種類==='fight-reading',f:(o)=>{o.組[0].逐步證明[3].閱讀提示數=1}},
 {id:'M53',說明:'fight-reading：把開戰確認拿掉一筆',role:'差異',when:o=>o.種類==='fight-reading',f:(o)=>{o.組[0].逐步證明.find(s=>s.開戰確認).開戰確認=false}},
 {id:'M54',說明:'fight-reading：某一步的狀態雜湊兩邊不同',role:'差異',when:o=>o.種類==='fight-reading',f:(o)=>{const s=o.組[0].逐步證明[0];s.狀態雜湊=[s.狀態雜湊,'0'.repeat(64)]}},
 {id:'M55',說明:'fight-reading：亂數狀態兩邊不同',role:'差異',when:o=>o.種類==='fight-reading',f:(o)=>{const s=o.組[0].逐步證明[5];s.亂數狀態=[s.亂數狀態,s.亂數狀態+1]}},
 {id:'M56',說明:'fight-reading：沒多一步的地方硬標成開戰確認',role:'差異',when:o=>o.種類==='fight-reading',f:(o)=>{const g=o.組[0];const s=g.逐步證明.find(s=>!s.開戰確認);s.開戰確認=true;g.開戰確認數++}},
 {id:'M57',說明:'fight-reading：舊成品 SHA-256 被換成別份',role:'差異',when:o=>o.種類==='fight-reading',f:(o)=>{o.舊成品SHA256='0'.repeat(64)}},
 {id:'M58',說明:'hotel-risk：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{o.適用版本='v0.87.10'}},
 {id:'M59',說明:'hotel-risk：某一步多了別的欄位（想塞放行）',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{hrS(o)[3].放行=['G.flags']}},
 {id:'M60',說明:'hotel-risk：alarm 多加 2',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{const s=hrS(o)[0];s.alarm=[s.alarm[0],s.alarm[0]+2]}},
 {id:'M61',說明:'hotel-risk：zal 多一個別的鍵不同（qh）',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{const s=hrS(o).find(s=>Object.keys(s.zal).length);Object.values(s.zal)[0].qh=[0,1]}},
 {id:'M62',說明:'hotel-risk：zal 的 v 差 2',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{const z=Object.values(hrS(o).find(s=>Object.values(s.zal).some(z=>z.v)).zal).find(z=>z.v);z.v=[z.v[0],z.v[0]+2]}},
 {id:'M63',說明:'hotel-risk：警戒行差 2',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{const s=hrS(o).find(s=>s.警戒行.length);s.警戒行[0]=[s.警戒行[0][0],s.警戒行[0][0]+2]}},
 {id:'M64',說明:'hotel-risk：新版多出來的行放了別的句子',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{hrS(o)[0].新增行.push('警戒 5／10　有動靜')}},
 {id:'M65',說明:'hotel-risk：舊版多一句不是預告的行',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{const s=hrS(o).find(s=>s.舊版後來的預告.length);s.舊版後來的預告[0]='你聽見樓上有人在走動。'}},
 {id:'M66',說明:'hotel-risk：沒有提早卻少一句預告',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{for(const s of hrS(o))s.預告提早=[]}},
 {id:'M67',說明:'hotel-risk：亂數差兩次抽取',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{const s=hrS(o).find(s=>Array.isArray(s.亂數狀態));s.亂數狀態=[s.亂數狀態[0],(s.亂數狀態[0]+2*o.一次抽取)>>>0]}},
 {id:'M68',說明:'hotel-risk：亂數差一次但方向相反',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{const s=hrS(o).find(s=>Array.isArray(s.亂數狀態));s.亂數狀態=[s.亂數狀態[1],s.亂數狀態[0]]}},
 {id:'M69',說明:'hotel-risk：沒有預告的步驟亂數不同',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{const s=hrS(o)[1];s.亂數狀態=[s.亂數狀態,(s.亂數狀態+o.一次抽取)>>>0]}},
 {id:'M70',說明:'hotel-risk：w3 在區間外不同',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{const s=hrS(o).at(-1);const z=Object.keys(s.zal)[0];s.zal[z].w3=[0,1]}},
 {id:'M71',說明:'hotel-risk：舊成品 SHA-256 被換成別份',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{o.舊成品SHA256='0'.repeat(64)}},
 {id:'M72',說明:'hotel-risk：別的組塞一個差異步驟',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{o.組.find(g=>g.id!==21).差異步驟.push(structuredClone(hrS(o)[0]))}},
 {id:'M73',說明:'hotel-risk：規則參數（新字）被改',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{o.新字=o.新字+'你順手拿了外套。'}},
 {id:'M74',說明:'hotel-risk：第一個差異步驟被改',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{o.組.find(g=>g.id===21).第一個差異步驟++}},
 {id:'M75',說明:'hotel-risk：預告期間 w3 被拿掉',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{const s=hrS(o).find(s=>Object.values(s.zal).some(z=>z.w3));for(const z of Object.values(s.zal))delete z.w3}},
 {id:'M76',說明:'hotel-risk：允許不同的組多列一組',role:'差異',when:o=>o.種類==='hotel-risk',f:(o)=>{o.不同的組.push(1)}},
 /* v0.88.0 hospital-1f（醫院 PR 1，主人 2026-12-15 核准）：第一個不同的步驟只准停在急診入口、只差 G.xp */
 {id:'M77',說明:'hospital-1f：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='hospital-1f',f:(o)=>{o.適用版本='v0.88.1'}},
 {id:'M78',說明:'hospital-1f：第一步多了別的欄位（想塞放行）',role:'差異',when:o=>o.種類==='hospital-1f',f:(o)=>{h1g(o).第一步.放行=['G.flags']}},
 {id:'M79',說明:'hospital-1f：第一步的節點不是急診入口',role:'差異',when:o=>o.種類==='hospital-1f',f:(o)=>{h1g(o).第一步.節點='O1'}},
 {id:'M80',說明:'hospital-1f：第一步拿掉 xp 後狀態雜湊兩邊不同',role:'差異',when:o=>o.種類==='hospital-1f',f:(o)=>{const f=h1g(o).第一步;f.拿掉xp後狀態雜湊=[f.拿掉xp後狀態雜湊,'0'.repeat(64)]}},
 {id:'M81',說明:'hospital-1f：第一步亂數狀態兩邊不同',role:'差異',when:o=>o.種類==='hospital-1f',f:(o)=>{const f=h1g(o).第一步;f.亂數狀態=[f.亂數狀態,f.亂數狀態+1]}},
 {id:'M82',說明:'hospital-1f：新版 xp 多走過一張卡',role:'差異',when:o=>o.種類==='hospital-1f',f:(o)=>{h1g(o).第一步.新版xp.seen.push('O1')}},
 {id:'M83',說明:'hospital-1f：第一個差異步驟往後挪一步',role:'差異',when:o=>o.種類==='hospital-1f',f:(o)=>{h1g(o).第一個差異步驟++}},
 {id:'M84',說明:'hospital-1f：相同的組硬塞第一個差異步驟',role:'差異',when:o=>o.種類==='hospital-1f',f:(o)=>{const g=o.組.find(g=>!g.第一步);g.第一個差異步驟=0;g.第一步=structuredClone(h1g(o).第一步)}},
 {id:'M85',說明:'hospital-1f：舊成品 SHA-256 被換成別份',role:'差異',when:o=>o.種類==='hospital-1f',f:(o)=>{o.舊成品SHA256='0'.repeat(64)}},
 {id:'M86',說明:'hospital-1f：規則參數（欄位）被改成 flags',role:'差異',when:o=>o.種類==='hospital-1f',f:(o)=>{o.欄位='flags'}},
 {id:'M87',說明:'hospital-1f：不同的組少列一組',role:'差異',when:o=>o.種類==='hospital-1f',f:(o)=>{o.不同的組=o.不同的組.slice(1)}},
 {id:'M88',說明:'hospital-1f：函式效果允許不同的函式多列一個',role:'函式效果差異',when:o=>o.種類==='hospital-1f',f:(o)=>{o.允許不同的函式=[...o.允許不同的函式,'O0.tx']}},
 {id:'M89',說明:'hospital-1f：函式效果多一個新增函式',role:'函式效果差異',when:o=>o.種類==='hospital-1f',f:(o)=>{o.函式['ZZ.tx']=structuredClone(o.函式['OD4.tx'])}},
 {id:'M90',說明:'hospital-1f：函式效果某個不准不同的函式多列一筆允許',role:'函式效果差異',when:o=>o.種類==='hospital-1f',f:(o)=>{const k=Object.keys(o.函式).find(k=>!o.允許不同的函式.includes(k)&&!o.函式[k].新增);o.函式[k].差異.push({組:1,允許不同:true})}},
 /* v0.89.0 hospital-2f（醫院 PR 2，主人 2026-12-15 核准）：換字範圍、往上的步驟、換字步數都要從兩份基準核得上 */
 {id:'M91',說明:'hospital-2f：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='hospital-2f',f:(o)=>{o.適用版本='v0.89.1'}},
 {id:'M92',說明:'hospital-2f：換字白名單多一句（想塞放行）',role:'差異',when:o=>o.種類==='hospital-2f',f:(o)=>{o.換字.本文=[...o.換字.本文,'別的句子']}},
 {id:'M93',說明:'hospital-2f：某一組多一個放行欄位',role:'差異',when:o=>o.種類==='hospital-2f',f:(o)=>{h2g(o).放行=['G.flags']}},
 {id:'M94',說明:'hospital-2f：第一個差異步驟往後挪一步',role:'差異',when:o=>o.種類==='hospital-2f',f:(o)=>{h2g(o).第一個差異步驟++}},
 {id:'M95',說明:'hospital-2f：沒往上的組換字步數少一',role:'差異',when:o=>o.種類==='hospital-2f',f:(o)=>{o.組.find(g=>g.往上的步驟===null).換字步數--}},
 {id:'M96',說明:'hospital-2f：往上的步驟提早一步（想多放行一步）',role:'差異',when:o=>o.種類==='hospital-2f',f:(o)=>{h2u(o).往上的步驟.步--}},
 {id:'M97',說明:'hospital-2f：往上的步驟地點不是一樓樓梯間或逃生梯',role:'差異',when:o=>o.種類==='hospital-2f',f:(o)=>{h2u(o).往上的步驟.地點='OE12'}},
 {id:'M98',說明:'hospital-2f：往上的組改成沒往上（想放行到最後）',role:'差異',when:o=>o.種類==='hospital-2f',f:(o)=>{h2u(o).往上的步驟=null}},
 {id:'M99',說明:'hospital-2f：沒用到樓梯間本文的換字',role:'差異',when:o=>o.種類==='hospital-2f',f:(o)=>{h2g(o).用到的換字.本文=0}},
 {id:'M100',說明:'hospital-2f：相同的組硬塞第一個差異步驟',role:'差異',when:o=>o.種類==='hospital-2f',f:(o)=>{const g=o.組.find(g=>!('第一個差異步驟' in g));g.第一個差異步驟=0}},
 {id:'M101',說明:'hospital-2f：舊成品 SHA-256 被換成別份',role:'差異',when:o=>o.種類==='hospital-2f',f:(o)=>{o.舊成品SHA256='0'.repeat(64)}},
 {id:'M102',說明:'hospital-2f：往上的組少列一組',role:'差異',when:o=>o.種類==='hospital-2f',f:(o)=>{o.往上的組=o.往上的組.slice(1)}},
 {id:'M103',說明:'hospital-2f：函式效果允許不同的函式多列一個',role:'函式效果差異',when:o=>o.種類==='hospital-2f',f:(o)=>{o.允許不同的函式=[...o.允許不同的函式,'OE13.tx']}},
 {id:'M104',說明:'hospital-2f：函式效果多一個新增函式',role:'函式效果差異',when:o=>o.種類==='hospital-2f',f:(o)=>{o.函式['ZZ.tx']=structuredClone(o.函式['OS0.tx'])}},
 {id:'M105',說明:'hospital-2f：函式效果某個舊函式多列一筆允許',role:'函式效果差異',when:o=>o.種類==='hospital-2f',f:(o)=>{const k=Object.keys(o.函式).find(k=>!o.函式[k].新增);o.函式[k].差異.push({組:1,允許不同:true})}},
 /* v0.90.0 hospital-3f（醫院 PR 3，主人 2026-12-17 核准）：換字範圍、往上的步驟、換字步數都要從兩份基準核得上 */
 {id:'M106',說明:'hospital-3f：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='hospital-3f',f:(o)=>{o.適用版本='v0.90.1'}},
 {id:'M107',說明:'hospital-3f：換字白名單多一個選項代號（想塞放行）',role:'差異',when:o=>o.種類==='hospital-3f',f:(o)=>{o.換字.選項={...o.換字.選項,'OSS.3':['撤出醫院','別的']}}},
 {id:'M108',說明:'hospital-3f：換字的地點多一個',role:'差異',when:o=>o.種類==='hospital-3f',f:(o)=>{o.換字的地點=[...o.換字的地點,'OS7']}},
 {id:'M109',說明:'hospital-3f：某一組多一個放行欄位',role:'差異',when:o=>o.種類==='hospital-3f',f:(o)=>{h2g(o).放行=['G.flags']}},
 {id:'M110',說明:'hospital-3f：第一個差異步驟往後挪一步',role:'差異',when:o=>o.種類==='hospital-3f',f:(o)=>{h2g(o).第一個差異步驟++}},
 {id:'M111',說明:'hospital-3f：沒往上的組換字步數少一',role:'差異',when:o=>o.種類==='hospital-3f',f:(o)=>{o.組.find(g=>g.往上的步驟===null).換字步數--}},
 {id:'M112',說明:'hospital-3f：往上的步驟提早一步（想多放行一步）',role:'差異',when:o=>o.種類==='hospital-3f',f:(o)=>{h2u(o).往上的步驟.步--}},
 {id:'M113',說明:'hospital-3f：往上的步驟地點不是二樓的主樓梯間或 C 梯',role:'差異',when:o=>o.種類==='hospital-3f',f:(o)=>{h2u(o).往上的步驟.地點='OS7'}},
 {id:'M114',說明:'hospital-3f：往上的組改成沒往上（想放行到最後）',role:'差異',when:o=>o.種類==='hospital-3f',f:(o)=>{h2u(o).往上的步驟=null}},
 {id:'M115',說明:'hospital-3f：某一組換字步數改成 0',role:'差異',when:o=>o.種類==='hospital-3f',f:(o)=>{h2g(o).換字步數=0}},
 {id:'M116',說明:'hospital-3f：相同的組硬塞第一個差異步驟',role:'差異',when:o=>o.種類==='hospital-3f',f:(o)=>{const g=o.組.find(g=>!('第一個差異步驟' in g));g.第一個差異步驟=0}},
 {id:'M117',說明:'hospital-3f：舊成品 SHA-256 被換成別份',role:'差異',when:o=>o.種類==='hospital-3f',f:(o)=>{o.舊成品SHA256='0'.repeat(64)}},
 {id:'M118',說明:'hospital-3f：往上的組少列一組',role:'差異',when:o=>o.種類==='hospital-3f',f:(o)=>{o.往上的組=o.往上的組.slice(1)}},
 {id:'M119',說明:'hospital-3f：函式效果允許不同的函式多列一個',role:'函式效果差異',when:o=>o.種類==='hospital-3f',f:(o)=>{o.允許不同的函式=[...o.允許不同的函式,'OSS.tx']}},
 {id:'M120',說明:'hospital-3f：函式效果多一個新增函式',role:'函式效果差異',when:o=>o.種類==='hospital-3f',f:(o)=>{o.函式['ZZ.tx']=structuredClone(o.函式['OT0.tx'])}},
 {id:'M121',說明:'hospital-3f：函式效果某個舊函式多列一筆允許',role:'函式效果差異',when:o=>o.種類==='hospital-3f',f:(o)=>{const k=Object.keys(o.函式).find(k=>!o.函式[k].新增);o.函式[k].差異.push({組:1,允許不同:true})}},
 /* v0.91.0 hospital-4f（醫院 PR 4，主人 2026-12-25 核准）：一步都不准不同、不准帶放行欄位；函式效果只准換兩句的函式、拿掉 OF4.tx、新增 3 個 */
 {id:'M122',說明:'hospital-4f：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='hospital-4f',f:(o)=>{o.適用版本='v0.91.1'}},
 {id:'M123',說明:'hospital-4f：偷列一組不同的組',role:'差異',when:o=>o.種類==='hospital-4f',f:(o)=>{o.不同的組=[22]}},
 {id:'M124',說明:'hospital-4f：偷列一組走進四樓的組',role:'差異',when:o=>o.種類==='hospital-4f',f:(o)=>{o.走進四樓的組=[22]}},
 {id:'M125',說明:'hospital-4f：相同的組少列一組',role:'差異',when:o=>o.種類==='hospital-4f',f:(o)=>{o.相同的組=o.相同的組.slice(1)}},
 {id:'M126',說明:'hospital-4f：某一組多一個放行欄位',role:'差異',when:o=>o.種類==='hospital-4f',f:(o)=>{o.組[0].第一個差異步驟=0}},
 {id:'M127',說明:'hospital-4f：頂層多一個換字白名單',role:'差異',when:o=>o.種類==='hospital-4f',f:(o)=>{o.換字={選項:{'O2.0':['a','b']}}}},
 {id:'M128',說明:'hospital-4f：舊成品 SHA-256 被換成別份',role:'差異',when:o=>o.種類==='hospital-4f',f:(o)=>{o.舊成品SHA256='0'.repeat(64)}},
 {id:'M129',說明:'hospital-4f：函式效果允許不同的函式多列一個',role:'函式效果差異',when:o=>o.種類==='hospital-4f',f:(o)=>{o.允許不同的函式=[...o.允許不同的函式,'OTS.tx']}},
 {id:'M130',說明:'hospital-4f：函式效果允許換的句子多一句',role:'函式效果差異',when:o=>o.種類==='hospital-4f',f:(o)=>{o.允許換的句子['O2.tx'].push(['a','b'])}},
 {id:'M131',說明:'hospital-4f：函式效果多拿掉一個函式',role:'函式效果差異',when:o=>o.種類==='hospital-4f',f:(o)=>{o.允許拿掉的函式=[...o.允許拿掉的函式,'OTS.tx']}},
 {id:'M132',說明:'hospital-4f：拿掉的 OF4.tx 改標成還在',role:'函式效果差異',when:o=>o.種類==='hospital-4f',f:(o)=>{delete o.函式['OF4.tx'].刪除}},
 {id:'M133',說明:'hospital-4f：函式效果多一個新增函式',role:'函式效果差異',when:o=>o.種類==='hospital-4f',f:(o)=>{o.函式['ZZ.tx']=structuredClone(o.函式['OFx.tx'])}},
 {id:'M134',說明:'hospital-4f：換句的函式少列一組狀態',role:'函式效果差異',when:o=>o.種類==='hospital-4f',f:(o)=>{o.函式['OF9.tx'].差異.pop()}},
 /* v0.92.0 hospital-b1（醫院 PR 5，主人 2026-12-25 核准）：走進地下室之前只准換地圖那一格；函式效果只准 4 個 tx 差在回傳文字、拿掉 OB7.tx、新增 7 個 */
 {id:'M135',說明:'hospital-b1：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.適用版本='v0.92.1'}},
 {id:'M136',說明:'hospital-b1：舊成品 SHA-256 被換成別份',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.舊成品SHA256='0'.repeat(64)}},
 {id:'M137',說明:'hospital-b1：地圖換字白名單多一對',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.換字.看到的地點=[...o.換字.看到的地點,'OSS']}},
 {id:'M138',說明:'hospital-b1：結果文字換字被改',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.換字.結果文字[1]='別的文字'}},
 {id:'M139',說明:'hospital-b1：新旗標多列一個',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.新旗標=[...o.新旗標,'hgen']}},
 {id:'M140',說明:'hospital-b1：頂層多一個放行欄位',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.允許='全部'}},
 {id:'M141',說明:'hospital-b1：某一組多一個放行欄位',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.組[0].用到的換字={地圖:1}}},
 {id:'M142',說明:'hospital-b1：第一個差異步驟往後挪',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{const g=o.組.find(g=>g.走進去的步驟);g.第一個差異步驟+=1}},
 {id:'M143',說明:'hospital-b1：走進去的步驟往後挪',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{const g=o.組.find(g=>g.走進去的步驟);g.走進去的步驟.步+=1}},
 {id:'M144',說明:'hospital-b1：換字步數被改',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{const g=o.組.find(g=>g.走進去的步驟);g.換字步數+=1}},
 {id:'M145',說明:'hospital-b1：沒走進地下室的組偷標走進去',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{const g=o.組.find(g=>g.走進去的步驟===null);g.走進去的步驟=structuredClone(o.組.find(g=>g.走進去的步驟).走進去的步驟);o.走進去的組=[...o.走進去的組,g.id]}},
 {id:'M146',說明:'hospital-b1：走進去的走法改成別的',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.組.find(g=>g.走進去的步驟).走進去的步驟.走法='電梯'}},
 {id:'M147',說明:'hospital-b1：從後門走進去的去處被改',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='救護車後門').走進去的步驟.新去處='OB7'}},
 {id:'M148',說明:'hospital-b1：不同的組少列一組',role:'差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.不同的組=o.不同的組.slice(1)}},
 {id:'M149',說明:'hospital-b1：函式效果允許不同的函式多列一個',role:'函式效果差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.允許不同的函式=[...o.允許不同的函式,'OB3.onEnter']}},
 {id:'M150',說明:'hospital-b1：函式效果拿掉「只准差回傳文字」',role:'函式效果差異',when:o=>o.種類==='hospital-b1',f:(o)=>{delete o.只准差回傳文字}},
 {id:'M151',說明:'hospital-b1：函式效果多拿掉一個函式',role:'函式效果差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.允許拿掉的函式=[...o.允許拿掉的函式,'OFx.tx']}},
 {id:'M152',說明:'hospital-b1：函式效果多一個新增函式',role:'函式效果差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.函式['ZZ.tx']=structuredClone(o.函式['OBy.tx'])}},
 {id:'M153',說明:'hospital-b1：只差文字的函式少列一組狀態',role:'函式效果差異',when:o=>o.種類==='hospital-b1',f:(o)=>{o.函式['OBa.tx'].差異.pop()}},
 /* v0.93.0 street-jv（街區 PR 1，主人 2026-12-25 核准）：走進前街、十字路口之前逐步相同，沒有換字；函式效果舊的都相同、只新增 V3.tx */
 {id:'M154',說明:'street-jv：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='street-jv',f:(o)=>{o.適用版本='v0.93.1'}},
 {id:'M155',說明:'street-jv：舊成品 SHA-256 被換成別份',role:'差異',when:o=>o.種類==='street-jv',f:(o)=>{o.舊成品SHA256='0'.repeat(64)}},
 {id:'M156',說明:'street-jv：頂層多一個放行欄位',role:'差異',when:o=>o.種類==='street-jv',f:(o)=>{o.允許='全部'}},
 {id:'M157',說明:'street-jv：某一組多一個放行欄位',role:'差異',when:o=>o.種類==='street-jv',f:(o)=>{o.組[0].換字步數=1}},
 {id:'M158',說明:'street-jv：第一個差異步驟往後挪',role:'差異',when:o=>o.種類==='street-jv',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='走進去').第一個差異步驟+=1}},
 {id:'M159',說明:'street-jv：走進去的步驟往後挪',role:'差異',when:o=>o.種類==='street-jv',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='走進去').走進去的步驟.步+=1}},
 {id:'M160',說明:'street-jv：走進去的去處改成別的卡',role:'差異',when:o=>o.種類==='street-jv',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='走進去').走進去的步驟.去處='K1'}},
 {id:'M161',說明:'street-jv：沒走進去的組偷標走進去',role:'差異',when:o=>o.種類==='street-jv',f:(o)=>{o.組.find(g=>g.走進去的步驟===null).走進去的步驟=structuredClone(o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='走進去').走進去的步驟)}},
 {id:'M162',說明:'street-jv：起點就在裡面的組多列一組',role:'差異',when:o=>o.種類==='street-jv',f:(o)=>{o.起點就在裡面的組=[...o.起點就在裡面的組,1]}},
 {id:'M163',說明:'street-jv：不同的組少列一組',role:'差異',when:o=>o.種類==='street-jv',f:(o)=>{o.不同的組=o.不同的組.slice(1)}},
 {id:'M164',說明:'street-jv：函式效果允許不同的函式多列一個',role:'函式效果差異',when:o=>o.種類==='street-jv',f:(o)=>{o.允許不同的函式=['O3.tx']}},
 {id:'M165',說明:'street-jv：函式效果多一個新增函式',role:'函式效果差異',when:o=>o.種類==='street-jv',f:(o)=>{o.函式['ZZ.tx']=structuredClone(o.函式['V3.tx'])}},
 {id:'M166',說明:'street-jv：函式效果偷放「只准差回傳文字」',role:'函式效果差異',when:o=>o.種類==='street-jv',f:(o)=>{o.只准差回傳文字=true}},
 /* v0.94.0 street-km（街區 PR 2，主人 2026-12-25 核准）：走進後巷、便利商店之前只差列出來的句子、岔路線索、地圖三個方向；函式效果只有 V3.tx 差一句，新增 3 個 */
 {id:'M167',說明:'street-km：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.適用版本='v0.94.1'}},
 {id:'M168',說明:'street-km：舊成品 SHA-256 被換成別份',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.舊成品SHA256='0'.repeat(64)}},
 {id:'M169',說明:'street-km：頂層多一個放行欄位',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.允許='全部'}},
 {id:'M170',說明:'street-km：某一組多一個放行欄位',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.組[0].換字步數=1}},
 {id:'M171',說明:'street-km：第一個差異步驟往後挪',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='走進去').第一個差異步驟+=1}},
 {id:'M172',說明:'street-km：走進去的去處改成別的卡',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='走進去').走進去的步驟.去處='Q1'}},
 {id:'M173',說明:'street-km：走進去的組拿掉放行',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='走進去').放行=[]}},
 {id:'M174',說明:'street-km：只換字的組拿掉放行',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.組.find(g=>g.走進去的步驟===null&&g.放行.length).放行=[]}},
 {id:'M175',說明:'street-km：只換字的組列不准的放行',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.組.find(g=>g.走進去的步驟===null&&g.放行.length).放行.push('全部')}},
 {id:'M176',說明:'street-km：只換字的組偷標走進去',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.組.find(g=>g.走進去的步驟===null&&g.放行.length).走進去的步驟={步:0,走法:'起點',做之前:'K1',動作:'x'}}},
 {id:'M177',說明:'street-km：沒有差異的組偷列放行',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.組.find(g=>g.走進去的步驟===null&&!g.放行.length).放行=['J5.tx']}},
 {id:'M178',說明:'street-km：換掉的句子多列一句',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.換掉的句子=[...o.換掉的句子,['甲','乙']]}},
 {id:'M179',說明:'street-km：地圖多的方向多列一個',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.地圖多的方向={...o.地圖多的方向,X0:'V3.9'}}},
 {id:'M180',說明:'street-km：起點就在裡面的組多列一組',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.起點就在裡面的組=[...o.起點就在裡面的組,1]}},
 {id:'M181',說明:'street-km：不同的組少列一組',role:'差異',when:o=>o.種類==='street-km',f:(o)=>{o.不同的組=o.不同的組.slice(1)}},
 {id:'M182',說明:'street-km：函式效果允許不同的函式多列一個',role:'函式效果差異',when:o=>o.種類==='street-km',f:(o)=>{o.允許不同的函式=['V3.tx','O3.tx']}},
 {id:'M183',說明:'street-km：函式效果多一個新增函式',role:'函式效果差異',when:o=>o.種類==='street-km',f:(o)=>{o.函式['ZZ.tx']=structuredClone(o.函式['K1.tx'])}},
 {id:'M184',說明:'street-km：函式效果換的句子被改',role:'函式效果差異',when:o=>o.種類==='street-km',f:(o)=>{o.允許換的句子={'V3.tx':[['甲','乙']]}}},
 {id:'M185',說明:'street-km：函式效果偷放「只准差回傳文字」',role:'函式效果差異',when:o=>o.種類==='street-km',f:(o)=>{o.只准差回傳文字=true}},
 {id:'M186',說明:'street-km：函式效果少列一組狀態',role:'函式效果差異',when:o=>o.種類==='street-km',f:(o)=>{o.函式['V3.tx'].差異.pop()}},
 /* v0.95.0 street-qu（街區 PR 3，主人 2026-12-25 核准）：走進封鎖線、地鐵站之前只差列出來的句子與出口線索；函式效果只有 3 個舊函式差在回傳的文字，新增 6 個 */
 {id:'M187',說明:'street-qu：差異檔「適用版本」被改',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.適用版本='v0.95.1'}},
 {id:'M188',說明:'street-qu：舊成品 SHA-256 被換成別份',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.舊成品SHA256='0'.repeat(64)}},
 {id:'M189',說明:'street-qu：頂層多一個放行欄位',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.允許='全部'}},
 {id:'M190',說明:'street-qu：某一組多一個放行欄位',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.組[0].換字步數=1}},
 {id:'M191',說明:'street-qu：第一個差異步驟往後挪',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='走進去').第一個差異步驟+=1}},
 {id:'M192',說明:'street-qu：走進去的去處改成別的卡',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='走進去').走進去的步驟.去處='K1'}},
 {id:'M193',說明:'street-qu：走進去的組不是從出口來的',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='走進去').走進去的步驟.做之前='V3'}},
 {id:'M194',說明:'street-qu：走進去的組拿掉放行',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='走進去').放行=[]}},
 {id:'M195',說明:'street-qu：走進去的組列不准的放行',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='走進去').放行.push('全部')}},
 {id:'M196',說明:'street-qu：地鐵站那一組拿掉站務亭的標記',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{delete o.組.find(g=>g.站務亭).站務亭}},
 {id:'M197',說明:'street-qu：封鎖線那一組偷標站務亭',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.去處==='Q1').站務亭=1}},
 {id:'M198',說明:'street-qu：起點就在裡面的組偷列放行',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.組.find(g=>g.走進去的步驟&&g.走進去的步驟.走法==='起點').放行=['K5、M5.tx']}},
 {id:'M199',說明:'street-qu：沒有差異的組偷列放行',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.組.find(g=>g.走進去的步驟===null&&!g.放行.length).放行=['K5、M5.tx']}},
 {id:'M200',說明:'street-qu：換掉的句子多列一句',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.換掉的句子=[...o.換掉的句子,['甲','乙']]}},
 {id:'M201',說明:'street-qu：出口多的線索多列一段',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.出口多的線索=[...o.出口多的線索,'甲']}},
 {id:'M202',說明:'street-qu：門口多的線索被改',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.門口多的線索={...o.門口多的線索,Q1:'甲'}}},
 {id:'M203',說明:'street-qu：起點就在裡面的組多列一組',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.起點就在裡面的組=[...o.起點就在裡面的組,1]}},
 {id:'M204',說明:'street-qu：不同的組少列一組',role:'差異',when:o=>o.種類==='street-qu',f:(o)=>{o.不同的組=o.不同的組.slice(1)}},
 {id:'M205',說明:'street-qu：函式效果允許不同的函式多列一個',role:'函式效果差異',when:o=>o.種類==='street-qu',f:(o)=>{o.允許不同的函式=[...o.允許不同的函式,'O3.tx']}},
 {id:'M206',說明:'street-qu：函式效果多一個新增函式',role:'函式效果差異',when:o=>o.種類==='street-qu',f:(o)=>{o.函式['ZZ.tx']=structuredClone(o.函式['U1.tx'])}},
 {id:'M207',說明:'street-qu：函式效果拿掉「只准差回傳文字」',role:'函式效果差異',when:o=>o.種類==='street-qu',f:(o)=>{delete o.只准差回傳文字}},
 {id:'M208',說明:'street-qu：函式效果偷放換句',role:'函式效果差異',when:o=>o.種類==='street-qu',f:(o)=>{o.允許換的句子={'Q1.tx':[['甲','乙']]}}},
 {id:'M209',說明:'street-qu：函式效果少列一組狀態',role:'函式效果差異',when:o=>o.種類==='street-qu',f:(o)=>{o.函式['Q1.tx'].差異.pop()}},
 {id:'M15',說明:'舊成品內容改一個位元組',role:'舊成品',f:(o,fmt,store,k)=>{const b=Buffer.from(o);b[100]^=1;store[k]=b},buf:true},
 {id:'M16',說明:'新成品內容改一個位元組',role:'新成品',f:(o,fmt,store,k)=>{const b=Buffer.from(o);b[100]^=1;store[k]=b},buf:true},
 {id:'M17',說明:'函式效果舊基準某個函式改一筆結果',role:'函式效果舊基準',f:(o)=>{const r=Object.values(o.結果.函式)[0];r.結果[0]='x'}},
 {id:'M18',說明:'函式效果差異少列一筆',role:'函式效果差異',when:o=>Object.values(o.函式).some(r=>r.差異.length),f:(o)=>{Object.values(o.函式).find(r=>r.差異.length).差異.pop()}},
 {id:'M19',說明:'函式效果差異某一筆標成「不一致」',role:'函式效果差異',when:o=>Object.values(o.函式).some(r=>r.差異.length),f:(o)=>{Object.values(o.函式).find(r=>r.差異.length).差異[0].一致=false}},
 {id:'M20',說明:'函式效果新基準的旗標清單改掉',role:'函式效果新基準',f:(o)=>{o.結果.旗標=o.結果.旗標.slice(1)}},
];

function caught(fn){try{fn();return null}catch(e){return String(e.message).split('\n')[0].slice(0,80)}}

function main(argv){
 const t0=Date.now();
 // 舊檢查要用 3ff8fcd 的 tests/replay.test.cjs 與 chain.json（每週排程的 --all 會抓這個 commit）
 if(!AG.has(OLD_REV))throw new AG.Missing('本機缺 commit '+OLD_REV.slice(0,7)+'，請先跑 node tools/archive-fetch.cjs --all');
 const OS=oldStore(),NS=newStore();
 const rows=[];
 const base=[caught(()=>runOld(OS)),caught(()=>runNew(NS,ch.紀錄))];
 rows.push({id:'M00',說明:'沒有竄改',段:'全部',舊:base[0]?'失敗：'+base[0]:'通過',新:base[1]?'失敗：'+base[1]:'通過',ok:!base[0]&&!base[1]});
 for(const [i,c] of ch.紀錄.entries()){
  const oc=oldChain.紀錄[i];
  // 3ff8fcd 之後新增的段（v0.82.1 rain-until 起）沒有舊檢查可以對照：只跑新檢查，竄改必須全部擋下
  if(!oc){for(const r of mutateNew(c,NS))rows.push({id:r.id,說明:r.說明,段:`第 ${i+1} 段（${c.種類||'drop'}）`,舊:'—（3ff8fcd 之後新增）',新:r.訊息?'擋下':'沒擋下',ok:!!r.訊息,新訊息:r.訊息});continue}
  for(const m of CASES){
   if(c[m.role]===undefined)continue;
   const nk=AG.isRef(c[m.role])?c[m.role].名稱:c[m.role],ok=oc[m.role];
   if(m.when&&!m.when(NS[nk]))continue;
   const os=Object.assign({},OS),ns=Object.assign({},NS);
   os[ok]=m.buf?OS[ok]:structuredClone(OS[ok]);ns[nk]=m.buf?NS[nk]:structuredClone(NS[nk]);
   m.f(os[ok],'old',os,ok);m.f(ns[nk],'new',ns,nk);
   const a=caught(()=>runOld(os)),b=caught(()=>runNew(ns,ch.紀錄));
   rows.push({id:m.id,說明:m.說明,段:`第 ${i+1} 段（${c.種類||'drop'}）`,舊:a?'擋下':'沒擋下',新:b?'擋下':'沒擋下',ok:!!a&&!!b,舊訊息:a,新訊息:b});
  }
 }
 const bad=rows.filter(r=>!r.ok);
 const lines=['| 案例 | 竄改 | 哪一段 | 舊檢查（完整檔） | 新檢查（瘦身＋git） |','|---|---|---|---|---|',...rows.map(r=>`| ${r.id} | ${r.說明} | ${r.段} | ${r.舊} | ${r.新} |`)];
 console.log(lines.join('\n'));
 console.log(`\n共 ${rows.length} 項：${bad.length?bad.length+' 項兩邊不一致或沒擋下':'兩邊結果相同，竄改全部擋下、沒竄改全部通過'}（${((Date.now()-t0)/1000).toFixed(1)} 秒）`);
 const mi=argv.indexOf('--md');
 if(mi>=0){fs.mkdirSync(path.dirname(argv[mi+1]),{recursive:true});fs.writeFileSync(argv[mi+1],
  '# 差異說明檔瘦身＋舊檔改指向 git：檢查力對照（HANDOFF T-013）\n\n由 `node tools/archive-equivalence.cjs --md '+argv[mi+1]+'` 產生（'+new Date(Date.now()+8*3600e3).toISOString().slice(0,16).replace('T',' ')+' 台北時間）。\n\n'+
  '- 舊檢查：`3ff8fcd`（PR #142 合併）`tests/replay.test.cjs`「重記過的重播基準接得上舊基準」原文，讀完整差異檔與原本的複製檔（從 git 取出、驗過 SHA-256）。\n'+
  '- 新檢查：`tests/helpers/archive-chain.cjs`，讀瘦身檔與 git 紀錄。\n'+
  '- 只有舊格式才有的欄位（逐步雜湊清單、成對雜湊的第二份、函式結果陣列）新格式不存，沒有對應案例；它們能推出來的東西改由新檢查從基準直接算（見 `tests/helpers/archive-chain.cjs` 開頭）。\n\n'+
  lines.join('\n')+`\n\n共 ${rows.length} 項：${bad.length?bad.length+' 項不一致':'兩邊結果相同，竄改全部擋下、沒竄改全部通過'}。\n`)}
 return bad.length?1:0;
}
module.exports={CASES,newStore,runNew,mutateNew,main,OLD_REV};
if(require.main===module)process.exitCode=main(process.argv.slice(2));
