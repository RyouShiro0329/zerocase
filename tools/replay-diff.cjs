#!/usr/bin/env node
// 重播比對的「差異說明」（Claude 2026-12-01，技術債第 4 步；主人定案：重記重播基準只限差異已逐項解釋清楚的情況）
// 用兩份 index.html（刪除前、刪除後）各跑一次 tools/replay-compare.cjs 的 30 組，逐步比對完整紀錄（動作、遊戲狀態 G、全部敘事文字、畫面選項）。
// 只接受一種差異：畫面選項清單裡少了「--drop-choice 列出的選項代號」，而且那些選項在刪除前是看不到的（visible 為 false）。
// 把那幾筆從刪除前的紀錄拿掉後，每一步重新算出的雜湊必須等於刪除後那一步的雜湊；有任何其他差異就失敗（結束碼 1）。
// 結果寫成 JSON（--out）：每一組刪除前／刪除後的總雜湊、逐步雜湊，以及每個差異步驟拿掉了哪些選項，接得上舊基準與新基準。
// 用法：node tools/replay-diff.cjs --old 舊.html --new 新.html --drop-choice A3c.3,A6b.3 --out 結果.json
// 技術債第 4 步刪除 PR（二）（隨機事件改記代號，主人 2026-12-02 選 A）多了兩種差異說明（--kind）：
//   --kind ev-id     舊紀錄的 G.ev／G.evSeen 是 v0.75.7 的「第幾張」，照 --ev-order（v0.75.7 的 EVPOOL 順序）換成事件代號後，每一步的雜湊必須等於新紀錄。
//   --save-new 路徑   把新的那一邊寫成重播基準的格式（給證明鏈用）。
//   （當時還有 --kind seed 與 --old-legacy-ev-seed／--new-legacy-ev-seed：對照組換回舊的事件子種子。v0.76.0 戰鬥規則改了、對照組第一次對不上，
//    照 docs/RULES.md 三之二第 12 條連同 tools/legacy-ev-seed.cjs 一起刪掉；archive/ 裡當時的證明檔永久保留，tests/replay.test.cjs 照舊檢查接得上。）
// 技術債第 4 步刪除 PR（三）（停用的區域系統，主人 2026-12-02 選 1B：新局不再寫 G.zv、G.zd、G.zc）多了一種：
//   --kind drop-field --drop-field zv,zd,zc   舊紀錄的遊戲狀態 G 拿掉這幾個欄位之後，每一步的雜湊必須等於新紀錄；拿掉前那一步一定真的有這些欄位（記下原本的值）。
// v0.76.0（骰子與連擊規則，搬自 PR #101；主人 2026-12-02 選 A 並收緊）多了一種，**只適用 v0.76.0**（新的一邊必須是 v0.76.0、舊的一邊必須比它舊，其他版本一律拒絕；
// tests/replay.test.cjs 也檢查 archive/chain.json 只能有一段 combat-rule、綁定 v0.76.0，以後不能沿用）：
//   --kind combat-rule   新的一邊在測試機器裡裝記錄鉤子（只記錄、不改任何東西，不算進雜湊），逐步記下實際觸發的規則：
//                        第 2 條「單體連擊鎖定目標」（玩家一招打同一個敵人好幾下的面板）、第 3 條「左右開弓第二下轉移」、第 4 條「敵人連擊合併成一個面板」。
//                        逐步比對：(1) 相同；(2) 只差在被打死的敵人血量是負數（第 2 條「血量照實顯示負數」）：新紀錄裡 G.fight.foes 已經死掉、血量小於 0 的換回 0 後，
//                        雜湊必須等於舊的那一步；(3) 第一個換回 0 之後還是不同的步驟，新版在那一步必須實際記到觸發第 2、3 或 4 條，之後的步驟算連帶不同。
//                        第一個實質差異的那一步沒有記到觸發（例如探索文字不同），或步數不同卻找不到觸發，一律算沒有解釋。逐組列出結果。
// v0.82.1（雨聲與天氣延續，主人 2026-12-07 定案）多了一種，**只適用 v0.82.1**（舊的一邊必須是 v0.82.0、新的一邊必須是 v0.82.1，其他版本一律拒絕；
// tests/helpers/archive-chain.cjs 也檢查 chain.json 只能有一段 rain-until、綁定版本）：
//   --kind rain-until   事件雨從 90 分鐘改成 360 分鐘，存檔 G.weatherOverride（kind 'rain'）的 until 晚 270 分鐘結束。
//                       逐步比對：舊紀錄那一步的 G.weatherOverride 必須是事件雨，until 加 270 之後雜湊必須等於新紀錄那一步（動作、其他遊戲狀態、全部敘事文字、畫面選項都相同）；
//                       步數必須相同。天氣不寫進存檔、不影響戰鬥與事件，所以不會有其他差異；有就算沒有解釋。
// v0.84.0（旅館每個選擇都有代價、搜一次就搜完，主人 2026-12-09 定案 D6 選 A）多了一種，**只適用 v0.84.0**（舊的一邊必須是 v0.83.0、新的一邊必須是 v0.84.0，其他版本一律拒絕；
// tests/helpers/archive-chain.cjs 也檢查 chain.json 只能有一段 hotelcost、綁定版本）：
//   --kind hotelcost   白名單＝tests/baselines/content/removals/hotel-cost.json 列的選項代號（刪掉的快速翻、繼續翻卡的離開選項、改寫的 76 個選項；
//                      內容快照用 docs/qa/hotel-cost/snapshot-diff.cjs 證明除了這些沒有別的差異）。逐步比對：
//                      (1) 相同；(2) 動作相同，畫面選項清單拿掉白名單代號、徵兆提示改用選項代號對齊並拿掉白名單代號之後，雜湊完全相同（畫面上出現了改到的卡）；
//                      (3) 第一個套用後還是不同的步驟：上一個畫面上，測試機器人選的那一格在新版是白名單選項，或同一格在舊版、新版指到不同的選項（刪掉快速翻後位置往前移），
//                          之後的步驟算連帶不同。白名單以外的任何差異（其他卡的文字、選項、數值、旗標）一律算沒有解釋。
// 旅館文字改寫（T-021，主人 2026-12-10 選 A：三個 PR 共用一種差異說明）多了一種，**只適用 HT_PAIRS 列的版本**（一個 PR 一組；tests/helpers/archive-chain.cjs 也檢查）：
//   --kind hoteltext   每一步的動作、遊戲狀態、畫面選項代號都相同，只差在敘事紀錄或選項文字，而且舊／新文字是兩份成品同一個旅館內容路徑上的字串（文字白名單）。
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const R=require('./replay-compare.cjs');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const stepHash=r=>sha(JSON.stringify({i:r.i,a:r.a,node:r.node,phase:r.phase})+'\n'+JSON.stringify(r.state)).slice(0,20);

// v0.75.7 的 EVPOOL 順序（--kind ev-id 用；原本放在已刪除的 tools/legacy-ev-seed.cjs）
const EV_ORDER=path.resolve(__dirname,'../tests/baselines/replay/archive/v0.75.7/evpool-order.json');
const legacyOrder=(p=EV_ORDER)=>JSON.parse(fs.readFileSync(p,'utf8')).ids;
const evToId=(st,ids)=>{const G=st&&st.G;if(!G)return {st,ch:null};const ch={};const n=JSON.parse(JSON.stringify(st));
 if(typeof G.ev==='number'){ch.ev=[G.ev,ids[G.ev]];n.G.ev=ids[G.ev]}
 if(Array.isArray(G.evSeen)&&G.evSeen.some(x=>typeof x==='number')){ch.evSeen=[G.evSeen,G.evSeen.map(x=>typeof x==='number'?ids[x]:x)];n.G.evSeen=ch.evSeen[1]}
 return {st:n,ch:Object.keys(ch).length?ch:null}};
const dropFields=(st,fields)=>{const G=st&&st.G;if(!G)return {st,had:null};const had={};const n=JSON.parse(JSON.stringify(st));for(const f of fields)if(Object.prototype.hasOwnProperty.call(G,f)){had[f]=G[f];delete n.G[f]}return {st:n,had:Object.keys(had).length?had:null}};
// --kind rain-until（只適用 v0.82.1）
const RAIN_EXT=270,RU_OLD='0.82.0',RU_NEW='0.82.1';
const rainUntil=st=>{const G=st&&st.G,o=G&&G.weatherOverride;if(!o||o.kind!=='rain'||typeof o.until!=='number')return {st,ch:[]};
 const n=JSON.parse(JSON.stringify(st));n.G.weatherOverride.until=o.until+RAIN_EXT;return {st:n,ch:[{種類:'rain',舊:o.until,新:o.until+RAIN_EXT}]}};
function checkRuVersions(oldHtml,newHtml){const ov=htmlVer(oldHtml),nv=htmlVer(newHtml);
 if(ov!==RU_OLD)throw new Error(`--kind rain-until 只適用 v0.82.1：舊的一邊必須是 v${RU_OLD}，現在是 v${ov}`);
 if(nv!==RU_NEW)throw new Error(`--kind rain-until 只適用 v0.82.1：新的一邊必須是 v${RU_NEW}，現在是 v${nv}`)}
