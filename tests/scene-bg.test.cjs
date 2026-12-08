// v0.77.0 場景背景與半透明面板（主人 2026-12-05 選 A＋C）：
// A：場景背景用對照表，301 號房 10 個場景是第一筆；圖只在走進 301 才載入，不進開局必載清單。
// C：敘述與選項面板（.panel）全遊戲半透明，沒有背景的場景也一樣。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {load}=require('./helpers/game-vm.cjs');
const ROOT=path.join(__dirname,'..');
const g=load(path.join(ROOT,'index.html'));
const J=e=>JSON.parse(g.run('JSON.stringify('+e+')'));

// v0.81.0：主人明確新增二樓 9 張背景，B1 改有背景（保全走廊），這裡只留 E1 驗證暗底；B1 的對照在下面二樓的測試驗證。
test('301 號房的 10 個場景都對到 301 背景（E1 沒有背景）', ()=>{
  const room=J("Object.keys(N).filter(k=>N[k].L==='A'&&N[k].op).sort()");
  assert.deepEqual(room,['A1','A1d','A1m','A1w','A1z','A2','AO2','AO3','AO4','AO5']);
  assert.deepEqual(J('HZBAN.slice().sort()'),room,'和 301 不出通用意外的清單一致');
  for(const k of room)assert.equal(g.run(`sceneBgOf('${k}')`),'img/bg_301.webp',k);
  assert.equal(g.run(`sceneBgOf('E1')`),'','E1 不該有背景');
});

// v0.79.0：主人明確新增三樓其餘 4 張背景，原測試寫死「AN／A3／A6 無背景」「SCENE_BG 只有一筆」，依新決定改為驗證 5 張對照。
const BG3F={
  'img/bg_301.webp':['A1','A1w','A1m','A1d','A1z','A2','AO2','AO3','AO4','AO5'],
  'img/bg_3f_corridor.webp':['AN','A3','A3c','A4','A4d','A4e','A4f','A6d','AU','AUl','AD1','AD2','AD3','AD4','AD5','AD6','AD7','AD8','AE2','AE3','AE4','AE5','AW1','AW2','AW4','AM1','AM3','AM4','AM5','AM6','AT5'],
  'img/bg_3f_barricade.webp':['AT1'],
  'img/bg_3f_exit.webp':['A6','A6b'],
  'img/bg_3f_stairs.webp':['A6e']
};
// v0.81.0：主人 2026-12-07 新增旅館二樓 9 張背景（逐張審核定案），BXQ（二樓・繼續翻）維持暗底。
const BG2F={
  'img/bg_2f_corridor_guard.webp':['B1','B2','B1w'],
  'img/bg_2f_corridor_mid.webp':['BXN','BD1','BD2','BD6'],
  'img/bg_2f_security.webp':['B2p'],
  'img/bg_2f_maple.webp':['B2m'],
  'img/bg_2f_cloakroom.webp':['BD3'],
  'img/bg_2f_bridal_door.webp':['BD5'],
  'img/bg_2f_banquet.webp':['B2x','B2w','BD4'],
  'img/bg_2f_bar.webp':['B2b'],
  'img/bg_2f_exit.webp':['B4']
};
const ALLBG={...BG3F,...BG2F};
const NOBG=['A4b','A4c','A4h','AUe','AUs','A3x','AE1','AM2','AW3','AT2','AT3','AT4'];/* v0.84.0 繼續翻卡 AQ、BXQ 刪掉了（主人 2026-12-09 定案），從清單拿掉 */

test('三樓 5 張＋二樓 9 張背景的對照正確，每個節點都存在、只對到一張', ()=>{
  assert.deepEqual(J('Object.keys(SCENE_BG)'),Object.keys(ALLBG));
  const seen={};
  for(const [p,list] of Object.entries(ALLBG)){
    for(const k of list){
      assert.ok(J(`!!N['${k}']`),k+' 節點要存在');
      assert.equal(g.run(`sceneBgOf('${k}')`),p,k);
      assert.ok(!seen[k],k+' 重複列在 '+seen[k]+' 與 '+p);seen[k]=p;
    }
  }
  for(const k of NOBG){assert.ok(J(`!!N['${k}']`),k+' 節點要存在');assert.equal(g.run(`sceneBgOf('${k}')`),'',k+' 是獨立小空間，維持暗底');}
  for(const k of ['E1'])assert.equal(g.run(`sceneBgOf('${k}')`),'',k+' 不該有背景');
});

test('二樓 16 個節點都有背景（v0.84.0 繼續翻卡 BXQ 刪掉了）', ()=>{
  const floor=J("Object.keys(N).filter(k=>N[k].L==='B').sort()");
  const mapped=Object.values(BG2F).flat().sort();
  assert.deepEqual(floor,mapped);
  assert.ok(!floor.includes('BXQ'));
});

test('14 張背景圖都在素材清單裡、不在開局必載清單', ()=>{
  const m=JSON.parse(fs.readFileSync(path.join(ROOT,'assets-manifest.json'),'utf8'));
  for(const p of Object.keys(ALLBG)){
    const a=m.assets.find(x=>x.url===p);
    assert.ok(a,'素材清單要有 '+p);
    assert.equal(a.priority,2,p);assert.equal(a.required,false,p);
    assert.ok(fs.existsSync(path.join(ROOT,p)),p+' 檔案要存在');
  }
});

test('文字面板全遊戲半透明，背景層在 #app 底下', ()=>{
  const html=fs.readFileSync(path.join(ROOT,'src/head.html'),'utf8');
  const m=html.match(/^\.panel\{background:linear-gradient\(145deg,rgba\([\d,]+,(\.\d+)\),rgba\([\d,]+,(\.\d+)\)\)/m);
  assert.ok(m,'找得到 .panel 背景');
  for(const a of [+m[1],+m[2]])assert.ok(a>=.65&&a<=.8,'不透明度 '+a);
  assert.ok(html.indexOf('<div id="scbg"')>0&&html.indexOf('<div id="scbg"')<html.indexOf('<div id="app">'));
});
