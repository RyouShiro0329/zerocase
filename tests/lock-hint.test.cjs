// 上鎖提示（技術債第 4 步刪除 PR（三），主人 2026-12-02 要求）：刪掉停用的區域系統 ZONES 之後，
// 單向路線的上鎖提示（zLockClick、zWhy、zPlace、zLockNote，名稱是歷史遺留）行為必須和刪除前（v0.75.8）一樣。
// 下面的期望值是在 v0.75.8（刪除前）實際跑出來的結果，逐字寫死：
//   點了之後的提示文字、音效、記進備忘錄的內容（標題、地點、說明）、不能選的原因、地點文字。
// 註：A4、A4d、H1、G4 不在單向路線對照表 RN 裡（route:false）。v0.75.10 以前畫面上是「不能按的灰色按鈕＋小字寫原因」，點不下去；
//     v0.75.11（主人 2026-12-02 定案，刻意修正）起，選項本身有 lock 和 door 就和 P4、OF4 一樣是「變灰但點得下去」的上鎖按鈕（btn:true，用真正的 draw() 畫出來檢查）。
//     同一次也刻意改了：A4.0、A4d.0、OF4.2 拿掉 nomemo，點了會記進備忘錄（memo、toast 跟著改）；G4.1 保留 nomemo
//     醫院 PR 4（2026-12-25）：四樓改成情境探索，管制藥品櫃從護理站（OF4.2）搬到自己的一張卡 OFk，代號改成 OFk.0（OF4.2 退役）；文字、備忘錄標題都沒變，只是不在單向路線對照表 RN 裡了（route:false）。
//     （走進 G4 就會自動記「地下室的厚重鐵門」那一筆 hotelDoor，主人 2026-12-02 05:04 選 A），memo 維持 null。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');

const WANT={
 'A4.0':{place:'旅館・三樓',why:'門鎖著。旅館的門要房卡才打得開。',toast:'302 的房門：門鎖著。旅館的門要房卡才打得開。（記進備忘錄）',memo:['302 的房門','旅館・三樓','門鎖著。旅館的門要房卡才打得開。'],route:false,btn:true},
 'A4d.0':{place:'旅館・三樓',why:'門鎖著。旅館的門要房卡才打得開。',toast:'303 的房門：門鎖著。旅館的門要房卡才打得開。（記進備忘錄）',memo:['303 的房門','旅館・三樓','門鎖著。旅館的門要房卡才打得開。'],route:false,btn:true},
 'H1.1':{place:'旅館・一樓',why:'布巾架的櫃門上了鎖，要找到鑰匙。',toast:'洗衣房的布巾架：布巾架的櫃門上了鎖，要找到鑰匙。（記進備忘錄）',memo:['洗衣房的布巾架','旅館・一樓','布巾架的櫃門上了鎖，要找到鑰匙。'],route:false,btn:true},
 'G4.1':{place:'旅館・地下',why:'讀卡器是熄著的，這扇門現在沒有電。',toast:'地下室的厚重鐵門：讀卡器是熄著的，這扇門現在沒有電。',memo:null,route:false,btn:true},
 'P4.0':{place:'旅館・地下',why:'車門鎖著，沒有車鑰匙。',toast:'B2-17 的銀色轎車：車門鎖著，沒有車鑰匙。（記進備忘錄）',memo:['B2-17 的銀色轎車','旅館・地下','車門鎖著，沒有車鑰匙。'],route:true,btn:true},
 'OFk.0':{place:'聖瑪莉醫院・四樓・4 West',why:'電子密碼鎖要四位數，你們不知道密碼。',toast:'4 West 的管制藥品櫃：電子密碼鎖要四位數，你們不知道密碼。（記進備忘錄）',memo:['4 West 的管制藥品櫃','聖瑪莉醫院・四樓・4 West','電子密碼鎖要四位數，你們不知道密碼。'],route:false,btn:true}
};

function setup(id){const node=id.split('.')[0];const g=game();
 g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');startCd=()=>{};push=()=>{};draw=()=>{};globalThis.SFXL=[];globalThis.TOAST=[];sfx=(k)=>{SFXL.push(k);return 0};toast=t=>TOAST.push(t);act=a=>handle('p1',a)");
 g.run(`G.node='${node}';G.lv=N['${node}'].L;G.ev=null;G.phase='node';G.flags.rd_r302=0`);
 return g}
const tick=()=>new Promise(r=>setTimeout(r,30));
// 用 index.html 裡真正的 draw() 畫出選項（做法同 tests/exploration.test.cjs），回傳 #choices 的 HTML
const HTML=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function render(g){g.run("globalThis.QS0=document.querySelector;globalThis.uiNodes={};document.querySelector=s=>uiNodes[s]||(uiNodes[s]={hidden:s==='#ov',innerHTML:'',textContent:'',style:{},classList:{toggle(){},add(){},remove(){}},setAttribute(){}});G.busy=0");
 g.run(HTML.slice(HTML.indexOf('function draw(){'),HTML.indexOf('function hostCdBtn()')));g.run('draw()');const h=g.run("uiNodes['#choices'].innerHTML");
 g.run('document.querySelector=QS0;draw=()=>{}');return h}