async function diffAll({oldHtml,newHtml,drop,kind='drop',evOrder,fields=[],only}){
 if(kind==='combat-rule')return combatRuleDiff({oldHtml,newHtml,only});
 if(kind==='window301')return window301Diff({oldHtml,newHtml,only});
 if(kind==='hotelcost')return hotelCostDiff({oldHtml,newHtml,only});
 if(kind==='hoteltext')return hotelTextDiff({oldHtml,newHtml,only});
 if(kind==='codex-ch')return codexChDiff({oldHtml,newHtml,only});
 if(kind==='hotelchoice')return hotelChoiceDiff({oldHtml,newHtml,only});
 if(kind==='rain-until')checkRuVersions(oldHtml,newHtml);
 if(kind==='seed')throw new Error('--kind seed 已在 v0.76.0 隨對照組工具一起刪掉（docs/RULES.md 三之二第 12 條）');
 const ids=kind==='ev-id'?legacyOrder(evOrder):null;
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-replay-diff-'));
 const out={組:[],沒有解釋的差異:[]};
 try{
  for(const c of R.cases()){
   const a=await R.runCase(c,{html:oldHtml,dumpDir:path.join(tmp,'old')}),b=await R.runCase(c,{html:newHtml,dumpDir:path.join(tmp,'new')});
   const f=`case${String(c.id).padStart(2,'0')}.jsonl`;
   const rd=d=>fs.readFileSync(path.join(tmp,d,f),'utf8').trim().split('\n').map(l=>JSON.parse(l));
   const A=rd('old'),B=rd('new');const row={id:c.id,種子:c.seed,起點:c.startNode,步數:[A.length,B.length],刪除前總雜湊:a.all,刪除後總雜湊:b.all,相同步數:0,差異步驟:[]};
   if(A.length!==B.length)out.沒有解釋的差異.push(`第 ${c.id} 組：步數不同（${A.length}／${B.length}）`);
   for(let i=0;i<Math.min(A.length,B.length);i++){
    if(stepHash(A[i])!==a.steps[i]||stepHash(B[i])!==b.steps[i]){out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：紀錄和雜湊對不上（工具問題）`);continue}
    if(a.steps[i]===b.steps[i]){row.相同步數++;continue}
    if(kind==='drop-field'){const {st,had}=dropFields(A[i].state,fields);const h=stepHash(Object.assign({},A[i],{state:st}));
     row.差異步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],拿掉的欄位:had,拿掉後雜湊:h,一致:h===b.steps[i]});
     if(!had)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：舊紀錄沒有 ${fields.join('、')}，卻和新紀錄不同`);
     else if(h!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：拿掉 ${fields.join('、')} 之後還是不同`);continue}
    if(kind==='rain-until'){const {st,ch}=rainUntil(A[i].state);const h=stepHash(Object.assign({},A[i],{state:st}));
     row.差異步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],事件雨:ch,調整後雜湊:h,一致:h===b.steps[i]});
     if(!ch.length)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：舊紀錄沒有事件雨，卻和新紀錄不同`);
     else if(h!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：事件雨晚 ${RAIN_EXT} 分鐘結束之後還是不同`);continue}
    if(kind==='ev-id'){const {st,ch}=evToId(A[i].state,ids);const h=stepHash(Object.assign({},A[i],{state:st}));
     row.差異步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],換成代號:ch,換成代號後雜湊:h,一致:h===b.steps[i]});
     if(!ch)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：沒有用編號記的事件，卻和新紀錄不同`);
     else if(h!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：事件編號換成代號之後還是不同`);continue}
    const ch=A[i].state&&A[i].state.ch,gone=Array.isArray(ch)?ch.filter(x=>drop.includes(x[0])):[];
    const bad=gone.filter(x=>x[4]!==false);
    if(bad.length)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：要拿掉的選項 ${bad.map(x=>x[0]).join('、')} 在刪除前是看得到的`);
    const fixed=Object.assign({},A[i],{state:Object.assign({},A[i].state,{ch:Array.isArray(ch)?ch.filter(x=>!drop.includes(x[0])):ch})});
    const h=stepHash(fixed);
    row.差異步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],拿掉看不到的選項:gone.map(x=>({代號:x[0],文字:x[1]})),拿掉後雜湊:h,一致:h===b.steps[i]});
    if(h!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：拿掉 ${drop.join('、')} 之後還是不同`);
   }
   row.刪除前逐步雜湊=a.steps;row.刪除後逐步雜湊=b.steps;row._new=b;out.組.push(row);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 return out;
}

// --kind combat-rule（只適用 v0.76.0）
const CR_VER='0.76.0';
const htmlVer=p=>{const m=fs.readFileSync(p,'utf8').match(/const ZC_VER=\{"v": "([^"]+)"/);return m?m[1]:null};
const verCmp=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if((x[i]||0)!==(y[i]||0))return (x[i]||0)-(y[i]||0);return 0};
// 記錄鉤子：包住 dice、attack，只記錄、原樣呼叫原本的函式（v0.76.0 的面板標題格式：玩家鎖定連擊「（N 連擊／連發）　→　」、敵人連擊「（N 連擊）　→　」且 quick）
const CR_HOOK=`(()=>{const C=globalThis.__CR={ev:[],dualR:null};const D0=dice;
 dice=async function(spec){try{const l=String(spec&&spec.label||''),n=(spec&&spec.dice||[]).length;
  if(!spec.quick&&n>1&&/（\\d+ (連擊|連發)）　→　/.test(l))C.ev.push({條:2,規則:'單體連擊鎖定目標',面板:l});
  else if(spec.quick&&n>1&&/（\\d+ 連擊）　→　/.test(l))C.ev.push({條:4,規則:'敵人連擊合併成一個面板',面板:l});}catch(e){}
  return D0.apply(this,arguments)};
 const A0=attack;attack=async function(p,h,sk,ti){if(p&&p.dual){if(h==='R')C.dualR=ti;else if(h==='L'&&ti!==C.dualR)C.ev.push({條:3,規則:'左右開弓第二下轉移',從:C.dualR,到:ti})}return A0.apply(this,arguments)};
})()`;
const CR_PROBE=`(()=>{const C=globalThis.__CR;const e=C.ev;C.ev=[];return JSON.stringify(e)})()`;
// 新紀錄裡已經死掉、血量小於 0 的敵人換回 0（舊版死亡時血量歸 0）
const negToZero=rec=>{const n=JSON.parse(JSON.stringify(rec)),F=n.state&&n.state.G&&n.state.G.fight,neg=[];
 if(F&&Array.isArray(F.foes))for(const f of F.foes)if(f&&f.dead&&typeof f.hp==='number'&&f.hp<0){neg.push({敵人:f.n,血量:f.hp});f.hp=0}
 return {rec:n,neg}};
function checkCrVersions(oldHtml,newHtml){
 const nv=htmlVer(newHtml),ov=htmlVer(oldHtml);
 if(nv!==CR_VER)throw new Error(`--kind combat-rule 只適用 v${CR_VER}：新的一邊是 v${nv}。以後的戰鬥規則改動要另外跟主人定差異說明方式，不能沿用`);
 if(!ov||verCmp(ov,CR_VER)>=0)throw new Error(`--kind combat-rule 的舊的一邊必須比 v${CR_VER} 舊：現在是 v${ov}`);
 return {ov,nv}}
async function combatRuleDiff({oldHtml,newHtml,only}){
 const {ov,nv}=checkCrVersions(oldHtml,newHtml);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-replay-cr-'));
 const out={舊版本:'v'+ov,新版本:'v'+nv,組:[],沒有解釋的差異:[]};
 try{
  for(const c of R.cases().filter(c=>!only||only.includes(c.id))){
   const a=await R.runCase(c,{html:oldHtml,dumpDir:path.join(tmp,'old')});
   const b=await R.runCase(c,{html:newHtml,dumpDir:path.join(tmp,'new'),onReady:async run=>{await run(CR_HOOK)},probe:CR_PROBE});
   const f=`case${String(c.id).padStart(2,'0')}.jsonl`;
   const rd=d=>fs.readFileSync(path.join(tmp,d,f),'utf8').trim().split('\n').map(l=>JSON.parse(l));
   const A=rd('old'),B=rd('new'),P=b.probes.map(x=>JSON.parse(x));
   for(let i=0;i<A.length;i++)if(stepHash(A[i])!==a.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：舊紀錄和雜湊對不上（工具問題）`);
   for(let i=0;i<B.length;i++)if(stepHash(B[i])!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：新紀錄和雜湊對不上（工具問題）`);
   const row={id:c.id,種子:c.seed,起點:c.startNode,步數:[A.length,B.length],刪除前總雜湊:a.all,刪除後總雜湊:b.all,相同步數:0,負血量步驟:[],第一個規則差異:null,
    觸發次數:P.flat().reduce((m,e)=>(m[e.規則]=(m[e.規則]||0)+1,m),{})};
   const n=Math.min(A.length,B.length);let i=0;
   for(;i<n;i++){
    if(a.steps[i]===b.steps[i]){row.相同步數++;continue}
    const {rec,neg}=negToZero(B[i]),h=stepHash(rec);
    if(neg.length&&h===a.steps[i]){row.負血量步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],負血量:neg,換回0後雜湊:h,一致:true});continue}
    const ev=P[i]||[];
    row.第一個規則差異={步:i,動作:B[i].a,節點:B[i].node,畫面:B[i].phase,觸發:ev,之後連帶不同的步數:[A.length-i,B.length-i]};
    if(!ev.length)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：負血量換回 0 之後還是不同，新版在這一步沒有實際觸發第 2、3、4 條（動作 ${JSON.stringify(B[i].a)}、節點 ${B[i].node}）`);
    break}
   if(i===n&&A.length!==B.length)out.沒有解釋的差異.push(`第 ${c.id} 組：前 ${n} 步都解釋得了，但步數不同（${A.length}／${B.length}）`);
   row.結果=row.第一個規則差異?`第 ${row.第一個規則差異.步} 步開始實質不同`:row.負血量步驟.length?'只差在死掉的敵人血量是負數':'完全相同';
   row.刪除前逐步雜湊=a.steps;row.刪除後逐步雜湊=b.steps;row._new=Object.assign({},b);delete row._new.probes;out.組.push(row);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 return out;
}

// --kind window301（只適用 v0.78.0 的 301 窗戶捷徑；主人 2026-12-06 選 A）
// 舊的一邊必須是 v0.77.0（改動前），新的一邊必須是 v0.78.1（v0.78.0 內容＋只改按鈕名稱的 v0.78.1，現行 main 成品）。其他版本一律拒絕，以後不能沿用。
// 逐步比對：(1) 相同；(2) 只差在 v0.78.0 刻意改的地方（白名單，下面逐項列出出處）：套用後雜湊必須完全相同；
// (3) 第一個套用白名單後還是不同的步驟，必須是測試機器人在上一個畫面選了 v0.78.0 新增或改寫的窗戶選項（W301_CHOICES），之後的步驟算連帶不同。
// 白名單以外的任何差異（其他旗標、其他文字、其他選項、數值）一律算沒有解釋。
const W301_OLD='0.77.0',W301_NEW='0.78.1';
// 旗標：A1.0 親眼看窗外才記 sawfireescape（內容快照 N.A1.c[0].ok.r.flag）；ROUTE.A.road rwin 的機率 0.35→1（ROUTE.A.road[2].p），新版一定是 1
const W301_FLAG_ADDED=['sawfireescape'],W301_FLAG_FORCED={rd_rwin:1};
// 選項：v0.78.0 新增或改寫的窗戶選項代號（N.A1w.c[2]、N.A1w.c[3]、N.A6.c[3]、N.A6.c[4]、XPL.A 西段的 $win／$win2）
const W301_CHOICES=['A1w.2','A1w.3','A6.3','A6.4','$win','$win2'];
// 文字：內容快照裡 v0.78.0 改寫的固定文字（值從兩份成品實際讀出，不手抄）
const W301_TEXT_PATHS=['N.A1.c[0].ok.t','N.A1w.t','N.A1m.c[1].ok.t','N.A1d.c[0].ok.t'];
// A6.onEnter 的規則提示：舊版「看圖＋rd_rwin」時出現，新版改成「看過窗外」才出現的另一句（N.A6.onEnter）
const W301_RULE_OLD='你想起 301 的窗戶：剛才推的時候就很緊，只開得了一條縫。',W301_RULE_NEW='301 的窗框卡住了。房裡有張椅子，但砸窗的巨響會傳進走廊，窗緣也會留下碎玻璃。';
function checkW301Versions(oldHtml,newHtml){
 const ov=htmlVer(oldHtml),nv=htmlVer(newHtml);
 if(ov!==W301_OLD)throw new Error(`--kind window301 只適用 v0.78.0 的 301 窗戶捷徑：舊的一邊必須是 v${W301_OLD}，現在是 v${ov}`);
 if(nv!==W301_NEW)throw new Error(`--kind window301 只適用 v0.78.0 的 301 窗戶捷徑：新的一邊必須是 v${W301_NEW}，現在是 v${nv}`);
 const o=fs.readFileSync(oldHtml,'utf8'),n=fs.readFileSync(newHtml,'utf8');
 if(!o.includes(W301_RULE_OLD)||n.includes(W301_RULE_OLD))throw new Error('舊版規則提示對不上（應只在舊的一邊）');
 if(!n.includes(W301_RULE_NEW)||o.includes(W301_RULE_NEW))throw new Error('新版規則提示對不上（應只在新的一邊）');
 return {ov,nv}}
function w301Texts(oldHtml,newHtml){
 const {load}=require('../tests/helpers/game-vm.cjs');const read=h=>{const g=load(h);return W301_TEXT_PATHS.map(p=>g.run(p))};
 const a=read(oldHtml),b=read(newHtml),pairs=[];
 W301_TEXT_PATHS.forEach((p,i)=>{if(typeof a[i]!=='string'||typeof b[i]!=='string'||a[i]===b[i])throw new Error(`${p} 不是 v0.78.0 改寫的文字`);pairs.push({路徑:p,舊:a[i],新:b[i]})});
 return pairs}
