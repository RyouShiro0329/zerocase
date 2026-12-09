// 打字效果（主人 2026-12-09 定案，docs/DESIGN.md「打字效果」；Claude 專案 zerocase/PROPOSAL_HOTEL_TEXT.md 第七節 A）
// 1. 「完整」一次打一個字，一個字 TYPE_FULL_MS（約一秒 45 字）；「快速」照舊（一個字 8×速度 ms）。
// 2. 玩家點一下（skipOne）只補完正在打的這一段，下一段照常一個字一個字打。
// 3. 戰鬥瞬間 QTE 用的 skipType 照舊全部補完。
// 4. 換段落的過場（xpGen 的 segIn／segt）用打的，不再直接出現；點紀錄區、空白鍵、Enter 只在正在打字時才跳過。
// 反向檢查（改回一次兩個字、點一下改回 skipType、過場改回 instant，這裡都要失敗）記在 PR 與 更新說明.txt。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {load,ROOT}=require('./helpers/game-vm.cjs');

// 假的段落元素：記下每次打出來的字數
function para(onLen){const p={style:{},steps:[],_t:'',_h:''};
 Object.defineProperty(p,'textContent',{get(){return this._t},set(v){this._t=v;this.steps.push(v.length);if(onLen)onLen(v.length)}});
 Object.defineProperty(p,'innerHTML',{get(){return this._h},set(v){this._h=v}});return p}
function game(){const g=load();
 // typeInto 用暫存的 div 把 html 轉成純文字；假 DOM 沒有解析，這裡補上最簡單的去標籤
 g.run(`document.createElement=()=>{const o={};Object.defineProperty(o,'innerHTML',{set(v){o.textContent=String(v).replace(/<[^>]*>/g,'')}});return o};scrollLog=()=>{};FAST=0;UI.spd=1;skipType=false;skipOne=false;`);
 return g}

test('完整：一次打一個字，一個字約 22 毫秒（一秒約 45 字）；快速照舊',async()=>{
 const g=game();g.c.__p=para();
 await g.run(`typeInto(__p,'一樓沒有燈，<b>連緊急照明</b>都沒有。')`);
 const p=g.c.__p,n='一樓沒有燈，連緊急照明都沒有。'.length;
 assert.deepEqual(p.steps,Array.from({length:n},(_,i)=>i+1),'每一步多一個字');
 assert.equal(p.innerHTML,'一樓沒有燈，<b>連緊急照明</b>都沒有。','打完換回原本的 html');
 assert.equal(g.run('typeDelay()'),22);assert.equal(g.run('TYPE_FULL_MS'),22);
 const cps=1000/g.run('TYPE_FULL_MS');assert.ok(cps>=40&&cps<=50,'一秒 40～50 字：'+cps);
 g.run('UI.spd=.55');assert.ok(Math.abs(g.run('typeDelay()')-4.4)<1e-9,'快速照舊：8×0.55');
 assert.equal(g.run('typingNow'),0);
});

test('點一下只跳過正在打的這一段，下一段照常打',async()=>{
 const g=game();
 g.c.__a=para(len=>{if(len===3)g.run('skipOne=true')});g.c.__b=para();
 await g.run(`(async()=>{await typeInto(__a,'第一段文字比較長一點。');await typeInto(__b,'第二段照常打字。')})()`);
 const a=g.c.__a,b=g.c.__b;
 assert.deepEqual(a.steps,[1,2,3],'第一段點了之後就停止逐字');
 assert.equal(a.innerHTML,'第一段文字比較長一點。','第一段直接補完');
 assert.deepEqual(b.steps,Array.from({length:'第二段照常打字。'.length},(_,i)=>i+1),'第二段照常一個字一個字打');
 assert.equal(g.run('skipOne'),false);assert.equal(g.run('typingNow'),0);
});

test('戰鬥瞬間 QTE 的 skipType 照舊全部補完',async()=>{
 const g=game();
 g.c.__a=para(len=>{if(len===2)g.run('skipType=true')});g.c.__b=para();
 await g.run(`(async()=>{await typeInto(__a,'第一段文字。');await typeInto(__b,'第二段也直接補完。')})()`);
 assert.deepEqual(g.c.__a.steps,[1,2]);assert.deepEqual(g.c.__b.steps,[],'第二段沒有逐字');
 assert.equal(g.c.__b.innerHTML,'第二段也直接補完。');
});

test('過場文字用打的；點紀錄區、空白鍵、Enter 只在打字中才跳過一段',()=>{
 const g=game();
 const xp=g.run('xpGen.toString()');
 assert.ok(/if\(s\)out\(s,''\);continue\}/.test(xp),'xpGen 的過場用打的');
 assert.ok(!/out\(s,'',true\)/.test(xp),'過場不再直接出現');
 const ui=fs.readFileSync(path.join(ROOT,'src/ui_panels.js'),'utf8');
 assert.ok(ui.includes("$('#logp').addEventListener('click',()=>{if(typingNow)skipOne=true})"),'點紀錄區只跳過正在打的這一段');
 assert.ok(ui.includes("if(e.key===' '||e.key==='Enter'){if(G.busy){if(typingNow)skipOne=true;e.preventDefault()}return}"),'空白鍵、Enter 同上');
 assert.ok(!/addEventListener\('click',\(\)=>\{skipType=true\}\)/.test(ui),'不再一點就全部跳過');
});
