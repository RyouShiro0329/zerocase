// v0.77.0 場景背景與半透明面板（主人 2026-12-05 選 A＋C）：
// A：場景背景用對照表，301 號房 10 個場景是第一筆；圖只在走進 301 才載入，不進開局必載清單。
// C：敘述與選項面板（.panel）全遊戲半透明，沒有背景的場景也一樣。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {load}=require('./helpers/game-vm.cjs');
const ROOT=path.join(__dirname,'..');
const g=load(path.join(ROOT,'index.html'));
const J=e=>JSON.parse(g.run('JSON.stringify('+e+')'));

test('301 號房的 10 個場景都對到同一張背景，走出房門就沒有', ()=>{
  const room=J("Object.keys(N).filter(k=>N[k].L==='A'&&N[k].op).sort()");
  assert.deepEqual(room,['A1','A1d','A1m','A1w','A1z','A2','AO2','AO3','AO4','AO5']);
  assert.deepEqual(J('HZBAN.slice().sort()'),room,'和 301 不出通用意外的清單一致');
  for(const k of room)assert.equal(g.run(`sceneBgOf('${k}')`),'img/bg_301.webp',k);
  for(const k of ['AN','A3','A6','B1','E1'])assert.equal(g.run(`sceneBgOf('${k}')`),'',k+' 不該有背景');
  assert.deepEqual(J('Object.keys(SCENE_BG)'),['img/bg_301.webp']);
});

test('背景圖在素材清單裡、不在開局必載清單', ()=>{
  const m=JSON.parse(fs.readFileSync(path.join(ROOT,'assets-manifest.json'),'utf8'));
  const a=m.assets.find(x=>x.url==='img/bg_301.webp');
  assert.ok(a,'素材清單要有 img/bg_301.webp');
  assert.equal(a.priority,2);assert.equal(a.required,false);
});

test('文字面板全遊戲半透明，背景層在 #app 底下', ()=>{
  const html=fs.readFileSync(path.join(ROOT,'src/head.html'),'utf8');
  const m=html.match(/^\.panel\{background:linear-gradient\(145deg,rgba\([\d,]+,(\.\d+)\),rgba\([\d,]+,(\.\d+)\)\)/m);
  assert.ok(m,'找得到 .panel 背景');
  for(const a of [+m[1],+m[2]])assert.ok(a>=.65&&a<=.8,'不透明度 '+a);
  assert.ok(html.indexOf('<div id="scbg"')>0&&html.indexOf('<div id="scbg"')<html.indexOf('<div id="app">'));
});