// 一步的白名單套用：回傳套用後的兩邊紀錄與套用了哪些項目。只動白名單列的東西，其他原樣保留。
function w301Norm(A,B,pairs){
 const o=JSON.parse(JSON.stringify(A)),n=JSON.parse(JSON.stringify(B)),used={旗標:[],文字:[],規則提示:0,選項:[]};
 const fo=o.state&&o.state.G&&o.state.G.flags,fn=n.state&&n.state.G&&n.state.G.flags;
 if(fo&&fn){
  for(const f of W301_FLAG_ADDED)if(fn[f]===1&&!Object.prototype.hasOwnProperty.call(fo,f)){delete fn[f];used.旗標.push(f+' 新增')}
  for(const [f,v] of Object.entries(W301_FLAG_FORCED))if(fn[f]===v&&fo[f]===0){fo[f]=v;used.旗標.push(f+' 0→'+v)}
  // 舊版提示寫的 rdn_rwin（只在舊版那句規則提示出現時才算）
 }
 const lo=o.state&&o.state.LOG,ln=n.state&&n.state.LOG;
 if(Array.isArray(lo)&&Array.isArray(ln)){
  const ko=lo.filter(x=>!(x[0]===W301_RULE_OLD&&x[1]==='rule')),kn=ln.filter(x=>!(x[0]===W301_RULE_NEW&&x[1]==='rule'));
  if(ko.length!==lo.length||kn.length!==ln.length){used.規則提示=(lo.length-ko.length)+(ln.length-kn.length);
   if(fo&&fn&&lo.length!==ko.length&&fo.rdn_rwin&&!fn.rdn_rwin)delete fo.rdn_rwin;
   if(fo&&fn&&ln.length!==kn.length&&fn.rdn_rwin&&!fo.rdn_rwin)delete fn.rdn_rwin}
  if(ko.length===kn.length)for(let i=0;i<ko.length;i++){
   if(ko[i][0]===kn[i][0])continue;
   const p=pairs.find(x=>x.舊===ko[i][0]&&x.新===kn[i][0]);
   if(p&&ko[i][1]===kn[i][1]){ko[i]=kn[i].slice();used.文字.push(p.路徑)}}
  o.state.LOG=ko;n.state.LOG=kn}
 // 徵兆提示：makeHints() 對畫面上每個選項（用選項序號當鍵）可能給一句徵兆；新增的窗戶選項也會有自己的徵兆。
 // 只拿掉「鍵指向的選項是窗戶選項」的那幾條（用同一步自己的 ch 對照序號），其他序號的提示必須完全一樣。
 const dropHint=(rec,key)=>{const h=rec.state&&rec.state.G&&rec.state.G[key],ch=rec.state&&rec.state.ch;if(!h||!Array.isArray(ch))return 0;let k=0;
  if(key==='hint'){for(const pid of Object.keys(h)){for(const i of Object.keys(h[pid]))if(ch[+i]&&W301_CHOICES.includes(ch[+i][0])){delete h[pid][i];k++}if(!Object.keys(h[pid]).length)delete h[pid]}}
  else for(const i of Object.keys(h))if(ch[+i]&&W301_CHOICES.includes(ch[+i][0])){delete h[i];k++}
  return k};
 {const k=dropHint(o,'hint')+dropHint(n,'hint')+dropHint(o,'told')+dropHint(n,'told');if(k)used.窗戶選項的徵兆=k}
 const co=o.state&&o.state.ch,cn=n.state&&n.state.ch;
 if(Array.isArray(co)&&Array.isArray(cn)){
  const fo2=co.filter(x=>!W301_CHOICES.includes(x[0])),fn2=cn.filter(x=>!W301_CHOICES.includes(x[0]));
  const gone=[...co,...cn].filter(x=>W301_CHOICES.includes(x[0])).map(x=>x[0]);
  if(gone.length){used.選項=[...new Set(gone)];o.state.ch=fo2;n.state.ch=fn2}}
 return {o,n,used,一致:stepHash(o)===stepHash(n)}}
// 第 k 步的動作是不是在上一個畫面選了 v0.78.0 新增或改寫的窗戶選項
function w301Pick(B,k){
 const m=String(B[k]&&B[k].a||'').match(/^選項 (\d+) (.*)$/);if(!m)return null;
 let j=k-1;while(j>=0&&!Array.isArray(B[j].state&&B[j].state.ch))j--;if(j<0)return null;
 const c=B[j].state.ch[+m[1]];if(!c||c[1]!==m[2])return null;
 return {步:k,畫面在第幾步:j,選項序號:+m[1],代號:c[0],文字:c[1],是窗戶選項:W301_CHOICES.includes(c[0])}}
async function window301Diff({oldHtml,newHtml,only}){
 const {ov,nv}=checkW301Versions(oldHtml,newHtml);const pairs=w301Texts(oldHtml,newHtml);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-replay-w301-'));
 const out={舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:sha(fs.readFileSync(oldHtml)),新成品SHA256:sha(fs.readFileSync(newHtml)),文字白名單:pairs.map(p=>p.路徑),組:[],沒有解釋的差異:[]};
 try{
  for(const c of R.cases().filter(c=>!only||only.includes(c.id))){
   const a=await R.runCase(c,{html:oldHtml,dumpDir:path.join(tmp,'old')}),b=await R.runCase(c,{html:newHtml,dumpDir:path.join(tmp,'new')});
   const f=`case${String(c.id).padStart(2,'0')}.jsonl`;
   const rd=d=>fs.readFileSync(path.join(tmp,d,f),'utf8').trim().split('\n').map(l=>JSON.parse(l));
   const A=rd('old'),B=rd('new');
   for(let i=0;i<A.length;i++)if(stepHash(A[i])!==a.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：舊紀錄和雜湊對不上（工具問題）`);
   for(let i=0;i<B.length;i++)if(stepHash(B[i])!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：新紀錄和雜湊對不上（工具問題）`);
   const row={id:c.id,種子:c.seed,起點:c.startNode,步數:[A.length,B.length],刪除前總雜湊:a.all,刪除後總雜湊:b.all,相同步數:0,白名單步驟:[],分歧:null};
   const n=Math.min(A.length,B.length);let i=0;
   for(;i<n;i++){
    if(a.steps[i]===b.steps[i]){row.相同步數++;continue}
    const sameAct=A[i].a===B[i].a&&A[i].node===B[i].node&&A[i].phase===B[i].phase;
    if(sameAct){const r=w301Norm(A[i],B[i],pairs);
     if(r.一致){row.白名單步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],套用:r.used,一致:true});continue}
     out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：動作相同，但套用 v0.78.0 白名單之後還是不同`);break}
    const p=w301Pick(B,i);row.分歧=Object.assign({之後連帶不同的步數:[A.length-i,B.length-i],舊的動作:A[i].a},p||{步:i,新的動作:B[i].a});
    if(!p||!p.是窗戶選項)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：動作不同，但新版不是選了 v0.78.0 的窗戶選項（${JSON.stringify(B[i].a)}）`);
    else if(i<1)out.沒有解釋的差異.push(`第 ${c.id} 組第 0 步就分歧`);
    break}
   if(i===n&&A.length!==B.length)out.沒有解釋的差異.push(`第 ${c.id} 組：前 ${n} 步都解釋得了，但步數不同（${A.length}／${B.length}）`);
   row.結果=row.分歧?`第 ${row.分歧.步} 步開始選了窗戶選項，之後連帶不同`:row.白名單步驟.length?'只差在 v0.78.0 白名單':'完全相同';
   row.刪除前逐步雜湊=a.steps;row.刪除後逐步雜湊=b.steps;row._new=b;out.組.push(row);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 return out;
}

// --kind hotelcost（只適用 v0.84.0；主人 2026-12-09 定案 D6 選 A）
const HC_OLD='0.83.0',HC_NEW='0.84.0';
const HC_LIST=path.resolve(__dirname,'../tests/baselines/content/removals/hotel-cost.json');
function hcIds(p=HC_LIST){const j=JSON.parse(fs.readFileSync(p,'utf8'));const ids=new Set();
 const del=(j.項目||[]).find(x=>/快速翻/.test(x.內容));
 // 刪掉的快速翻：從路徑對不出代號，照 retired-ids 的 v0.84.0 那一組（同一份清單）
 const ret=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../tests/baselines/retired-ids.json'),'utf8')).清單.find(g=>g.版本==='v'+HC_NEW);
 if(!del||!ret)throw new Error('hotel-cost 清單或 retired-ids 的 v'+HC_NEW+' 那一組找不到');
 for(const x of ret.選項)ids.add(x);
 for(const v of Object.values(j.改寫的選項||{}))for(const x of v)ids.add(x);
 return ids}
function checkHcVersions(oldHtml,newHtml){const ov=htmlVer(oldHtml),nv=htmlVer(newHtml);
 if(ov!==HC_OLD)throw new Error(`--kind hotelcost 只適用 v0.84.0：舊的一邊必須是 v${HC_OLD}，現在是 v${ov}`);
 if(nv!==HC_NEW)throw new Error(`--kind hotelcost 只適用 v0.84.0：新的一邊必須是 v${HC_NEW}，現在是 v${nv}`);
 return {ov,nv}}
// 一步的白名單套用：畫面選項拿掉白名單代號；徵兆提示（G.hint、G.told，用畫面序號當鍵）改成用選項代號當鍵，再拿掉白名單代號
function hcNorm(A,B,WL){
 const o=JSON.parse(JSON.stringify(A)),n=JSON.parse(JSON.stringify(B)),used={選項:[],徵兆:0};
 for(const rec of [o,n]){const st=rec.state;if(!st)continue;const ch=Array.isArray(st.ch)?st.ch:null;const G=st.G;
  if(G&&ch){const re=h=>{const out={};for(const i of Object.keys(h)){const c=ch[+i];const id=c?c[0]:'#'+i;if(WL.has(id)){used.徵兆++;continue}out[id]=h[i]}return out};
   if(G.hint)for(const pid of Object.keys(G.hint)){G.hint[pid]=re(G.hint[pid]);if(!Object.keys(G.hint[pid]).length)delete G.hint[pid]}
   if(G.told)G.told=re(G.told)}
  if(ch){const keep=ch.filter(x=>!WL.has(x[0]));for(const x of ch)if(WL.has(x[0]))used.選項.push(x[0]);st.ch=keep}}
 used.選項=[...new Set(used.選項)];
 return {o,n,used,一致:stepHash(o)===stepHash(n)}}
// 第 k 步的動作是在哪個畫面、選了哪一格（兩邊各自看自己的畫面）
function hcScreen(R,k){let j=k-1;while(j>=0&&!Array.isArray(R[j].state&&R[j].state.ch))j--;return j<0?null:{j,ch:R[j].state.ch}}
function hcPick(A,B,k,WL){
 const m=String(B[k]&&B[k].a||'').match(/^選項 (\d+) (.*)$/),mo=String(A[k]&&A[k].a||'').match(/^選項 (\d+) (.*)$/);
 const sb=hcScreen(B,k),sa=hcScreen(A,k);if(!sb||!sa)return null;
 const out={步:k,畫面在第幾步:sb.j,新的動作:B[k].a,舊的動作:A[k].a};
 if(m){const c=sb.ch[+m[1]];out.新版選項=c?c[0]:null;out.新版是白名單=!!c&&WL.has(c[0])}
 if(mo){const c=sa.ch[+mo[1]];out.舊版選項=c?c[0]:null;out.舊版是白名單=!!c&&WL.has(c[0])}
 // 同一格在兩邊指到不同的選項（刪掉快速翻後位置往前移）
 if(m&&mo&&m[1]===mo[1]){const a=sa.ch[+m[1]],b=sb.ch[+m[1]];out.同一格不同選項=!!a&&!!b&&a[0]!==b[0]}
 out.畫面有改到的卡=sb.ch.some(x=>WL.has(x[0]))||sa.ch.some(x=>WL.has(x[0]));
 out.解釋得了=!!(out.畫面有改到的卡&&(out.新版是白名單||out.舊版是白名單||out.同一格不同選項));
 if(!out.解釋得了&&!m&&!mo){
  // 這一步不是選選項（例如「離開掉落物」）：往回找最近一次選選項的步驟。那一步兩邊雜湊相同、選的都是白名單選項時，
  // 是改成結果表後多抽了一次亂數，到這一步才看得出來（中間的步驟都相同，因為這一步是第一個不同的步驟）
  let j=k-1;while(j>=0&&!/^選項 \d+ /.test(String(B[j].a||'')))j--;
  if(j>=1&&A[j].a===B[j].a){const q=hcPick(A,B,j,WL);if(q&&(q.新版是白名單&&q.舊版是白名單)){out.上一次的選擇={步:j,選項:q.新版選項};out.解釋得了=true}}}
 return out}
