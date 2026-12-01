// 上鎖提示（技術債第 4 步刪除 PR（三），主人 2026-12-02 要求）：刪掉停用的區域系統 ZONES 之後，
// 單向路線的上鎖提示（zLockClick、zWhy、zPlace、zLockNote，名稱是歷史遺留）行為必須和刪除前（v0.75.8）一樣。
// 下面的期望值是在 v0.75.8（刪除前）實際跑出來的結果，逐字寫死：
//   點了之後的提示文字、音效、記進備忘錄的內容（標題、地點、說明）、不能選的原因、地點文字。
// 註：A4、A4d、H1、G4 不在單向路線對照表 RN 裡，畫面上是「不能按的灰色按鈕＋小字寫原因」，點不下去（刪除前就是這樣）；
//     P4、OF4 是「變灰但點得下去」的上鎖按鈕。這裡直接呼叫 zLockClick，測的是提示本身。
const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./helpers/audio-game.cjs');

const WANT={
 'A4.0':{place:'旅館・三樓',why:'門鎖著。旅館的門要房卡才打得開。',toast:'302 的房門：門鎖著。旅館的門要房卡才打得開。',memo:null,route:false},
 'A4d.0':{place:'旅館・三樓',why:'門鎖著。旅館的門要房卡才打得開。',toast:'303 的房門：門鎖著。旅館的門要房卡才打得開。',memo:null,route:false},
 'H1.1':{place:'旅館・一樓',why:'布巾架的櫃門上了鎖，要找到鑰匙。',toast:'洗衣房的布巾架：布巾架的櫃門上了鎖，要找到鑰匙。（記進備忘錄）',memo:['洗衣房的布巾架','旅館・一樓','布巾架的櫃門上了鎖，要找到鑰匙。'],route:false},
 'G4.1':{place:'旅館・地下',why:'讀卡器是熄著的，這扇門現在沒有電。',toast:'地下室的厚重鐵門：讀卡器是熄著的，這扇門現在沒有電。',memo:null,route:false},
 'P4.0':{place:'旅館・地下',why:'車門鎖著，沒有車鑰匙。',toast:'B2-17 的銀色轎車：車門鎖著，沒有車鑰匙。（記進備忘錄）',memo:['B2-17 的銀色轎車','旅館・地下','車門鎖著，沒有車鑰匙。'],route:true},
 'OF4.2':{place:'聖瑪莉醫院・四樓・4 West',why:'電子密碼鎖要四位數，你們不知道密碼。',toast:'4 West 的管制藥品櫃：電子密碼鎖要四位數，你們不知道密碼。',memo:null,route:true}
};

function setup(id){const node=id.split('.')[0];const g=game();
 g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},load:{}}],{diff:'normal'},'solo');startCd=()=>{};push=()=>{};draw=()=>{};globalThis.SFXL=[];globalThis.TOAST=[];sfx=(k)=>{SFXL.push(k);return 0};toast=t=>TOAST.push(t);act=a=>handle('p1',a)");
 g.run(`G.node='${node}';G.lv=N['${node}'].L;G.ev=null;G.phase='node';G.flags.rd_r302=0`);
 return g}
const tick=()=>new Promise(r=>setTimeout(r,30));

for(const [id,w] of Object.entries(WANT))test(`上鎖提示和刪除前一樣：${id}`,async()=>{const g=setup(id);
 const i=g.run(`choices().findIndex(c=>chId(c)==='${id}')`);assert.ok(i>=0,'找不到選項 '+id);
 assert.equal(g.run(`visible(choices()[${i}])`),true,'看得到');assert.equal(g.run(`choiceOk(choices()[${i}])`),false,'不能選');
 assert.equal(g.run('zPlace()'),w.place,'地點文字');assert.equal(g.run(`zWhy(choices()[${i}])`),w.why,'不能選的原因');
 assert.equal(g.run(`!!RN[G.node]`),w.route,'在不在單向路線對照表（決定畫面上點不點得下去）');
 g.run(`zLockClick(${i})`);await tick();
 assert.equal(g.run('SFXL.join()'),'doorlocked','上鎖音效');assert.equal(g.run('TOAST.join("|")'),w.toast,'提示文字');
 const memo=JSON.parse(g.run(`JSON.stringify((G.codex&&G.codex.notes['lock:'+choices()[${i}].lockT])||null)`));
 if(!w.memo)assert.equal(memo,null,'不記進備忘錄');
 else{assert.deepEqual([memo.title,memo.place,memo.history.map(h=>[h.key,h.text])],[w.memo[0],w.memo[1],[['locked',w.memo[2]]]],'備忘錄內容');
  assert.match(g.run("codexMarkup('memo')"),new RegExp(w.memo[0]));
  // 第二次點：已經記過了，提示不再寫「記進備忘錄」
  g.run(`zLockClick(${i})`);await tick();assert.equal(g.run('TOAST.at(-1)'),w.toast.replace('（記進備忘錄）',''))}
});
