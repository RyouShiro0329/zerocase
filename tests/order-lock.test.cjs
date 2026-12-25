// 依資料表順序在跑的遊戲行為：鎖住目前的順序（Claude 2026-12-01，主人要求；這次不改行為）
// 下面四項的結果取決於資料表的先後。整理補丁、搬檔案、分檔時，表內順序可能跟著變（內容快照把 N、LV、ROUTE、END 的表內順序列為「允許的差異」），
// 所以另外在這裡把順序寫死；改了就會失敗。真的要改順序（會改變遊戲行為），要先問主人，再更新這裡並在 PR 寫原因。
//  1. 妲爾「靈界的橋樑」指路：restNodes() 照 N 的順序列出休息點，同一個地點有好幾個去過的休息點時挑第一個。【依 N 的表內順序】
//  2. 選擇卡牌庫 dkList：照 N 的順序把有 deck 的牌分進各牌庫，抽牌時依這個順序配權重抽。【依 N 的表內順序】（共 8 個：A、B、E、G、C、D、R、O）
//  3. 隨機事件候選 evCands：照 EVPOOL 的順序篩選，再用亂數抽。（EVPOOL 順序在快照裡不是允許差異，這裡再鎖一次）
//  4. 撿材料：Object.keys(ITEMS) 篩出材料，天賦「拾荒者」從前 6 種挑、探索主動技能「搜索」從整份清單用亂數挑（都依清單的先後）。
//     ITEMS 由 items.js 定義，story_infra.js 另外加了 gloves、diesel、tapraw（排在最後）。
// LV、ROUTE、END 目前沒有任何遊戲行為依表內順序在跑（buildRoute 只建對照表、merchOk 只收集合）。
const test=require('node:test'),assert=require('node:assert');
const {load}=require('./helpers/game-vm.cjs');

const REST=['H2','K2','M2t','Z2','Z4','Y0','YD2','OE12n','L1','S2','T0'];
const DECKS={
  'A':['A3','A4','A3x','A3c','A4d','A4e','A6b','AD1','AD2','AD3','AD4','AD5','AD6','AD7','AD8','AE1','AE2','AE3','AE4','AE5','AW1','AW2','AW3','AW4','AM1','AM2','AM3','AM4','AM5','AM6','AT1','AT2','AT3','AT4','AT5'],
  /* 'hotel'（旅館通用牌 HG1～HG4）：技術債第 4 步（主人 2026-12-01 定案）刪掉了，這一行因為刪除才拿掉；其餘牌庫的順序沒變 */
  'B':['BD1','BD2','BD3','BD4','BD5','BD6'],
  'E':['ED1','ED2','ED3','ED4','ED5','ED6','ED7','ED8','ED9','ED10'],
  'G':['GD1','GD2','GD3','GD4','PD1','PD2','PD3','PD4'],
  'C':['CD1','CD2','CD3','CD4','CD5'],
  'D':['DD1','DD2','DD3','DD4','DD5'],
  'R':['RD1','RD2'],
  /* 醫院 PR 1（2026-12-15）：急診的牌庫，新加的一個牌庫 */
  'O':['OD1','OD2','OD3','OD4','OD5','OD6','OD7','OD8','OD9'],
  'OS':['OSD1','OSD2','OSD3','OSD4','OSD5','OSD6','OSD7','OSD8','OSD9','OSD10','OSD11','OSD12'],/* 醫院 PR 2（2026-12-15）：二樓牌庫 */
  'OT':['OTD1','OTD2','OTD3','OTD4','OTD5','OTD6','OTD7','OTD8','OTD9','OTD10','OTD11','OTD12'],/* 醫院 PR 3（2026-12-17）：三樓牌庫 */
  'OF':['OFD1','OFD2','OFD3','OFD4','OFD5','OFD6','OFD7','OFD8','OFD9','OFD10','OFD11','OFD12','OFD13','OFD14','OFD15','OFD16','OFD17','OFD18','OFD19','OFD20','OFD21','OFD22']/* 醫院 PR 4（2026-12-25）：四樓牌庫（1～7 共用、8～14 有病人時、15～22 搬空後） */,
  'OB':['OBD1','OBD2','OBD3','OBD4','OBD5','OBD6','OBD7','OBD8','OBD9','OBD10','OBD11','OBD12','OBD13','OBD14','OBD15','OBD16','OBD17','OBD18','OBD19','OBD20','OBD21','OBD22']/* 醫院 PR 5（2026-12-25）：地下室牌庫（1～7 共用、8～14 停電前後、15～22 A.C.R.U. 期） */,
  /* 街區 PR 1（2026-12-25）：前街、十字路口的牌庫；報攤 J2s、熱狗餐車 V1s 從搜索點改成牌庫的一張卡 */
  'J':['J2s','JD1','JD2','JD3','JD4','JD5','JD6','JD7'],
  'V':['V1s','VD1','VD2','VD3'],
  /* 街區 PR 2（2026-12-25）：後巷、便利商店的牌庫；披薩店後門 K1s 從搜索點改成牌庫的一張卡 */
  'K':['K1s','KD1','KD2','KD3','KD4','KD5'],
  'M':['MD1','MD2','MD3','MD4','MD5'],
  /* 街區 PR 3（2026-12-26）：封鎖線、地鐵站改成情境探索，多了兩個牌庫（原本的補給棧板在牌庫裡） */
  'Q':['Q2s','QD1','QD2','QD3','QD4','QD5','QD6'],
  'U':['UD1','UD2','UD3','UD4','UD5','UD6']
};
// 技術債第 4 步刪除 PR（二）（主人 2026-12-01 定案）：因為刪掉第一章 36 張旅館事件（lights～roomservice、c_*、d_*、f_*、h_*、g_*、p_*）才改這份清單，
// 只拿掉那 36 個，剩下 48 個的先後順序和原本一模一樣（原本 84 個的順序見 git 歷史、docs/archive/hotel-events-ch1.md）。
const EVPOOL_IDS=[
  'scooter','drone','pack','atm','shrine','looters','rain','phonebooth','trader1','trader2',
  'raid1','raid2','shadow1','acru1','acru2','water1','yh1a','yh1b','yh1c','yh1d','yh1e','yh2a','yh2b','yh2c',
  'yh2d','yh2e','yh3a','yh3b','yh3c','yh3d','yh3e','yh4a','yh4b','yh4c','bmrumor','sj_hydrant',
  'sj_mannequin','sk_dumpster','sk_ladder','sm_van','sm_ding','sq_speaker','sq_crate','su_flood','su_rats','su_vending','sv_ambulance','sv_sign'
];
const MATS=['cloth','tape','rope','nails','pvc','pipe','glass','bottle','sock','coin','blade','tableleg','board','mop','hanger','tourniquet','chopsticks','hairspray','magazine','battery','fuel','gloves','diesel'];