async function hotelCostDiff({oldHtml,newHtml,only}){
 const {ov,nv}=checkHcVersions(oldHtml,newHtml);const WL=hcIds();
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-replay-hc-'));
 const out={舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:sha(fs.readFileSync(oldHtml)),新成品SHA256:sha(fs.readFileSync(newHtml)),允許的選項代號:[...WL].sort(),組:[],沒有解釋的差異:[]};
 try{
  for(const c of R.cases().filter(c=>!only||only.includes(c.id))){
   const a=await R.runCase(c,{html:oldHtml,dumpDir:path.join(tmp,'old')}),b=await R.runCase(c,{html:newHtml,dumpDir:path.join(tmp,'new')});
   const f=`case${String(c.id).padStart(2,'0')}.jsonl`;
   const rd=d=>fs.readFileSync(path.join(tmp,d,f),'utf8').trim().split('\n').map(l=>JSON.parse(l));
   const A=rd('old'),B=rd('new');
   for(let i=0;i<A.length;i++)if(stepHash(A[i])!==a.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：舊紀錄和雜湊對不上（工具問題）`);
   for(let i=0;i<B.length;i++)if(stepHash(B[i])!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：新紀錄和雜湊對不上（工具問題）`);
   const row={id:c.id,種子:c.seed,起點:c.startNode,步數:[A.length,B.length],刪除前總雜湊:a.all,刪除後總雜湊:b.all,相同步數:0,白名單步驟:[],分歧:null};
   const n=Math.min(A.length,B.length);let i=0;
   for(;i<n;i++){
    if(a.steps[i]===b.steps[i]){row.相同步數++;continue}
    const sameAct=A[i].a===B[i].a&&A[i].node===B[i].node&&A[i].phase===B[i].phase;
    if(sameAct){const r=hcNorm(A[i],B[i],WL);
     if(r.一致&&r.used.選項.length){row.白名單步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],套用:r.used,一致:true});continue}}
    const p=hcPick(A,B,i,WL);row.分歧=Object.assign({之後連帶不同的步數:[A.length-i,B.length-i]},p||{步:i,新的動作:B[i].a,舊的動作:A[i].a,解釋得了:false});
    if(!p||!p.解釋得了)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：和上一步的白名單畫面接不起來（${JSON.stringify(A[i].a)}／${JSON.stringify(B[i].a)}）`);
    else if(i<1)out.沒有解釋的差異.push(`第 ${c.id} 組第 0 步就分歧`);
    break}
   if(i===n&&A.length!==B.length)out.沒有解釋的差異.push(`第 ${c.id} 組：前 ${n} 步都解釋得了，但步數不同（${A.length}／${B.length}）`);
   row.結果=row.分歧?`第 ${row.分歧.步} 步在改到的卡上做了不同的選擇，之後連帶不同`:row.白名單步驟.length?'只差在畫面上出現改到的卡':'完全相同';
   row.刪除前逐步雜湊=a.steps;row.刪除後逐步雜湊=b.steps;row._new=b;out.組.push(row);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 return out;
}

// --kind hotelchoice（只適用 v0.86.0 旅館文字改寫 PR 2 加選項；主人 2026-12-10 選 A：先用 hoteltext 證明只改文字的那一份，再用這一種證明加選項）
// 舊的一邊必須是 v0.86.0「只改文字」的那一份成品（SHA-256 固定在 HCH_OLD_SHA），新的一邊必須是 v0.86.0、而且是另一份成品。
// 白名單＝HCH_IDS（這次新增的 9 個選項代號）：新的一邊每個代號都要有、舊的一邊都不能有。逐步比對：
//  (1) 相同；(2) 動作、節點相同，畫面選項拿掉白名單代號（徵兆提示改用代號對齊並拿掉白名單）之後雜湊完全相同（畫面上多了新選項，機器人選的還是舊的那一個）；
//  (3) 第一個還是不同的步驟：兩邊都是「選項 n」，新版上一個畫面有白名單選項、拿掉白名單之後兩邊畫面的選項代號一模一樣（所以只差在新增的選項），
//      而且新版選了白名單選項，或兩邊選到不同的選項（畫面多了選項，機器人抽籤的範圍變了），之後的步驟算連帶不同。
// 其他任何差異（文字、數值、旗標、別的選項、不是選選項的步驟先不同）一律算沒有解釋。
const HCH_VER='0.86.0',HCH_OLD_SHA='fcd31fda2bff5e0432d8435b697f58271633805f8d50802372caee7294754ec0';
const HCH_IDS=['BD6.2','E1.2','E2x.2','E1s.2','ED3.3','ED5.3','ED7.3','ED8.3','ED9.2'];
// 主人 2026-12-11：PR 3 比照 PR 2 再用一次，改成查表（一個 PR 一組；每一組綁舊版→新版、舊成品的 SHA-256、這次新增的選項代號；tests/helpers/archive-chain.cjs 檢查同一組只能用一次）。
// 第一組就是 PR 2 原本的 HCH_VER／HCH_OLD_SHA／HCH_IDS，數值與檢查都沒有變。
const HCH_PAIRS=[{舊:HCH_VER,新:HCH_VER,舊成品SHA256:HCH_OLD_SHA,代號:HCH_IDS,說明:'T-021 PR 2 加選項（兩邊都是 v0.86.0）'},
 {舊:'0.87.0',新:'0.87.1',舊成品SHA256:'8dded63a4014821bd8f753b3a565fa97c201ab2d96feecf3ca50812683c611b1',
  代號:['GD1.2','GD3.2','GD4.3','PD1.2','PD2.2','PD3.3','P1k.2','C2.2','C2x.2','D1.2','R1.2','R4.3','RD1.2','RD2.3','CD1.2','CD2.2','CD3.2','CD4.2','CD5.2','DD1.2','DD2.2','DD3.2','DD4.2','DD5.2'],
  說明:'T-021 PR 3 第二段加選項（v0.87.0 只改文字的那一份→v0.87.1）'}];
const hchRule=p=>p.舊===p.新?`v${p.新}：兩邊都必須是 v${p.新}`:`v${p.新}：舊的一邊必須是 v${p.舊}、新的一邊必須是 v${p.新}`;
function checkHchVersions(oldHtml,newHtml){const ov=htmlVer(oldHtml),nv=htmlVer(newHtml);
 const p=HCH_PAIRS.find(x=>x.舊===ov&&x.新===nv);
 if(!p)throw new Error(`--kind hotelchoice 只適用 ${HCH_PAIRS.map(hchRule).join('；')}，現在是 v${ov}→v${nv}`);
 const os_=sha(fs.readFileSync(oldHtml)),ns=sha(fs.readFileSync(newHtml));
 if(os_!==p.舊成品SHA256)throw new Error(`--kind hotelchoice：舊的一邊必須是 v${p.舊} 只改文字的那一份（SHA-256 ${p.舊成品SHA256.slice(0,12)}…），現在是 ${os_.slice(0,12)}…`);
 if(ns===os_)throw new Error('--kind hotelchoice：新的一邊和舊的一邊是同一份成品');
 const ot=fs.readFileSync(oldHtml,'utf8'),nt=fs.readFileSync(newHtml,'utf8');
 for(const id of p.代號){const k=`id:'${id}'`;if(!nt.includes(k))throw new Error(`--kind hotelchoice：新的一邊找不到新增的選項 ${id}`);if(ot.includes(k))throw new Error(`--kind hotelchoice：舊的一邊已經有 ${id}，不是這次新增的`)}
 return {ov,nv,os:os_,ns,p}}
// 一步的白名單套用：同 hcNorm；這一步的狀態沒有畫面選項（例如選完選項、在擲骰或離開掉落物）時，
// 徵兆提示 G.hint／G.told 的鍵是上一個畫面的序號，所以用兩邊各自上一個畫面的選項對齊（只用來對齊，比對完就拿掉，兩邊做法相同）
function hchNorm(A,B,k,WL){
 const a=JSON.parse(JSON.stringify(A[k])),b=JSON.parse(JSON.stringify(B[k]));const lent=[];
 for(const [rec,R] of [[a,A],[b,B]]){const st=rec.state;if(st&&!Array.isArray(st.ch)){const sc=hcScreen(R,k);if(sc){st.ch=sc.ch;lent.push(rec)}}}
 if(lent.length===1)return {一致:false,used:{選項:[],徵兆:0}};
 const r=hcNorm(a,b,WL);
 if(lent.length===2){delete r.o.state.ch;delete r.n.state.ch;r.一致=stepHash(r.o)===stepHash(r.n)}
 return r}
function hchPick(A,B,k,WL){
 const m=String(B[k]&&B[k].a||'').match(/^選項 (\d+) /),mo=String(A[k]&&A[k].a||'').match(/^選項 (\d+) /);
 const out={步:k,新的動作:B[k]&&B[k].a,舊的動作:A[k]&&A[k].a,解釋得了:false};
 if(!m||!mo)return out;
 const sb=hcScreen(B,k),sa=hcScreen(A,k);if(!sb||!sa||sb.j!==sa.j)return out;
 out.畫面在第幾步=sb.j;
 const nb=sb.ch.map(x=>x[0]),na=sa.ch.map(x=>x[0]);
 out.新增的選項=nb.filter(x=>WL.has(x));
 out.畫面只差新增的選項=JSON.stringify(nb.filter(x=>!WL.has(x)))===JSON.stringify(na)&&out.新增的選項.length>0&&!na.some(x=>WL.has(x));
 const c=sb.ch[+m[1]],co=sa.ch[+mo[1]];out.新版選項=c?c[0]:null;out.舊版選項=co?co[0]:null;
 out.新版是白名單=!!c&&WL.has(c[0]);
 out.解釋得了=!!(out.畫面只差新增的選項&&(out.新版是白名單||out.新版選項!==out.舊版選項));
 return out}
async function hotelChoiceDiff({oldHtml,newHtml,only}){
 const {ov,nv,os:osha,ns,p:hp}=checkHchVersions(oldHtml,newHtml);const WL=new Set(hp.代號);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-replay-hch-'));
 const out={舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:osha,新成品SHA256:ns,允許的選項代號:[...hp.代號],組:[],沒有解釋的差異:[]};
 try{
  for(const c of R.cases().filter(c=>!only||only.includes(c.id))){
   const a=await R.runCase(c,{html:oldHtml,dumpDir:path.join(tmp,'old')}),b=await R.runCase(c,{html:newHtml,dumpDir:path.join(tmp,'new')});
   const f=`case${String(c.id).padStart(2,'0')}.jsonl`;
   const rd=d=>fs.readFileSync(path.join(tmp,d,f),'utf8').trim().split('\n').map(l=>JSON.parse(l));
   const A=rd('old'),B=rd('new');
   for(let i=0;i<A.length;i++)if(stepHash(A[i])!==a.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：舊紀錄和雜湊對不上（工具問題）`);
   for(let i=0;i<B.length;i++)if(stepHash(B[i])!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：新紀錄和雜湊對不上（工具問題）`);
   const row={id:c.id,種子:c.seed,起點:c.startNode,步數:[A.length,B.length],刪除前總雜湊:a.all,刪除後總雜湊:b.all,相同步數:0,白名單步驟:[],分歧:null};
   const n=Math.min(A.length,B.length);let i=0;
   for(;i<n;i++){
    if(a.steps[i]===b.steps[i]){row.相同步數++;continue}
    const sameAct=A[i].a===B[i].a&&A[i].node===B[i].node&&A[i].phase===B[i].phase;
    if(sameAct){const r=hchNorm(A,B,i,WL);
     if(r.一致&&(r.used.選項.length||r.used.徵兆)&&r.used.選項.every(x=>WL.has(x))){row.白名單步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],套用:r.used,一致:true});continue}}
    const p=hchPick(A,B,i,WL);row.分歧=Object.assign({之後連帶不同的步數:[A.length-i,B.length-i]},p);
    if(!p.解釋得了)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：不是在多了新選項的畫面上做的不同選擇（${JSON.stringify(A[i].a)}／${JSON.stringify(B[i].a)}）`);
    else if(i<1)out.沒有解釋的差異.push(`第 ${c.id} 組第 0 步就分歧`);
    break}
   if(i===n&&A.length!==B.length)out.沒有解釋的差異.push(`第 ${c.id} 組：前 ${n} 步都解釋得了，但步數不同（${A.length}／${B.length}）`);
   row.結果=row.分歧?`第 ${row.分歧.步} 步在多了新選項的畫面上做了不同的選擇，之後連帶不同`:row.白名單步驟.length?'只差在畫面上多了新選項':'完全相同';
   row.刪除前逐步雜湊=a.steps;row.刪除後逐步雜湊=b.steps;row._new=b;out.組.push(row);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 return out;
}

