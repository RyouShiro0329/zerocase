// 戰鬥、敵人 AI、部位傷勢與抵抗歸位前後等價特徵測試（鎖定固定種子軌跡、亂數順序與模組邊界）
const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {simulate}=require('./helpers/deep-sim.cjs');
const {load}=require('./helpers/game-vm.cjs');
const {analyzeRepo}=require('../tools/audit_deps.cjs');

// v0.73.0 麥琪重製：含麥琪的 4 組基準因規則改變而更新（dar、liao＋guard 不含麥琪，保持原值）
// v0.94.0 街區 PR 2 後巷＋便利商店改情境探索（主人 2026-12-25 核准）：只有 full-maggie-s3 走進後巷之後路線不同（原因寫在該行）；其他 5 組實測不變
// v0.93.0 街區 PR 1 前街＋十字路口改情境探索（主人 2026-12-25 核准）：只有 full-maggie-s3 走到前街之後路線不同（原因寫在該行）；其他 5 組實測不變
// v0.87.5 開戰前先按「繼續」（主人 2026-12-11 核准）：只有 full-trio-s2 的回合數 26→32（原因寫在該行）；其他 5 組與這一組的其他欄位實測不變
// v0.76.0 骰子與連擊規則：full-trio-s2、arena-v025-s9、arena-acru-hum-s11 三組照新規則更新（逐組原因寫在該行）；full-maggie-s3、full-dar-s5、arena-inf-mix-s7 實測不變
// v0.78.0 301 窗戶捷徑（主人 2026-12-06 選 A）：full-maggie-s3、full-dar-s5 兩組走到新增的窗戶選項，路線跟著不同（逐組原因寫在該行）；full-trio-s2、arena-* 實測不變
// v0.85.0 旅館文字改寫三樓（主人 2026-12-10 核准）：full-trio-s2 只有 A3.2 擲骰人不同（原因寫在該行）；full-maggie-s3、full-dar-s5、arena-* 實測不變
// v0.87.1 旅館文字改寫地下＋捷徑（主人 2026-12-11 核准）：full-maggie-s3（PD3 多了 PD3.3，同一個選項換了一格、時間少 2 分鐘）、full-dar-s5（D1 選了新選項 D1.2）兩組照實更新（逐組原因寫在該行）；full-trio-s2、arena-* 實測不變
// v0.86.1 旅館文字改寫二樓＋一樓（主人 2026-12-11 核准）：full-maggie-s3、full-trio-s2 兩組走到多了新選項的卡（BD6、E1），路線跟著不同（逐組原因寫在該行）；full-dar-s5、arena-* 實測不變
// v0.84.0 旅館每個選擇都有代價（主人 2026-12-09 逐組看過說明後核准）：full-maggie-s3、full-dar-s5、full-trio-s2 三組從旅館開局，經過改寫的選項後路線不同（逐組原因寫在該行）；arena-* 實測不變
const GOLDEN={
  'full-maggie-s3':{status:'PASS',actions:120,result:'action-cap',node:'K3',clock:1610,kills:13,taken:31,wounds:0,rounds:37,traceSha:'120369ad49deec5c'},/* v0.94.0 街區 PR 2 後巷改情境探索（主人 2026-12-25 核准重記這一組；戰鬥程式沒改）：前 113 個動作逐步相同，在後巷 K1 敲完窗之後，下一張從固定的披薩店後門 K1s 變成牌庫抽到的 KD2，之後是新內容，路線不同；擊殺、受傷、所在節點不變。舊值：clock 1299、rounds 39、traceSha 13486d98990f0f37。之前： v0.93.0 街區 PR 1 前街改情境探索（主人 2026-12-25 核准重記這一組；戰鬥程式沒改）：走到旅館門口 J1 之前（前 97 個動作）逐步相同，到了 J1，搜計程車改成搜一次就搜完，畫面少了「繼續仔細翻」那一格，測試機器人從「聽擴音器在喊什麼」變成「快速離開旅館門口」，之後前街也是新內容，路線不同。舊值：node M3s、clock 1776、kills 16、taken 38、rounds 42、traceSha 1521b1c848fa74ed。之前： v0.87.1 旅館文字改寫地下＋捷徑（主人 2026-12-11 核准重記這一組；戰鬥程式沒改）：第 87 步在停車場 PD3 選的還是「不再停留，沿著牆直接往 B2-17 那頭走」，但 PD3 多了新選項 PD3.3，這個選項從第 3 格（選項 2）變成第 4 格（選項 3），花的時間抽到 11 分鐘（原本 13 分鐘）；之後每一步相同，擊殺、受傷、回合都不變，只有時鐘早 2 分鐘。只改文字的那一份（v0.87.0）和 v0.86.1 逐步相同。舊值：clock 1778、a6aa92a116b6105f。上一次： v0.86.1 旅館文字改寫二樓＋一樓（主人 2026-12-11 核准重記這一組；戰鬥程式沒改）：第 69 步二樓直升機 BD6 多了新選項 BD6.2「閃進最近一間開著的客房，等它飛過去」，畫面從 2 個選項變 3 個，測試機器人從「選項 0 立刻趴下，等它過去」變成「選項 1 趁螺旋槳的聲音蓋住一切，快步往前走」，之後路線不同：原本 actions 113、死在 J4（clock 1149、kills 13、taken 34、rounds 45、traceSha bfc468c8d4d993bd），現在走到 M3s 動作用完。v0.86.0 只改文字的那一份（commit eaca7f6）和 v0.85.0 逐步相同；v0.86.1 和 v0.86.0 加選項的那一份（commit 375c688）數值相同 */
  'full-dar-s5':{status:'PASS',actions:9,result:'death',node:'B2p',clock:103,kills:0,taken:2,wounds:0,rounds:0,traceSha:'db2f10344b70e640'},/* v0.87.1 旅館文字改寫地下＋捷徑（主人 2026-12-11 核准重記這一組；戰鬥程式沒改）：第 2 步在消防梯 D1 多了新選項 D1.2「先往下看後巷有什麼」，測試機器人從「選項 1 不看，專心踩穩」（D1.1）變成選它；之後一樣 9 步、死在同一張卡 B2p、受傷 2，時鐘 97→103。只改文字的那一份（v0.87.0）和 v0.86.1 逐步相同。舊值：clock 97、f3d7e5ed8e3b4704。上一次： v0.84.0 旅館每個選擇都有代價（主人 2026-12-09 核准）：第 7 步二樓手機 BD2 的「不碰，走過去」改成「繞開手機走過去」，抽到普通結果；之後完全相同，只有紀錄的選項文字不同（traceSha）。更早：v0.78.0 301 窗戶捷徑（主人 2026-12-06 選 A；戰鬥程式沒改）：A1w 新增的「拿室內的椅子砸破窗戶」（A1w.3）被測試機器人選中，砸窗受環境傷害共 13 點後死亡，沒有進到戰鬥；舊值 actions:57／ED3／clock:642／kills:5／taken:16／rounds:13／596816ef065af05c。其他 4 組（full-trio-s2、arena-*）不變，證明戰鬥引擎沒變 */
  'full-trio-s2':{status:'PASS',actions:114,result:'death',node:'ED7',clock:976,kills:17,taken:105,wounds:2,rounds:32,traceSha:'bc30e664214573bc'},/* v0.87.5 開戰前先按「繼續」（主人 2026-12-11 核准只換這一組的回合數 26→32；戰鬥程式沒改，其他欄位與動作軌跡都相同）：這一局有兩次「剛打完、警戒又引來一波」的連續戰鬥，舊算法把連續兩場算成一場，少算了第二場的前幾回合；新的「繼續」那一步讓兩場分開（6 場→8 場），數字比較準。 */ /* v0.86.1 旅館文字改寫二樓＋一樓（主人 2026-12-11 核准重記這一組；戰鬥程式沒改）：第 119 步一樓走廊 E1 多了新選項 E1.2「退回樓梯口，等它走遠再下來」，測試機器人從「選項 1 主動迎上去」變成選這個新選項，之後路線不同：原本 actions 120、走到 G2 動作用完（clock 912、kills 19、taken 112、rounds 30、traceSha 237fbaa17b62b093），現在死在 ED7。v0.86.0 只改文字的那一份（commit eaca7f6）和 v0.85.0 逐步相同；v0.86.1 和 v0.86.0 加選項的那一份（commit 375c688）數值相同 */
  'arena-inf-mix-s7':{status:'PASS',actions:13,result:'arena-victory',node:'A4',clock:20,kills:3,taken:11,wounds:1,rounds:7,traceSha:'07ce284b0507379f'},
  'arena-v025-s9':{status:'PASS',actions:4,result:'death',node:'OE11',clock:20,kills:2,taken:38,wounds:1,rounds:4,traceSha:'2e637dfa1f553e90'},/* v0.76.0 骰子與連擊規則（主人 2026-12-02 看過逐組說明後核可）：第 0 步兩連發鎖定快槍手、打死後第二發補在屍體上，之後兩次連發都鎖定孵化者（第 2 條），少了舊版轉打下一隻的那幾發，從打贏變全滅（連發打群敵變弱是預期的；醫院 OE11 的難度請主人實機留意，之後視情況另議平衡）。舊值：actions 12、arena-victory、kills 6、taken 39、rounds 12、1ef31a98f059d9d2 */
  'arena-acru-hum-s11':{status:'PASS',actions:13,result:'arena-victory',node:'CA1',clock:20,kills:5,taken:30,wounds:1,rounds:7,traceSha:'cc0b0c4d564a4df0'}/* v0.76.0 骰子與連擊規則（主人 2026-12-02 看過逐組說明後核可）：第 1 步隊長點射兩連擊一次擲完、一個面板（第 4 條，亂數順序改變）；第 7 步麥琪趁勝追擊四連擊鎖定狙擊手（第 2 條）。舊值：actions 10、taken 28、rounds 5、ddea9808034364c9（v0.73.1：含麥琪，趁勝追擊改四下） */
};

