// v0.77.0 場景背景與半透明面板（主人 2026-12-05 選 A＋C）：
// A：場景背景用對照表，301 號房 10 個場景是第一筆；圖只在走進 301 才載入，不進開局必載清單。
// C：敘述與選項面板（.panel）全遊戲半透明，沒有背景的場景也一樣。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {load}=require('./helpers/game-vm.cjs');
const ROOT=path.join(__dirname,'..');
const g=load(path.join(ROOT,'index.html'));
const J=e=>JSON.parse(g.run('JSON.stringify('+e+')'));

test('301 號房的 10 個場景都對到 301 背景（B1、E1 沒有背景）', ()=>{
  const room=J("Object.keys(N).filter(k=>N[k].L==='A'&&N[k].op).sort()");
  assert.deepEqual(room,['A1','A1d','A1m','A1w','A1z','A2','AO2','AO3','AO4','AO5']);
  assert.deepEqual(J('HZBAN.slice().sort()'),room,'和 301 不出通用意外的清單一致');
  for(const k of room)assert.equal(g.run(`sceneBgOf('${k}')`),'img/bg_301.webp',k);
  for(const k of ['B1','E1'])assert.equal(g.run(`sceneBgOf('${k}')`),'',k+' 不該有背景');
});

// v0.79.0：主人明確新增三樓其餘 4 張背景，原測試寫死「AN／A3／A6 無背景」「SCENE_BG 只有一筆」，依新決定改為驗證 5 張對照。
const BG3F={
  'img/bg_301.webp':['A1','A1w','A1m','A1d','A1z','A2','AO2','AO3','AO4','AO5'],
  'img/bg_3f_corridor.webp':['AN','A3','A3c','A4','A4d','A4e','A4f','A6d','AU','AUl','AD1','AD2','AD3','AD4','AD5','AD6','AD7','AD8','AE2','AE3','AE4','AE5','AW1','AW2','AW4','AM1','AM3','AM4','AM5','AM6','AT5'],
  'img/bg_3f_barricade.webp':['AT1'],
  'img/bg_3f_exit.webp':['A6','A6b'],
  'img/bg_3f_stairs.webp':['A6e']
};
const NOBG=['A4b','A4c','A4h','AUe','AUs','A3x','AE1','AM2','AW3','AT2','AT3','AT4','AQ'];

test('三樓 5 張背景的對照正確，每個節點都存在、只對到一張', ()=>{
  assert.deepEqual(J('Object.keys(SCENE_BG)'),Object.keys(BG3F));
  const seen={};
  for(const [p,list] of Object.entries(BG3F)){
    for(const k of list){
      assert.ok(J(`!!N['${k}']`),k+' 節點要存在');
      assert.equal(g.run(`sceneBgOf('${k}')`),p,k);
      assert.ok(!seen[k],k+' 重複列在 '+seen[k]+' 與 '+p);seen[k]=p;
    }
  }
  for(const k of NOBG){assert.ok(J(`!!N['${k}']`),k+' 節點要存在');assert.equal(g.run(`sceneBgOf('${k}')`),'',k+' 是獨立小空間，維持暗底');}
  for(const k of ['B1','E1'])assert.equal(g.run(`sceneBgOf('${k}')`),'',k+' 不該有背景');
});

test('5 張背景圖都在素材清單裡、不在開局必載清單', ()=>{
  const m=JSON.parse(fs.readFileSync(path.join(ROOT,'assets-manifest.json'),'utf8'));
  for(const p of Object.keys(BG3F)){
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
