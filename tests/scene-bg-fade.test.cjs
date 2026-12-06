// v0.80.0（主人 2026-12-06 選 A）：場景背景換圖要有過渡。
// 目前的圖先淡出到暗底（transitionend，逾時保險）→ 完全淡出後才換 src（新圖解碼完）→ 淡入；沒有背景的場景也是淡出完才清掉。
// 淡出途中絕不換圖、不清圖；連續快速切換以最後一個為準；減少動態時直接到最後的樣子。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {load}=require('./helpers/game-vm.cjs');
const ROOT=path.join(__dirname,'..');
const tick=(ms=0)=>new Promise(r=>setTimeout(r,ms));
function setup(reduced=false){
 const g=load(path.join(ROOT,'index.html'));
 g.run(`globalThis.LOGB=[];globalThis.EL={cls:new Set(),L:[],classList:{add(c){EL.cls.add(c);LOGB.push('+'+c)},remove(c){if(EL.cls.has(c))LOGB.push('-'+c);EL.cls.delete(c)},contains(c){return EL.cls.has(c)}},
  addEventListener(t,f){if(t==='transitionend')EL.L.push(f)},removeEventListener(t,f){EL.L=EL.L.filter(x=>x!==f)},querySelector(){return IMG}};
  globalThis.IMG={_s:'',get src(){return this._s},set src(v){this._s=v;LOGB.push('src:'+v+(EL.cls.has('on')?'(可見)':''))},removeAttribute(){this._s='';LOGB.push('clear'+(EL.cls.has('on')?'(可見)':''))},decode:async()=>{}};
  globalThis.fireEnd=()=>{for(const f of EL.L.slice())f({target:EL,propertyName:'opacity'})};
  document.querySelector=s=>s==='#scbg'?EL:null;
  matchMedia=q=>({matches:${reduced}&&/reduce/.test(q)});
  ZC_ASSET_LOADER.image=async p=>({src:'blob:'+p});
  G={node:null,over:null};`);
 const go=async node=>{g.run(`G.node='${node}';sceneBgSync()`);await tick()};
 return {g,go,log:()=>JSON.parse(g.run('JSON.stringify(LOGB)')),reset:()=>g.run('LOGB.length=0'),end:async()=>{g.run('fireEnd()');await tick(5)},src:()=>g.run('IMG.src'),on:()=>g.run("EL.cls.has('on')")};
}
test('從暗底進 301：解碼完才設 src，再淡入',async()=>{
 const t=setup();await t.go('A2');await tick(5);
 assert.deepEqual(t.log(),['src:blob:img/bg_301.webp','+on']);await t.end();assert.equal(t.on(),true);
});
test('301 → 走廊：先淡出，淡出完成前 src 不動；淡出後才換圖、再淡入',async()=>{
 const t=setup();await t.go('A2');await tick(5);await t.end();t.reset();
 await t.go('AN');assert.deepEqual(t.log(),['-on'],'先只做淡出');
 await tick(50);assert.equal(t.src(),'blob:img/bg_301.webp','淡出途中不能換圖');
 await t.end();await tick(5);
 assert.deepEqual(t.log(),['-on','src:blob:img/bg_3f_corridor.webp','+on'],'換圖時畫面是暗底（沒有「可見」）');
});
test('沒有背景的場景：一樣先淡出完才清掉圖',async()=>{
 const t=setup();await t.go('AN');await tick(5);await t.end();t.reset();
 await t.go('A4b');await tick(50);assert.equal(t.src(),'blob:img/bg_3f_corridor.webp','淡出途中不能清圖');
 await t.end();assert.deepEqual(t.log(),['-on','clear']);assert.equal(t.on(),false);
});
test('連續快速切換：以最後一個目標為準，中間的圖不載入',async()=>{
 const t=setup();await t.go('A2');await tick(5);await t.end();t.reset();
 await t.go('AN');await t.go('AT1');await t.go('A6e');
 await t.end();await tick(5);
 const L=t.log();assert.ok(!L.some(x=>/corridor|barricade/.test(x)),'中間的圖不該出現：'+L.join(' '));
 assert.deepEqual(L,['-on','src:blob:img/bg_3f_stairs.webp','+on']);
 // 切走又切回同一張：淡出後直接淡回來，不重載
 t.reset();await t.go('AN');await t.go('A6e');await t.end();await tick(5);await t.end();
 assert.ok(!t.log().some(x=>x.startsWith('src:')),'回到同一張不用換 src：'+t.log().join(' '));assert.equal(t.on(),true);
});
test('沒有 transitionend 也不會卡住：約 0.7 秒保險後照樣換圖',async()=>{
 const t=setup();await t.go('A2');await tick(5);t.reset();
 await t.go('AN');await tick(300);assert.equal(t.src(),'blob:img/bg_301.webp');
 await tick(600);assert.deepEqual(t.log(),['-on','src:blob:img/bg_3f_corridor.webp','+on']);
});
test('減少動態：不等轉場，直接到最後的樣子；CSS 也關掉轉場',async()=>{
 const t=setup(true);await t.go('A2');await tick(5);await t.go('AN');await tick(10);
 assert.equal(t.src(),'blob:img/bg_3f_corridor.webp');assert.equal(t.on(),true);
 await t.go('A4b');await tick(10);assert.equal(t.src(),'');assert.equal(t.on(),false);
 const html=fs.readFileSync(path.join(ROOT,'src/head.html'),'utf8');
 assert.match(html,/@media \(prefers-reduced-motion: reduce\)\{#scbg\{transition:none\}\}/);
 assert.match(html,/#scbg\{[^}]*transition:opacity \.6s/);
});