const CASES=[
  {id:'full-maggie-s3',seed:3,opt:{maxActions:120,policy:'tactical',builds:[{kind:'maggie'}]}},
  {id:'full-dar-s5',seed:5,opt:{maxActions:120,policy:'tactical',builds:[{kind:'dar'}]}},
  {id:'full-trio-s2',seed:2,opt:{maxActions:120,policy:'tactical',builds:[{kind:'maggie'},{kind:'liao'},{kind:'nurse'}]}},
  {id:'arena-inf-mix-s7',seed:7,opt:{maxActions:50,mode:'arena',policy:'tactical',builds:[{kind:'maggie'},{kind:'cook'}],arenaLv:'A',arenaNode:'A4',arenaSpec:{n:3,types:['infected','incubator','devourer']}}},
  {id:'arena-v025-s9',seed:9,opt:{maxActions:60,mode:'arena',policy:'tactical',builds:[{kind:'liao'},{kind:'guard'}],arenaLv:'O',arenaNode:'OE11',arenaSpec:{n:3,types:['predator','harvester','quickdraw']},arenaSetup:{items:{ammo9:15,med:2}}}},
  {id:'arena-acru-hum-s11',seed:11,opt:{maxActions:60,mode:'arena',policy:'tactical',builds:[{kind:'maggie'},{kind:'veteran'},{kind:'chem'}],arenaLv:'CA',arenaNode:'CA1',arenaSpec:{n:4,types:['acru_captain','acru_flamer','acru_sniper','arsonist']},arenaSetup:{items:{bolt:12,med:2}}}}
];