// --kind codex-ch（只適用 v0.87.2；T-024，主人 2026-12-11 定案：圖鑑只記選項代號，顯示時才查文字）
// 只接受「換表示法」，沒有任何放行：舊紀錄每一步的 G.codex 版本 3→4，places 裡每個 label（抄進存檔的選項文字）換成 ch（選項代號），
// 換完後那一步的雜湊（動作、遊戲狀態、全部敘事文字、畫面選項）必須完全等於新紀錄。步數必須相同。
// 代號怎麼來：從舊成品的路線表（CODEX_ROUTES 列的選項）找「同一個路口、同一個去向、文字一模一樣」的選項，剛好一個就用它。
// 有兩個以上文字相同的（街區 Z0「到北口檢查站」廣播前、廣播後各一個）：只看舊紀錄自己——這條路線第一次出現的那一步，隊伍必須就站在那個路口，
// 取舊紀錄那一步畫面上第一個「看得到、能選」的候選（遊戲就是照畫面順序抄第一個）；那一步還沒有畫面（剛走到、還在讀文字）時，
// 照舊成品這幾個選項的出現條件（need 的旗標要有、hide 的旗標不能有）對舊紀錄那一步的 G.flags 判定，必須剛好一個。之後同一局沿用。判定不了就算沒有解釋。不看新紀錄；
// 判定錯了換完的雜湊就不會等於新紀錄，一樣會被擋下。
// 版本綁定：舊的一邊必須是 v0.87.1 的成品（SHA-256 固定），新的一邊必須是 v0.87.2；chain.json 只能有一段。以後改存檔格式不能沿用，要另外跟主人定。
const CXC_OLD='0.87.1',CXC_NEW='0.87.2',CXC_OLD_SHA='8682d420dfae86998152e8b5882db2b934ab1d6e4dbd4aa7b6c727965b4012b8',CXC_V=[3,4];
function checkCxcVersions(oldHtml,newHtml){const ov=htmlVer(oldHtml),nv=htmlVer(newHtml);
 if(ov!==CXC_OLD)throw new Error(`--kind codex-ch 只適用 v${CXC_NEW}：舊的一邊必須是 v${CXC_OLD}，現在是 v${ov}`);
 if(nv!==CXC_NEW)throw new Error(`--kind codex-ch 只適用 v${CXC_NEW}：新的一邊必須是 v${CXC_NEW}，現在是 v${nv}`);
 const os_=sha(fs.readFileSync(oldHtml)),ns=sha(fs.readFileSync(newHtml));
 if(os_!==CXC_OLD_SHA)throw new Error(`--kind codex-ch：舊的一邊必須是 v${CXC_OLD} 的成品（SHA-256 ${CXC_OLD_SHA.slice(0,12)}…），現在是 ${os_.slice(0,12)}…`);
 if(ns===os_)throw new Error('--kind codex-ch：新的一邊和舊的一邊是同一份成品');
 return {ov,nv,os:os_,ns}}
// 舊成品的路線表：[路口, 去向, 選項文字, 選項代號]（文字讀不出來的略過，只會讓對應變少、不會放寬）
function cxcTable(oldHtml){const {load}=require('../tests/helpers/game-vm.cjs');const g=load(oldHtml);
 return JSON.parse(g.run(`(()=>{const out=[];for(const [from,ids] of Object.entries(CODEX_ROUTES)){const n=N[from];if(!n||!Array.isArray(n.c))continue;
  for(const c of n.c){if(!ids.includes(chId(c)))continue;let l,to;try{l=c.l;to=codexDestination(c)}catch(e){continue}if(typeof l==='string'&&to)out.push([from,to,l,chId(c),typeof c.need==='string'?c.need:c.need==null?null:false,typeof c.hide==='string'?c.hide:c.hide==null?null:false])}}
  return JSON.stringify(out)})()`))}
// 一步的換表示法：回傳 {st 換好的狀態, n 換了幾條, 路線 用到的對應, bad 對不到的, 有圖鑑}
function codexToCh(st,table,memo=new Map()){const C=st&&st.G&&st.G.codex;if(!C||C.v!==CXC_V[0])return {st,n:0,路線:[],bad:[],有圖鑑:false};
 const s=JSON.parse(JSON.stringify(st)),c=s.G.codex,bad=[],used=[];let n=0;c.v=CXC_V[1];
 for(const [id,p] of Object.entries(c.places||{})){if(!p||typeof p!=='object'||!('label' in p))continue;
  const m=table.filter(r=>r[0]===p.from&&r[1]===id&&r[2]===p.label);
  let ch=m.length===1?m[0][3]:null;
  if(m.length>1){const key=p.from+'→'+id+'|'+p.label;
   if(!memo.has(key)&&st.G.node===p.from&&Array.isArray(st.ch)){const ids=new Set(m.map(r=>r[3])),hit=st.ch.find(x=>ids.has(x[0])&&x[1]===p.label&&x[4]===true&&x[5]===true);if(hit)memo.set(key,hit[0])}
   if(!memo.has(key)&&st.G.node===p.from&&!Array.isArray(st.ch)&&m.every(r=>r[4]!==false&&r[5]!==false)){const F=st.G.flags||{},on=m.filter(r=>(!r[4]||F[r[4]])&&(!r[5]||!F[r[5]]));if(on.length===1)memo.set(key,on[0][3])}
   ch=memo.get(key)||null}
  if(!ch){bad.push(`${p.from||'?'}→${id}「${p.label}」在舊成品的路線表對到 ${m.length} 個選項${m.length>1?'，舊紀錄這一步的畫面也判定不了':''}`);continue}
  const q={};for(const [k,v] of Object.entries(p))if(k==='label')q.ch=ch;else q[k]=v;
  c.places[id]=q;n++;used.push(`${p.from}→${id} ${ch}「${p.label}」${m.length>1?'（'+m.length+' 個同文字的選項，照舊紀錄那一步的畫面或旗標判定）':''}`)}
 return {st:s,n,路線:used,bad,有圖鑑:true}}