for(const [id,w] of Object.entries(WANT))test(`上鎖提示和刪除前一樣：${id}`,async()=>{const g=setup(id);
 const i=g.run(`choices().findIndex(c=>chId(c)==='${id}')`);assert.ok(i>=0,'找不到選項 '+id);
 assert.equal(g.run(`visible(choices()[${i}])`),true,'看得到');assert.equal(g.run(`choiceOk(choices()[${i}])`),false,'不能選');
 assert.equal(g.run('zPlace()'),w.place,'地點文字');assert.equal(g.run(`zWhy(choices()[${i}])`),w.why,'不能選的原因');
 assert.equal(g.run(`!!RN[G.node]`),w.route,'在不在單向路線對照表');
 // 畫面上是點得下去的上鎖按鈕（data-lock，不是 data-ch 的停用按鈕）
 const h=render(g),btn=h.match(new RegExp(`<button[^>]*data-lock="${i}"[^>]*>`));
 assert.equal(!!btn,w.btn,'畫面上是點得下去的上鎖按鈕');assert.doesNotMatch(h,new RegExp(`data-ch="${i}"`),'不是停用的一般按鈕');
 assert.match(btn[0],/locked/,'上鎖樣式');assert.doesNotMatch(btn[0],/disabled/,'點得下去');
 g.run(`zLockClick(${i})`);await tick();
 assert.equal(g.run('SFXL.join()'),'doorlocked','上鎖音效');assert.equal(g.run('TOAST.join("|")'),w.toast,'提示文字');
 const memo=JSON.parse(g.run(`JSON.stringify((G.codex&&G.codex.notes['lock:'+choices()[${i}].lockT])||null)`));
 if(!w.memo)assert.equal(memo,null,'不記進備忘錄');
 else{assert.deepEqual([memo.title,memo.place,memo.history.map(h=>[h.key,h.text])],[w.memo[0],w.memo[1],[['locked',w.memo[2]]]],'備忘錄內容');
  assert.match(g.run("codexMarkup('memo')"),new RegExp(w.memo[0]));
  // 第二次點：已經記過了，提示不再寫「記進備忘錄」
  g.run(`zLockClick(${i})`);await tick();assert.equal(g.run('TOAST.at(-1)'),w.toast.replace('（記進備忘錄）',''))}
});

// 主人 2026-12-02 05:04 要求的證明：全專案同時有 lock 和 door 的選項只有這 6 個（靜態掃描 N、EVPOOL、END，
// 加上每個節點實際 choices() 產生的選項，含搜索點的複本）。ui.js 改成「在 RN 裡，或選項有 lock 和 door」後，
// 當時行為會改變的只有不在 RN 的 A4.0、A4d.0、H1.1、G4.1（醫院 PR 4 起 OFk.0 也不在 RN）；以後新增上鎖選項，這裡會失敗，要把它加進上面的 WANT。
test('同時有 lock 和 door 的選項只有這 6 個，不在 RN 的正好是 A4.0、A4d.0、H1.1、G4.1、OFk.0',()=>{const g=setup('A4.0');
 const st=JSON.parse(g.run("JSON.stringify([...Object.entries(N).flatMap(([k,n])=>(n.c||[]).filter(c=>c.lock&&c.door).map(c=>[k,c.id,!!RN[k]])),...EVPOOL.flatMap(e=>(e.c||[]).filter(c=>c.lock&&c.door).map(c=>[e.id,c.id,null])),...Object.entries(END).flatMap(([k,n])=>(n.c||[]).filter(c=>c.lock&&c.door).map(c=>[k,c.id,null]))])"));
 const rt=JSON.parse(g.run("(()=>{const o=[];for(const k of Object.keys(N)){G.node=k;G.lv=N[k].L;for(const c of choices())if(c.lock&&c.door)o.push([k,chId(c),!!RN[k]])}return JSON.stringify(o)})()"));
 const want=Object.entries(WANT).map(([id,w])=>[id.split('.')[0],id,w.route]);
 assert.deepEqual(st,want,'靜態掃描');assert.deepEqual(rt,want,'實際 choices()');
 assert.deepEqual(want.filter(x=>!x[2]).map(x=>x[1]),['A4.0','A4d.0','H1.1','G4.1','OFk.0'],'不在 RN 的')});

// 鎖打開之後的備忘錄：沿用 P4.0 本來的做法（net.js recordCodexChoice：成功做完同一筆加「已經找到辦法通過了」、狀態「已通過」）。
// G4.1 保留 nomemo，不會有 lock: 那一筆，讀卡器的結果記在鐵門 hotelDoor 那一筆。
const KEY={'A4.0':'mkey','A4d.0':'mkey','H1.1':'linenkey','G4.1':'labpw','P4.0':'carkey','OFk.0':'ofkey'};
for(const [id,w] of Object.entries(WANT))test(`鎖打開之後的備忘錄和 P4.0 一樣：${id}`,async()=>{const g=setup(id);
 const i=g.run(`choices().findIndex(c=>chId(c)==='${id}')`);g.run(`zLockClick(${i})`);await tick();
 g.run(`G.flags.${KEY[id]}=1`);assert.equal(g.run(`choiceOk(choices()[${i}])`),true,'拿到鑰匙之後選得了');
 g.run(`globalThis.c=choices()[${i}];recordCodexChoice(c,c.ok||c.tb.find(r=>r.g!=='bad'),false)`);/* v0.84.0 H1.1 改成結果表（主人 2026-12-09 定案 D2），成功的結果用表裡不是「壞」的那一筆 */
 const memo=JSON.parse(g.run(`JSON.stringify((G.codex&&G.codex.notes['lock:'+c.lockT])||null)`));
 if(!w.memo){assert.equal(memo,null,'沒有 lock: 那一筆');assert.match(g.run("codexMarkup('memo')"),/請感應授權卡/,'讀卡器結果記在鐵門那一筆')}
 else{assert.deepEqual(memo.history.map(h=>[h.key,h.text]),[['locked',w.memo[2]],['passed','已經找到辦法通過了。']]);assert.equal(memo.status,'已通過')}
});