test('歸位等價鎖定：單人、小隊、三陣營與新敵人固定種子軌跡、回合、傷勢及時間與基準 100% 相同',async()=>{
  for(const c of CASES){
    const r=await simulate(c.seed,c.opt);
    // 保留原 GOLDEN：原本全部遊戲動作照舊逐項鎖定，新增閱讀收尾另驗，不能混成新的戰鬥基準。
    const reading=r.trace.filter(x=>x.reading);
    for(const x of reading)assert.deepEqual([x.phase,x.action],['gw','離開掉落物'],'只能標記純閱讀確認');
    const trace=r.trace.filter(x=>!x.reading).map((x,i)=>({...x,i}));
    assert.equal(r.actions,trace.length+reading.length,'每個原動作與閱讀確認都必須記錄');
    const traceSha=crypto.createHash('sha256').update(JSON.stringify(trace)).digest('hex').slice(0,16);
    const snap={
      status:r.status,actions:r.actions-reading.length,result:r.result,node:r.node,
      clock:r.metrics.clock,kills:r.metrics.kills,taken:r.metrics.damageTaken,
      wounds:r.metrics.woundsTotal,rounds:r.metrics.rounds,traceSha
    };
    assert.deepEqual(snap,GOLDEN[c.id],`情境 ${c.id} 行為偏離基準`);
  }
});

test('環境抵抗與訊息轉送：醫院地下室廢氣 RESIST_EFFECTS.exhaust、加氯室與 msgTo 行為完整保留',async()=>{
  const g=load();
  await g.run(`(async()=>{
    newRun([{kind:'maggie',pid:'p1',name:'甲'}],{diff:'normal'},'solo');
    G.lv='OB';G.node='OB1';G.flags={hgen:1,blackout:1};
    r2=()=>({a:5,s:5});
    await hspAir(30);
  })()`);
  assert.equal(g.run('RESIST_EFFECTS.exhaust.dc'),12);
  assert.equal(g.run('G.players[0].hp < G.players[0].max'),true,'廢氣抵抗失敗應正常扣血');

  await g.run(`(async()=>{
    G.lv='WP';G.node='WP3';G.flags={};
    const hp0=G.players[0].hp;
    r2=()=>({a:18,s:18});
    await chlorineExposure(30);
    globalThis.__dhp=hp0-G.players[0].hp;
  })()`);
  assert.ok(g.run('globalThis.__dhp >= 1'),'加氯室暴露與減輕判定正常運作');
});

test('模組職責對齊與零重複宣告：戰鬥與傷勢歸屬 engine_d_combat、敵人歸屬 engine_d_foes、全庫無重複頂層宣告',()=>{
  const a=analyzeRepo();
  const redeclared=[...a.symbolOwner.values()].filter(s=>s.redeclared.length);
  assert.deepEqual(redeclared,[],'不應再有任何重複頂層函式宣告');

  for(const sym of ['woundState','woundImpact','resistCheck','RESIST_EFFECTS','attack','tactic','charSkill','fightAct','execAct','evacuatePlayer','finishEvacuation','endFight']){
    assert.equal(a.symbolOwner.get(sym)?.file,'engine_d_combat.js',`${sym} 應位於 engine_d_combat.js`);
  }
  for(const sym of ['foeHit','foeAct','strike','qteHit','hzHit','HZMV','predAct','harvAct','qdAct','arsAct','ohAct','collectorAct','acruAct','command','foeVsFoe','kill','foeLoot']){
    assert.equal(a.symbolOwner.get(sym)?.file,'engine_d_foes.js',`${sym} 應位於 engine_d_foes.js`);
  }
  assert.equal(a.symbolOwner.get('woundState')?.file!=='engine_b.js',true);
});