async function codexChDiff({oldHtml,newHtml,only}){
 const {ov,nv,os:os_,ns}=checkCxcVersions(oldHtml,newHtml);const table=cxcTable(oldHtml);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-replay-cxc-'));
 const out={舊版本:'v'+ov,新版本:'v'+nv,舊成品SHA256:os_,新成品SHA256:ns,圖鑑版本:CXC_V,組:[],沒有解釋的差異:[]};
 try{
  for(const c of R.cases().filter(c=>!only||only.includes(c.id))){
   const a=await R.runCase(c,{html:oldHtml,dumpDir:path.join(tmp,'old')}),b=await R.runCase(c,{html:newHtml,dumpDir:path.join(tmp,'new')});
   const f=`case${String(c.id).padStart(2,'0')}.jsonl`;
   const rd=d=>fs.readFileSync(path.join(tmp,d,f),'utf8').trim().split('\n').map(l=>JSON.parse(l));
   const A=rd('old'),B=rd('new');const routes=new Set(),memo=new Map();
   const row={id:c.id,種子:c.seed,起點:c.startNode,步數:[A.length,B.length],刪除前總雜湊:a.all,刪除後總雜湊:b.all,相同步數:0,差異步驟:[]};
   if(A.length!==B.length)out.沒有解釋的差異.push(`第 ${c.id} 組：步數不同（${A.length}／${B.length}），只換表示法不會改變步數`);
   for(let i=0;i<Math.min(A.length,B.length);i++){
    if(stepHash(A[i])!==a.steps[i]||stepHash(B[i])!==b.steps[i]){out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：紀錄和雜湊對不上（工具問題）`);continue}
    if(a.steps[i]===b.steps[i]){row.相同步數++;continue}
    const r=codexToCh(A[i].state,table,memo),h=stepHash(Object.assign({},A[i],{state:r.st})),ok=r.有圖鑑&&!r.bad.length&&h===b.steps[i];
    for(const x of r.路線)routes.add(x);
    row.差異步驟.push({步:i,換成代號:r.n,一致:ok});
    if(!r.有圖鑑)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：舊紀錄沒有第 ${CXC_V[0]} 版的圖鑑，卻和新紀錄不同`);
    else if(r.bad.length)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：${r.bad[0]}`);
    else if(!ok)out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：圖鑑的選項文字換成代號之後還是不同`)}
   row.換過的路線=[...routes].sort();
   row.結果=row.差異步驟.length?`只差在圖鑑的表示法（${row.差異步驟.length} 步）`:'完全相同';
   row.刪除前逐步雜湊=a.steps;row.刪除後逐步雜湊=b.steps;row._new=b;out.組.push(row);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 return out;
}

// --kind hoteltext（旅館文字改寫 T-021 三個 PR 共用；主人 2026-12-10 選 A）
// 只接受「改文字」：每一步的動作、節點、遊戲狀態 G、畫面選項的代號與數量完全相同，步數相同；
// 只准敘事紀錄（LOG）的某幾行、畫面選項的文字不同，而且舊文字和新文字必須是兩份成品「同一個內容路徑」上的字串（文字白名單）。
// 內容路徑只看旅館的節點（N 裡 L 是 HT_PAIRS 列的層）、END 列的結局、XPL 列的層，以及這些內容的函式／getter 原始碼裡用到的全大寫常數與 $ 開頭常數。
// 版本綁定：只接受 HT_PAIRS 列的舊版→新版（一個 PR 一組，下一個 PR 要加一組，主人核准過的範圍）；tests/helpers/archive-chain.cjs 檢查每一段都在這張表裡。
// 白名單以外的任何差異（動作、數值、旗標、選項多一個少一個、旅館以外的文字）一律算沒有解釋。
const HT_PAIRS=[{舊:'0.84.1',新:'0.85.0',層:['A'],結局:['END_main'],探索:['A'],說明:'T-021 PR 1：三樓'},
 {舊:'0.85.0',新:'0.86.0',層:['B','E','I'],結局:[],探索:['B','E'],說明:'T-021 PR 2：二樓＋一樓（只改文字的那一份；加選項另用 hotelchoice）'},
 {舊:'0.86.0',新:'0.86.1',層:['B','E','I'],結局:[],探索:['B','E'],說明:'T-021 PR 2 修正（v0.86.0 加了選項的那一份→v0.86.1；主人 2026-12-10 核准）：L14 照旗標、H2.4、E1s.2、E2x.2 文字，ED5.3 分級標記'},
 {舊:'0.86.1',新:'0.87.0',層:['G','C','D','R','A'],結局:[],探索:['G','C','D','R'],說明:'T-021 PR 3 第一段（只改文字）：地下、電梯井、消防梯、頂樓，加三樓 AT3 剩下的文字（層 A 只有 AT3 的文字不同）；加選項另用 hotelchoice 的第二組'},
 {舊:'0.87.2',新:'0.87.3',層:['G','C'],結局:[],探索:[],說明:'T-024 第二段＋D-008 選 A（主人 2026-12-11）：停車場 P4.3 選項文字「牠們」→「它們」、電梯井底 C4.0 徵兆提示換句；只有這一組有「動作欄」規則',
  動作欄:{舊成品SHA256:'eecd7b1cc9ef4146233efc11f6512da2ca474ff845e2b0a544e647a1c5d50bc3',路徑:'N.P4.c[3].l',舊:'丟東西引開牠們',新:'丟東西引開它們'}}];
// 「動作欄」規則（主人 2026-12-11 核准，只給上面那一組、只認那一對舊字新字；再加要主人另外核准，tests/replay-diff-hoteltext-act.test.cjs 鎖住只有一組）：
// 測試機器人選到的選項，文字會原樣出現在重播紀錄的動作欄（「選項 N 文字」）和劇情紀錄的選擇那一行（「▸ 文字」）。這兩處和畫面選項文字用同一條規則、同一份白名單：
// 舊的一邊剛好是「選項 N 舊字」／「▸ 舊字」、新的一邊剛好是同一格的「選項 N 新字」／「▸ 新字」，而且這一對舊字新字就是文字白名單裡「路徑」那一條，才算相同。
// 綁版本（HT_PAIRS 那一組）和舊成品的 SHA-256；T-024 第一段之後圖鑑不再把選項文字抄進存檔，所以存檔 G 照舊必須完全相同。
function htActSwap(x,act){if(typeof x!=='string'||!act)return x;
 const m=/^選項 \d+ /.exec(x);if(m&&x.slice(m[0].length)===act.舊)return m[0]+act.新;
 const pre='<span class="me">▸ ';if(x.startsWith(pre+act.舊+'</span>'))return pre+act.新+x.slice(pre.length+act.舊.length);
 return x}
function htAct(p,pairs,oldHtml){const a=p&&p.動作欄;if(!a)return null;
 const os_=sha(fs.readFileSync(oldHtml));if(os_!==a.舊成品SHA256)throw new Error(`--kind hoteltext：v${p.舊}→v${p.新} 有「動作欄」規則，舊的一邊必須是 v${p.舊} 的成品（SHA-256 ${a.舊成品SHA256.slice(0,12)}…），現在是 ${os_.slice(0,12)}…`);
 if(!pairs.some(x=>x.路徑===a.路徑&&x.舊===a.舊&&x.新===a.新))throw new Error(`--kind hoteltext：「動作欄」規則的那一對文字（${a.路徑}「${a.舊}」→「${a.新}」）不在兩份成品的文字白名單裡`);
 return {路徑:a.路徑,舊:a.舊,新:a.新}}

function checkHtVersions(oldHtml,newHtml){const ov=htmlVer(oldHtml),nv=htmlVer(newHtml);
 const p=HT_PAIRS.find(x=>x.舊===ov&&x.新===nv);
 if(!p)throw new Error(`--kind hoteltext 只適用 ${HT_PAIRS.map(x=>'v'+x.舊+'→v'+x.新).join('、')}：現在是 v${ov}→v${nv}`);
 return {ov,nv,p}}
// 從一份成品讀出範圍內所有字串（路徑→字串）。getter 用預設狀態讀（讀不出來就略過，只會讓白名單變小、不會放寬）。
// 區塊裡宣告的常數（例如三樓開場檔的 HEARD、AUET）從外面叫不到名字：在成品原文找「const 名稱=」，括號、字串配對找到初始值的結尾，只取那一段字面值在測試機器裡算出來。
function htInit(text,name){const re=new RegExp('(?:^|[^A-Za-z0-9_$.])const '+name.replace(/\$/g,'\\$')+'=','g');const m=re.exec(text);if(!m)return null;
 let i=m.index+m[0].length,dep=0;const st=[];const start=i;
 for(;i<text.length;i++){const c=text[i],top=st[st.length-1];
  if(top==="'"||top==='"'){if(c==='\\'){i++;continue}if(c===top)st.pop();continue}
  if(top==='`'){if(c==='\\'){i++;continue}if(c==='`'){st.pop();continue}if(c==='$'&&text[i+1]==='{'){st.push('${');i++;dep++}continue}
  if(c==="'"||c==='"'||c==='`'){st.push(c);continue}
  if(c==='('||c==='['||c==='{'){dep++;if(c==='{')st.push('{');continue}
  if(c===')'||c===']'||c==='}'){dep--;if(c==='}'&&st.length&&(top==='{'||top==='${'))st.pop();if(dep<0)break;continue}
  if(dep===0&&(c===';'||c===','||c==='\n'))break}
 return text.slice(start,i)}
function htStrings(html,scope){const {load}=require('../tests/helpers/game-vm.cjs');const g=load(html);const text=fs.readFileSync(html,'utf8');
 g.c.__htInit=n=>htInit(text,n);
 return JSON.parse(g.run(`(()=>{const out={},seen=new Set(),ids=new Set();const SKIP=new Set(['N','G','END','ITEMS','WEAP','XPL','LOG','ALV','RM','GG','JSON','Math','Object','Array','String','Number','Set','Map']);
  const src=f=>{const s=String(f);for(const m of s.matchAll(/(?:^|[^A-Za-z0-9_$.])([A-Z][A-Z0-9_]*[A-Z0-9]|\\$[A-Za-z0-9_$]+)(?![A-Za-z0-9_$])/g))if(!SKIP.has(m[1]))ids.add(m[1])};
  const walk=(v,p,d)=>{if(d>10||v==null)return;if(typeof v==='string'){out[p]=v;return}
   if(typeof v==='function'){src(v);return}if(typeof v!=='object'||seen.has(v))return;seen.add(v);
   const ds=Object.getOwnPropertyDescriptors(v);for(const k of Object.keys(ds)){const x=ds[k],q=Array.isArray(v)?p+'['+k+']':p+'.'+k;
    if(x.get){src(x.get);let r;try{r=x.get.call(v)}catch(e){continue}walk(r,q,d+1);continue}walk(x.value,q,d+1)}};
  const S=${JSON.stringify(scope)};
  for(const id of Object.keys(N)){const n=Object.getOwnPropertyDescriptors(N)[id].value;if(n&&S.層.includes(n.L))walk(n,'N.'+id,0)}
  for(const k of S.結局)walk(END[k],'END.'+k,0);
  for(const k of S.探索)walk(XPL[k],'XPL.'+k,0);
  const done=new Set();let more=true;while(more){more=false;for(const k of [...ids]){if(done.has(k))continue;done.add(k);more=true;
   let v;try{v=(0,eval)(k)}catch(e){const init=__htInit(k);if(init==null)continue;try{v=(0,eval)('('+init+')')}catch(e2){src(init);continue}}
   if(v&&typeof v==='object'||typeof v==='string')walk(v,'const.'+k,0);else if(typeof v==='function')src(v)}}
  return JSON.stringify(out)})()`))}
function htTexts(oldHtml,newHtml,scope){const a=htStrings(oldHtml,scope),b=htStrings(newHtml,scope),pairs=[];
 for(const k of Object.keys(b))if(typeof a[k]==='string'&&a[k]!==b[k]&&htTextPath(k))pairs.push({路徑:k,舊:a[k],新:b[k]});
 return pairs}
// 只有「顯示用的文字欄位」能進白名單：節點／結局／探索底下只收 t（本文、結果）、l（選項文字）、n（標題）、peek、peek2；
// 常數底下收任何字串，但檢定能力、代號、去向、旗標、敵人名稱等欄位一律不收（改這些不是只改文字）。
const HT_NOT=new Set(['k','s','id','go','g','L','kind','audio','hs','blu','item','need','hide','spot','mode','names','flag','tr','job','use','req','xpa','st']);
function htTextPath(p){const leaf=(p.match(/\.([A-Za-z0-9_$]+)$/)||[])[1];
 if(/^const\./.test(p))return !leaf||!HT_NOT.has(leaf);
 return ['t','l','n','peek','peek2'].includes(leaf)}
// 一步的白名單套用：LOG 同長度、每一行的種類相同；文字不同的行，舊／新必須剛好是同一個路徑的舊／新字串。畫面選項同代號、只差文字時同理。
function htNorm(A,B,pairs,act=null){
 const o=JSON.parse(JSON.stringify(A)),n=JSON.parse(JSON.stringify(B)),used={文字:[],選項文字:[]};let acted=false;
 if(act&&o.a!==n.a&&htActSwap(o.a,act)===n.a){o.a=n.a;acted=true}
 const find=(x,y)=>pairs.find(p=>p.舊===x&&p.新===y);
 const lo=o.state&&o.state.LOG,ln=n.state&&n.state.LOG;
 if(Array.isArray(lo)&&Array.isArray(ln)&&lo.length===ln.length)for(let i=0;i<lo.length;i++){
  if(JSON.stringify(lo[i])===JSON.stringify(ln[i]))continue;
  if(!Array.isArray(lo[i])||!Array.isArray(ln[i])||lo[i].length!==ln[i].length||JSON.stringify(lo[i].slice(1))!==JSON.stringify(ln[i].slice(1)))continue;
  if(act&&htActSwap(lo[i][0],act)===ln[i][0]){lo[i]=ln[i].slice();acted=true;continue}
  const p=find(lo[i][0],ln[i][0]);if(p){lo[i]=ln[i].slice();used.文字.push(p.路徑)}}
 const co=o.state&&o.state.ch,cn=n.state&&n.state.ch;
 if(Array.isArray(co)&&Array.isArray(cn)&&co.length===cn.length)for(let i=0;i<co.length;i++){
  if(JSON.stringify(co[i])===JSON.stringify(cn[i]))continue;
  if(!Array.isArray(co[i])||!Array.isArray(cn[i])||co[i][0]!==cn[i][0]||co[i].length!==cn[i].length)continue;
  const rest=(x)=>JSON.stringify([x[0],...x.slice(2)]);if(rest(co[i])!==rest(cn[i]))continue;
  const p=find(co[i][1],cn[i][1]);if(p){co[i]=cn[i].slice();used.選項文字.push(p.路徑)}}
 used.文字=[...new Set(used.文字)];used.選項文字=[...new Set(used.選項文字)];if(acted)used.動作欄與選擇紀錄=[act.路徑];
 return {o,n,used,一致:stepHash(o)===stepHash(n)}}
async function hotelTextDiff({oldHtml,newHtml,only}){
 const {ov,nv,p}=checkHtVersions(oldHtml,newHtml);const pairs=htTexts(oldHtml,newHtml,p);const act=htAct(p,pairs,oldHtml);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-replay-ht-'));
 const out={舊版本:'v'+ov,新版本:'v'+nv,範圍:{層:p.層,結局:p.結局,探索:p.探索},舊成品SHA256:sha(fs.readFileSync(oldHtml)),新成品SHA256:sha(fs.readFileSync(newHtml)),文字白名單:pairs.map(x=>x.路徑),...(act?{動作欄白名單:act}:{}),組:[],沒有解釋的差異:[]};
 try{
  for(const c of R.cases().filter(c=>!only||only.includes(c.id))){
   const a=await R.runCase(c,{html:oldHtml,dumpDir:path.join(tmp,'old')}),b=await R.runCase(c,{html:newHtml,dumpDir:path.join(tmp,'new')});
   const f=`case${String(c.id).padStart(2,'0')}.jsonl`;
   const rd=d=>fs.readFileSync(path.join(tmp,d,f),'utf8').trim().split('\n').map(l=>JSON.parse(l));
   const A=rd('old'),B=rd('new');
   for(let i=0;i<A.length;i++)if(stepHash(A[i])!==a.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：舊紀錄和雜湊對不上（工具問題）`);
   for(let i=0;i<B.length;i++)if(stepHash(B[i])!==b.steps[i])out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：新紀錄和雜湊對不上（工具問題）`);
   const row={id:c.id,種子:c.seed,起點:c.startNode,步數:[A.length,B.length],刪除前總雜湊:a.all,刪除後總雜湊:b.all,相同步數:0,差異步驟:[]};
   if(A.length!==B.length)out.沒有解釋的差異.push(`第 ${c.id} 組：步數不同（${A.length}／${B.length}），只改文字不會改變步數`);
   const n=Math.min(A.length,B.length);
   for(let i=0;i<n;i++){
    if(a.steps[i]===b.steps[i]){row.相同步數++;continue}
    const sameAct=(A[i].a===B[i].a||!!act&&htActSwap(A[i].a,act)===B[i].a)&&A[i].node===B[i].node&&A[i].phase===B[i].phase;
    const r=sameAct?htNorm(A[i],B[i],pairs,act):null;
    row.差異步驟.push({步:i,刪除前雜湊:a.steps[i],刪除後雜湊:b.steps[i],套用:r?r.used:null,一致:!!(r&&r.一致)});
    if(!sameAct){out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：動作不同（${JSON.stringify(A[i].a)}／${JSON.stringify(B[i].a)}），只改文字不會改變動作`);break}
    if(!r.一致){out.沒有解釋的差異.push(`第 ${c.id} 組第 ${i} 步：套用文字白名單之後還是不同`);break}}
   row.結果=row.差異步驟.length?`只差在旅館文字（${row.差異步驟.length} 步）`:'完全相同';
   row.刪除前逐步雜湊=a.steps;row.刪除後逐步雜湊=b.steps;row._new=b;out.組.push(row);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 return out;
}

if(require.main===module){
 const args=process.argv.slice(2),val=k=>{const i=args.indexOf(k);return i<0?undefined:args[i+1]};
 const oldHtml=val('--old'),newHtml=val('--new'),drop=(val('--drop-choice')||'').split(',').filter(Boolean),outP=val('--out');
 const kind=val('--kind')||'drop',fields=(val('--drop-field')||'').split(',').filter(Boolean),evOrder=val('--ev-order'),saveNew=val('--save-new');
 if(kind==='seed'||args.includes('--old-legacy-ev-seed')||args.includes('--new-legacy-ev-seed')){console.error('--kind seed 與 --old-legacy-ev-seed／--new-legacy-ev-seed 已在 v0.76.0 刪掉（docs/RULES.md 三之二第 12 條）');process.exit(2)}
 if(!oldHtml||!newHtml){console.error('用法：node tools/replay-diff.cjs --old 舊.html --new 新.html --drop-choice 代號,代號 [--out 結果.json]');process.exit(2)}
 (async()=>{
  if(kind==='drop-field'&&!fields.length){console.error('用法：node tools/replay-diff.cjs --kind drop-field --drop-field zv,zd,zc --old 舊.html --new 新.html [--out 結果.json] [--save-new 路徑]');process.exit(2)}
  if(kind==='combat-rule'){try{checkCrVersions(path.resolve(oldHtml),path.resolve(newHtml))}catch(e){console.error(e.message);process.exit(2)}}
  if(kind==='window301'){try{checkW301Versions(path.resolve(oldHtml),path.resolve(newHtml))}catch(e){console.error(e.message);process.exit(2)}}
  if(kind==='hotelcost'){try{checkHcVersions(path.resolve(oldHtml),path.resolve(newHtml))}catch(e){console.error(e.message);process.exit(2)}}
  if(kind==='hotelchoice'){try{checkHchVersions(path.resolve(oldHtml),path.resolve(newHtml))}catch(e){console.error(e.message);process.exit(2)}}
  if(kind==='hoteltext'){try{checkHtVersions(path.resolve(oldHtml),path.resolve(newHtml))}catch(e){console.error(e.message);process.exit(2)}}
  if(kind==='codex-ch'){try{checkCxcVersions(path.resolve(oldHtml),path.resolve(newHtml))}catch(e){console.error(e.message);process.exit(2)}}
  if(kind==='rain-until'){try{checkRuVersions(path.resolve(oldHtml),path.resolve(newHtml))}catch(e){console.error(e.message);process.exit(2)}}
  const r=await diffAll({oldHtml:path.resolve(oldHtml),newHtml:path.resolve(newHtml),drop,kind,evOrder,fields});
  const news=r.組.map(x=>{const b=x._new;delete x._new;return b});
  if(saveNew){fs.mkdirSync(path.dirname(path.resolve(saveNew)),{recursive:true});fs.writeFileSync(saveNew,JSON.stringify({說明:'tools/replay-diff.cjs --save-new 產生（證明鏈中間的一段，請勿手改）：新的那一邊的 30 組重播紀錄，格式同 replay.json。',組數:news.length,紀錄:news},null,1)+'\n')}
  const steps=r.組.reduce((s,x)=>s+x.步數[0],0);
  const dif=kind==='codex-ch'?r.組.filter(x=>x.差異步驟.length).map(x=>`第 ${x.id} 組（${x.起點}）：${x.結果}；換過的路線 ${x.換過的路線.length} 條`)
   :kind==='hoteltext'?r.組.filter(x=>x.差異步驟.length).map(x=>`第 ${x.id} 組（${x.起點}）：${x.結果}；改到的文字 ${[...new Set(x.差異步驟.flatMap(s=>s.套用?[...s.套用.文字,...s.套用.選項文字]:[]))].join('、')}`)
   :kind==='hotelchoice'?r.組.filter(x=>x.白名單步驟.length||x.分歧).map(x=>`第 ${x.id} 組（${x.起點}）：${x.結果}；白名單步驟 ${x.白名單步驟.length} 個${x.分歧?`；第 ${x.分歧.步} 步：畫面多了 ${(x.分歧.新增的選項||[]).join('、')}，舊「${x.分歧.舊的動作}」（${x.分歧.舊版選項||'?'}）／新「${x.分歧.新的動作}」（${x.分歧.新版選項||'?'}），之後連帶不同 ${x.分歧.之後連帶不同的步數.join('／')} 步`:''}`)
   :kind==='hotelcost'?r.組.filter(x=>x.白名單步驟.length||x.分歧).map(x=>`第 ${x.id} 組（${x.起點}）：${x.結果}；白名單步驟 ${x.白名單步驟.length} 個${x.分歧?`；第 ${x.分歧.步} 步：舊「${x.分歧.舊的動作}」（${x.分歧.舊版選項||'?'}）／新「${x.分歧.新的動作}」（${x.分歧.新版選項||'?'}），之後連帶不同 ${x.分歧.之後連帶不同的步數.join('／')} 步`:''}`)
   :kind==='window301'?r.組.filter(x=>x.白名單步驟.length||x.分歧).map(x=>`第 ${x.id} 組（${x.起點}）：${x.結果}；白名單步驟 ${x.白名單步驟.length} 個${x.分歧?`；第 ${x.分歧.步} 步選了「${x.分歧.文字||''}」（${x.分歧.代號||'?'}），之後連帶不同 ${x.分歧.之後連帶不同的步數.join('／')} 步`:''}`)
   :kind==='combat-rule'?r.組.map(x=>`第 ${x.id} 組（${x.起點}）：${x.結果}${x.負血量步驟.length?`；只差負血量 ${x.負血量步驟.length} 步`:''}${x.第一個規則差異?`；第 ${x.第一個規則差異.步} 步觸發 ${x.第一個規則差異.觸發.map(e=>'第'+e.條+'條「'+e.規則+'」'+(e.面板?e.面板:'')).join('、')||'（沒有）'}，之後連帶不同 ${x.第一個規則差異.之後連帶不同的步數.join('／')} 步`:''}`)
   :kind==='seed'?r.組.filter(x=>x.子種子).map(x=>`第 ${x.id} 組：前 ${x.相同步數} 步相同；第 ${x.子種子.第一個不同的步驟} 步在事件 ${x.子種子.事件}（節點 ${x.子種子.做選擇時的節點}）裡做選擇「${String(x.子種子.這一步的動作).slice(0,30)}」開始不同，之後連帶不同 ${x.子種子.之後連帶不同的步數.join('／')} 步`)
   :kind==='drop-field'?r.組.flatMap(x=>x.差異步驟.map(d=>`第 ${x.id} 組第 ${d.步} 步：G 拿掉 ${d.拿掉的欄位?Object.entries(d.拿掉的欄位).map(([k,v])=>k+'='+JSON.stringify(v)).join('、'):'（沒有可拿掉的欄位）'}`))
   :kind==='rain-until'?r.組.flatMap(x=>x.差異步驟.map(d=>`第 ${x.id} 組第 ${d.步} 步：事件雨結束 ${d.事件雨.map(e=>e.舊+'→'+e.新).join('、')||'（沒有事件雨）'}`))
   :kind==='ev-id'?r.組.flatMap(x=>x.差異步驟.map(d=>`第 ${x.id} 組第 ${d.步} 步：${d.換成代號?Object.entries(d.換成代號).map(([k,v])=>k+' '+JSON.stringify(v[0])+'→'+JSON.stringify(v[1])).join('；'):'（沒有可換的編號）'}`))
   :r.組.flatMap(x=>x.差異步驟.map(d=>`第 ${x.id} 組第 ${d.步} 步：拿掉 ${d.拿掉看不到的選項.map(o=>o.代號+'「'+o.文字+'」').join('、')}`));
  const DESC={drop:'tools/replay-diff.cjs 產生：刪除前／刪除後各跑一次 30 組重播，逐步比對完整紀錄。只接受「畫面選項清單少了 --drop-choice 列出、刪除前就看不到的選項」，拿掉後每一步的雜湊必須等於刪除後那一步。',
   'drop-field':'tools/replay-diff.cjs --kind drop-field 產生：刪除前／刪除後各跑一次 30 組重播，逐步比對完整紀錄。只接受「刪除前那一步的遊戲狀態 G 多了 --drop-field 列出的欄位」：拿掉這些欄位後每一步的雜湊必須等於刪除後那一步（動作、其他遊戲狀態、全部敘事文字、畫面選項都相同）。',
   'rain-until':'tools/replay-diff.cjs --kind rain-until 產生（只適用 v0.82.1，主人 2026-12-07 定案：事件雨從 90 分鐘改成 360 分鐘）：舊的一邊（「刪除前」欄位）是 v0.82.0，新的一邊（「刪除後」欄位）是 v0.82.1。步數必須相同；每一步：相同；或舊紀錄的 G.weatherOverride 是事件雨（kind rain），until 加 270 分鐘後雜湊（動作、遊戲狀態、全部敘事文字、畫面選項）完全等於新的那一步。其他任何差異都算沒有解釋。',
   'ev-id':'tools/replay-diff.cjs --kind ev-id 產生：舊的一邊（「刪除前」欄位）是 v0.75.7，新的一邊（「刪除後」欄位）是事件改記代號後的遊戲（當時用對照組跑：事件的子種子換回 v0.75.7 的第幾張）。只接受「G.ev／G.evSeen 從第幾張變成事件代號」：照 v0.75.7 的 EVPOOL 順序（--ev-order）換成代號後，每一步的雜湊（動作、遊戲狀態、全部敘事文字、畫面選項）必須等於新的那一步。',
   'codex-ch':'tools/replay-diff.cjs --kind codex-ch 產生（只適用 v0.87.2，T-024，主人 2026-12-11 定案：圖鑑只記選項代號、顯示時才查文字）：舊的一邊（「刪除前」欄位）是 v0.87.1 的成品（SHA-256 固定），新的一邊（「刪除後」欄位）是 v0.87.2。步數必須相同；每一步：相同；或把舊紀錄 G.codex 的版本 3 換成 4、places 裡每個 label（抄進存檔的選項文字）換成 ch（選項代號；從舊成品的路線表找同一個路口、同一個去向、文字一模一樣的選項，必須剛好一個）之後，雜湊（動作、遊戲狀態、全部敘事文字、畫面選項）完全等於新的那一步。沒有任何放行；其他任何差異都算沒有解釋。每一組的「換過的路線」列出實際換到的對應。',
   hoteltext:'tools/replay-diff.cjs --kind hoteltext 產生（旅館文字改寫 T-021，三個 PR 共用，主人 2026-12-10 選 A；版本綁定在 HT_PAIRS）：舊的一邊（「刪除前」欄位）、新的一邊（「刪除後」欄位）的版本見「舊版本」「新版本」。步數必須相同；每一步：相同；或動作、節點、遊戲狀態 G、畫面選項的代號與數量都相同，只差在敘事紀錄的某幾行或選項文字，而且每一行的舊文字、新文字剛好是兩份成品同一個內容路徑上的字串（「文字白名單」，只含「範圍」列的旅館內容），換掉後雜湊完全相同。其他任何差異都算沒有解釋。',
   hotelchoice:'tools/replay-diff.cjs --kind hotelchoice 產生（只適用 v0.86.0 旅館文字改寫 PR 2 加選項，主人 2026-12-10 選 A：先用 hoteltext 證明只改文字的那一份，再用這一種證明加選項）：舊的一邊（「刪除前」欄位）是 v0.86.0 只改文字的那一份成品（SHA-256 固定），新的一邊（「刪除後」欄位）是 v0.86.0 加了選項的成品。白名單＝「允許的選項代號」（這次新增的 9 個選項，新的一邊都要有、舊的一邊都不能有）。每一步：相同；或動作相同、畫面選項拿掉白名單代號、徵兆提示改用代號對齊並拿掉白名單後雜湊完全相同；第一個還是不同的步驟，兩邊都是選選項、新版上一個畫面拿掉白名單後和舊版畫面的選項代號一模一樣，而且新版選了白名單選項或兩邊選到不同的選項（畫面多了選項，測試機器人抽籤的範圍變了），之後連帶不同。其他任何差異都算沒有解釋。',
   hotelcost:'tools/replay-diff.cjs --kind hotelcost 產生（只適用 v0.84.0 旅館每個選擇都有代價、搜一次就搜完，主人 2026-12-09 定案 D6 選 A）：舊的一邊（「刪除前」欄位）是 v0.83.0，新的一邊（「刪除後」欄位）是 v0.84.0。白名單＝「允許的選項代號」（tests/baselines/content/removals/hotel-cost.json 改寫的選項＋tests/baselines/retired-ids.json v0.84.0 刪掉的選項）。每一步：相同；或動作相同、畫面選項拿掉白名單代號、徵兆提示改用代號對齊並拿掉白名單後雜湊完全相同；第一個還是不同的步驟，上一個畫面上測試機器人選的那一格在新版或舊版是白名單選項、或同一格兩邊指到不同選項，之後連帶不同。',
   window301:'tools/replay-diff.cjs --kind window301 產生（只適用 v0.78.0 的 301 窗戶捷徑，主人 2026-12-06 選 A）：舊的一邊（「刪除前」欄位）是 v0.77.0，新的一邊（「刪除後」欄位）是 v0.78.1（v0.78.0 內容＋只改按鈕名稱）。每一步：相同；或動作相同、只差在 v0.78.0 白名單（新增旗標 sawfireescape、rd_rwin 0→1、四段改寫的固定文字、A6 規則提示換句、窗戶選項 A1w.2／A1w.3／A6.3／A6.4／$win／$win2 以及畫面上指向這些選項的徵兆提示），套用後雜湊完全相同；第一個動作不同的步驟，新版必須是在上一個畫面選了上述窗戶選項，之後整局連帶不同。白名單以外的任何差異都算沒有解釋。',
   'combat-rule':'tools/replay-diff.cjs --kind combat-rule 產生（只適用 v0.76.0）：舊的一邊（「刪除前」欄位）是 v0.75.11，新的一邊（「刪除後」欄位）是 v0.76.0（骰子與連擊規則）。新的一邊在測試機器裡裝記錄鉤子，逐步記下實際觸發的第 2 條（單體連擊鎖定目標）、第 3 條（左右開弓第二下轉移）、第 4 條（敵人連擊合併成一個面板）。每一步：相同；或只差在死掉的敵人血量是負數（換回 0 後雜湊等於舊的那一步）；第一個換回 0 之後還是不同的步驟，新版在那一步必須實際記到觸發，之後算連帶不同。'};
  const hchP=kind==='hotelchoice'?HCH_PAIRS.find(x=>'v'+x.新===r.新版本):null;
  const res={說明:hchP&&hchP.舊!==hchP.新?`tools/replay-diff.cjs --kind hotelchoice 產生（${hchP.說明}；主人 2026-12-11：比照 PR 2，HCH_PAIRS 的一組，只適用這一版）：舊的一邊（「刪除前」欄位）是 v${hchP.舊} 只改文字的那一份成品（SHA-256 固定），新的一邊（「刪除後」欄位）是 v${hchP.新} 加了選項的成品。白名單＝「允許的選項代號」（這次新增的 ${hchP.代號.length} 個選項，新的一邊都要有、舊的一邊都不能有）。每一步：相同；或動作相同、畫面選項拿掉白名單代號、徵兆提示改用代號對齊並拿掉白名單後雜湊完全相同；第一個還是不同的步驟，兩邊都是選選項、新版上一個畫面拿掉白名單後和舊版畫面的選項代號一模一樣，而且新版選了白名單選項或兩邊選到不同的選項，之後連帶不同。其他任何差異都算沒有解釋。`:DESC[kind],種類:kind,...(kind==='combat-rule'?{適用版本:'v'+CR_VER,舊版本:r.舊版本,新版本:r.新版本}:{}),...(kind==='rain-until'?{適用版本:'v'+RU_NEW,舊版本:'v'+RU_OLD,新版本:'v'+RU_NEW,延長分鐘:RAIN_EXT,舊成品SHA256:sha(fs.readFileSync(path.resolve(oldHtml))),新成品SHA256:sha(fs.readFileSync(path.resolve(newHtml)))}:{}),...(kind==='hoteltext'?{適用版本:r.新版本,舊版本:r.舊版本,新版本:r.新版本,範圍:r.範圍,舊成品SHA256:r.舊成品SHA256,新成品SHA256:r.新成品SHA256,文字白名單:r.文字白名單,...(r.動作欄白名單?{動作欄白名單:r.動作欄白名單,動作欄規則:'只適用這一組版本（主人 2026-12-11 核准）：測試機器人選到的選項，文字會原樣出現在動作欄（「選項 N 文字」）和劇情紀錄的選擇那一行（「▸ 文字」）；這兩處只認「動作欄白名單」那一對舊字新字（同一格、同一個路徑，也在文字白名單裡），換掉後雜湊完全相同。舊的一邊綁成品 SHA-256。'}:{})}:{}),...(kind==='codex-ch'?{適用版本:r.新版本,舊版本:r.舊版本,新版本:r.新版本,舊成品SHA256:r.舊成品SHA256,新成品SHA256:r.新成品SHA256,圖鑑版本:r.圖鑑版本}:{}),...(kind==='hotelchoice'?{適用版本:r.新版本,舊版本:r.舊版本,新版本:r.新版本,舊成品SHA256:r.舊成品SHA256,新成品SHA256:r.新成品SHA256,允許的選項代號:r.允許的選項代號}:{}),...(kind==='hotelcost'?{適用版本:'v'+HC_NEW,舊版本:r.舊版本,新版本:r.新版本,舊成品SHA256:r.舊成品SHA256,新成品SHA256:r.新成品SHA256,允許的選項代號:r.允許的選項代號}:{}),...(kind==='window301'?{適用版本:'v0.78.0',舊版本:r.舊版本,新版本:r.新版本,舊成品SHA256:r.舊成品SHA256,新成品SHA256:r.新成品SHA256,允許新增的旗標:['sawfireescape'],允許改成固定值的旗標:{rd_rwin:1},允許的選項代號:W301_CHOICES,文字白名單:r.文字白名單}:{}),
   允許拿掉的選項:drop,允許拿掉的欄位:fields,組數:r.組.length,總步數:steps,差異步驟數:dif.length,差異清單:dif,沒有解釋的差異:r.沒有解釋的差異,組:r.組};
  if(outP){fs.mkdirSync(path.dirname(path.resolve(outP)),{recursive:true});fs.writeFileSync(outP,JSON.stringify(res,null,1)+'\n')}
  console.log(`${r.組.length} 組、${steps} 步；不同的步驟 ${dif.length} 個${dif.length?'：\n  '+dif.join('\n  '):''}`);
  if(r.沒有解釋的差異.length){console.error('沒有解釋的差異：\n  '+r.沒有解釋的差異.join('\n  '));process.exit(1)}
  console.log(kind==='codex-ch'?'其他差異：沒有（每一組都相同，或只差在圖鑑把選項文字換成選項代號：換完後每一步的雜湊完全相同）':kind==='hoteltext'?'其他差異：沒有（每一組都相同，或只差在旅館文字白名單：動作、遊戲狀態、選項代號都相同）':kind==='hotelchoice'?'其他差異：沒有（每一組都相同、只差在畫面上多了新選項，或第一個動作不同的步驟是在多了新選項的畫面上做了不同的選擇）':kind==='hotelcost'?'其他差異：沒有（每一組都相同、只差在畫面上出現改到的卡，或第一個動作不同的步驟是在改到的卡上做了不同的選擇）':kind==='window301'?'其他差異：沒有（每一組都相同、只差 v0.78.0 白名單，或第一個動作不同的步驟是選了 v0.78.0 的窗戶選項）':kind==='combat-rule'?'其他差異：沒有（每一組都只差負血量，或第一個實質差異的那一步新版實際觸發了第 2、3、4 條）':kind==='seed'?'其他差異：沒有（每一組在第一次在事件裡做選擇之前逐步相同，第一個不同的步驟都是在事件裡做選擇）':'其他差異：沒有（每一步的動作、遊戲狀態、全部敘事文字、看得到的選項都相同）');
 })().catch(e=>{console.error('工具出錯：'+(e&&e.stack||e));process.exit(2)});
}
module.exports={htActSwap,htAct,codexChDiff,checkCxcVersions,codexToCh,cxcTable,CXC_OLD,CXC_NEW,CXC_OLD_SHA,CXC_V,HCH_PAIRS,hotelChoiceDiff,checkHchVersions,hchPick,hchNorm,HCH_VER,HCH_OLD_SHA,HCH_IDS,htInit,htTextPath,hotelTextDiff,checkHtVersions,htNorm,htTexts,htStrings,HT_PAIRS,hotelCostDiff,checkHcVersions,hcNorm,hcPick,hcIds,HC_OLD,HC_NEW,rainUntil,checkRuVersions,RAIN_EXT,RU_OLD,RU_NEW,diffAll,combatRuleDiff,checkCrVersions,CR_VER,window301Diff,checkW301Versions,w301Norm,w301Pick,w301Texts,W301_CHOICES,W301_RULE_OLD,W301_RULE_NEW,W301_TEXT_PATHS,W301_OLD,W301_NEW};