let g;const run=s=>{g=g||load();return JSON.parse(g.run('JSON.stringify('+s+')'))};

test('妲爾指路的休息點順序（依 N 的表內順序）',()=>{
 assert.deepEqual(run('restNodes()'),REST,'休息點的先後變了：妲爾在同一個地點會指向不同的休息點');
});
test('選擇卡各牌庫的牌順序（依 N 的表內順序）',()=>{
 const now=run('Object.fromEntries([...new Set(Object.keys(N).map(k=>N[k].deck).filter(Boolean))].map(d=>[d,dkList(d)]))');
 assert.deepEqual(Object.keys(now).sort(),Object.keys(DECKS).sort(),'牌庫的種類變了');
 for(const d of Object.keys(DECKS))assert.deepEqual(now[d],DECKS[d],'牌庫 '+d+' 的順序變了：同一個種子會抽到不同的牌');
});
test('隨機事件 EVPOOL 的順序',()=>{
 assert.deepEqual(run('EVPOOL.map(e=>e.id)'),EVPOOL_IDS,'EVPOOL 的順序變了：同一個種子會抽到不同的事件');
});
test('撿材料的材料順序',()=>{
 assert.deepEqual(run("Object.keys(ITEMS).filter(k=>ITEMS[k].t==='mat'&&!['deadlight','sewing','fuse'].includes(k))"),MATS,'材料的先後變了：撿材料會撿到不同的東西');
});
test('檢查抓得到：把 N 裡的一張牌、一個休息點搬到最後，順序檢查會失敗',()=>{
 const h=load();
 h.run("(()=>{const move=id=>{const v=N[id];delete N[id];N[id]=v};move('"+DECKS.A[0]+"');move('"+REST[0]+"');DKL=null;RESTN=null})()");
 const r=JSON.parse(h.run("JSON.stringify({a:dkList('A'),rest:restNodes()})"));
 assert.notDeepEqual(r.a,DECKS.A);assert.notDeepEqual(r.rest,REST);
});
