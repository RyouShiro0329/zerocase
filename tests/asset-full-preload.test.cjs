// v0.80.0（主人 2026-12-06：「統一就先載好」）：第一次開啟把遊戲實際用到的素材全部載好再進遊戲。
// 素材清單（assets-manifest.json）的 priority／required 不變；這裡驗證「進場前要做完的事」：
//   全部音效（音效開著就解碼）、全部背景（v0.81.0 起 14 張）（下載並解碼）、其餘圖片／特效／字型／備用格式 mp3（下載進快取）、配樂只預先緩衝不擋進場；
//   網路慢：核心好了 6 秒後可以按「先進遊戲」；入口最多等 25 秒，核心好了就自動進、其餘背景繼續；核心沒好或失敗照原本停下來讓玩家選重試／繼續。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {game}=require('./helpers/audio-game.cjs');
const ROOT=path.join(__dirname,'..');
const M=JSON.parse(fs.readFileSync(path.join(ROOT,'assets-manifest.json'),'utf8')).assets;
const ALT=/^sfx\/(genloop|rain_[a-z_]+)\.mp3$/;
function setup(){const g=game();g.run(`UI.bgm=0;globalThis.URL={createObjectURL:()=>'blob:x',revokeObjectURL(){}};globalThis.Blob=class{};globalThis.Image=class{set src(v){this._s=v;if(v)setTimeout(()=>this.onload&&this.onload(),0)}get src(){return this._s}decode(){return Promise.resolve()}get naturalWidth(){return 4}get naturalHeight(){return 4}}`);return g}
const tasks=(g,snd=1)=>JSON.parse(g.run(`UI.snd=${snd};JSON.stringify(ZC_ASSET_LOADER.fullTasks().map(t=>({id:t.id,kind:t.kind,size:t.size,soft:!!t.soft})))`));
const urlOf=id=>id.replace(/^(image|font|file):/,'');
// 遊戲 VM 的計時器是 unref 的：等遊戲內的 Promise 時用一個正常計時器撐住事件迴圈，否則 node:test 會判「事件迴圈已結束」而中斷
async function hold(pr){const t=setInterval(()=>{},20);try{return await pr}finally{clearInterval(t)}}

// v0.82.0（主人 2026-12-07 定案 T-014 素材記憶體預算，取代 v0.80.0「全部解碼」）：仍然全部下載，但進場前只解碼常駐短音效；
//   長音效與場景背景改成只下載進快取，走到附近才照預載範圍解碼（tests/asset-memory.test.cjs 檢查）。下面兩處斷言照新決定改寫，原文見 PR 說明。
test('全部預載清單：涵蓋素材清單裡每一個遊戲會用到的檔案（配樂串流除外），短音效要解碼、長音效與背景只下載、備用格式只下載',()=>{
 const g=setup();const T=tasks(g);
 const sounds=JSON.parse(g.run("JSON.stringify([...SFILES,'crossbowshot'].map(n=>n))"));
 const soundFiles=new Set(JSON.parse(g.run(`JSON.stringify(${JSON.stringify(sounds)}.map(n=>(['crossbowshot','ng','fumble','miss'].includes(n)?'sfx/'+n+'.wav':(n==='genloop'||n.startsWith('rain_')?'sfx/'+n+'.ogg':'sfx/'+n+'.mp3'))))`)));
 const covered=new Set([...T.filter(t=>t.kind!=='sound').map(t=>urlOf(t.id)),...soundFiles]);
 const want=M.filter(f=>f.type!=='media').map(f=>f.url);
 const missing=want.filter(u=>!covered.has(u));assert.deepEqual(missing,[],'沒有排進預載：'+missing.join(','));
 const isShort=JSON.parse(g.run(`JSON.stringify(${JSON.stringify(sounds)}.map(n=>ZC_ASSET_LOADER.isShort(n)))`));
 assert.ok(isShort.filter(Boolean).length>=60&&isShort.filter(x=>!x).length>=8,'短音效、長音效都有');
 sounds.forEach((n,i)=>{if(isShort[i])assert.ok(T.some(t=>t.id==='sound:'+n&&t.kind==='sound'),n+' 短音效開著要解碼');else assert.ok(!T.some(t=>t.id==='sound:'+n),n+' 長音效進場前不解碼（只下載）')});
 const bgs=M.filter(f=>/^img\/bg_/.test(f.url));assert.equal(bgs.length,14,'v0.81.0 主人新增二樓 9 張背景：三樓 5 張＋二樓 9 張');
 for(const f of bgs)assert.ok(T.some(t=>t.id==='file:'+f.url&&t.kind==='file')&&!T.some(t=>t.id==='image:'+f.url),f.url+' 背景進場前只下載進快取、不解碼');
 for(const f of M.filter(f=>ALT.test(f.url)))assert.ok(T.some(t=>t.id==='file:'+f.url&&t.kind==='file'),f.url+' 備用格式只下載進快取、不解碼（第二次開啟不再連網抓）');
 for(const f of M.filter(f=>f.type==='font'))assert.ok(T.some(t=>t.id==='file:'+f.url&&t.size===0),f.url+' 字型檔也存進快取（大小不重複算）');
 assert.deepEqual(T.filter(t=>t.kind==='image'),[],'進場前不解碼任何圖片（核心圖片另外由 needed() 處理），其餘都只下載進快取');
 const total=T.reduce((a,t)=>a+t.size,0);assert.ok(total>10*1048576&&total<30*1048576,'總量合理：'+total);
});
test('音效關閉時只下載不解碼；素材清單 priority／required 沒有因為全部預載而改變',()=>{
 const g=setup();const T=tasks(g,0);
 assert.ok(!T.some(t=>t.kind==='sound'),'音效關閉不解碼');
 assert.ok(T.some(t=>t.id==='file:sfx/thud.mp3'),'仍然下載進快取，之後打開音效不用再等網路');
 for(const f of M){if(f.type==='font')assert.equal(f.required,true);else assert.equal(f.required,false,f.url)}
 for(const f of M.filter(f=>/^img\/(bg_|item\/)/.test(f.url)))assert.equal(f.priority,2,f.url);
});
test('預載完成：進度從 0 走到全部，位元組數對得上，回報 ok',async()=>{
 const g=setup();g.run('UI.snd=1;audio();globalThis.PR=[]');
 const r=JSON.parse(await hold(g.run('ZC_ASSET_LOADER.foreground(p=>PR.push(p)).then(x=>JSON.stringify(x))')));
 const PR=JSON.parse(g.run('JSON.stringify(PR)'));const last=PR[PR.length-1];
 assert.equal(r.ok,true,'失敗：'+JSON.stringify(r.failed));assert.equal(r.skipped,false);
 assert.equal(last.done,last.total);assert.equal(last.bytes,last.totalBytes);assert.ok(last.coreReady);
 assert.ok(PR[0].bytes<=last.bytes);
 const decoded=JSON.parse(g.run("JSON.stringify(Object.keys(BUF))"));assert.ok(decoded.includes('mimpact')&&decoded.includes('thud')&&decoded.includes('radiostatic'),'短音效都解碼了');assert.ok(!decoded.includes('rain_outdoor_loop')&&!decoded.includes('genloop'),'長音效進場時不解碼');
});
test('網路很慢：核心好了以後可以先進遊戲（skip），回報 skipped 且可以安全繼續',async()=>{
 const g=setup();g.run(`UI.snd=1;audio();const F=fetch;fetch=async u=>{if(/bg_/.test(u))return new Promise(()=>{});return F(u)}`);
 g.run("globalThis.PR=[];globalThis.RES=null;ZC_ASSET_LOADER.foreground(p=>PR.push(p)).then(x=>RES=x)");
 for(let i=0;i<60&&!g.run('PR.length&&PR[PR.length-1].coreReady');i++)await new Promise(r=>setTimeout(r,50));
 assert.ok(g.run('PR[PR.length-1].coreReady'),'核心素材先好');assert.equal(g.run('RES'),null,'背景還沒好，不會自己結束');
 g.run('ZC_ASSET_LOADER.skip()');for(let i=0;i<40&&!g.run('RES');i++)await new Promise(r=>setTimeout(r,50));
 const r=JSON.parse(g.run('JSON.stringify(RES)'));assert.equal(r.skipped,true);assert.equal(r.safe,true);assert.equal(r.ok,false);
});
test('入口最多等 25 秒：核心好了但背景還沒好 → 自動進遊戲（auto），其餘交給背景繼續下載',async()=>{
 const g=setup();g.run(`UI.snd=1;audio();ZC_ASSET_LOADER.policy.foreground=1500;const F=fetch;fetch=async u=>{if(/bg_/.test(u))return new Promise(()=>{});return F(u)}`);
 const r=JSON.parse(await hold(g.run('ZC_ASSET_LOADER.foreground(()=>{}).then(x=>JSON.stringify(x))')));
 assert.equal(r.ok,false);assert.equal(r.auto,true);assert.equal(r.safe,true);assert.equal(r.skipped,false);
 assert.ok(r.failed.length&&r.failed.some(id=>/bg_/.test(id)),'背景還沒好');
 assert.ok(r.failed.every(id=>/^(file:|image:img\/bg_)/.test(id)),'沒好的都是非核心（背景或只下載進快取的檔案）：'+r.failed.filter(id=>!/^(file:|image:img\/bg_)/.test(id)).join(','));
});
test('原本的限制沒有變：入口上限仍是 25 秒；核心完全沒進度 → 停下來出現重試（不會自動進遊戲、不會卡死）',async()=>{
 const g0=setup();assert.equal(g0.run('ZC_ASSET_LOADER.policy.foreground'),25000);
 const g=setup();g.run(`UI.snd=1;audio();ZC_ASSET_LOADER.policy.foreground=400;ZC_ASSET_LOADER.policy.timeout=300;fetch=async()=>new Promise(()=>{})`);
 const t0=Date.now();const r=JSON.parse(await hold(g.run('ZC_ASSET_LOADER.foreground(()=>{}).then(x=>JSON.stringify(x))')));
 assert.equal(r.ok,false);assert.equal(r.auto,false);assert.ok(r.failed.length>0);assert.ok(Date.now()-t0<15000,'有停下來');
});
test('必要素材失敗：照原本立刻停下來（不等 25 秒），不自動進遊戲',async()=>{
 const g=setup();g.run(`UI.snd=1;audio();ZC_ASSET_LOADER.policy.attempts=1;fetch=async u=>{if(/font|woff2/.test(u))return {ok:false,status:503,headers:{get:()=>null},blob:async()=>({size:0,type:''}),arrayBuffer:async()=>new ArrayBuffer(0)};return new Promise(()=>{})}`);
 const t0=Date.now();const r=JSON.parse(await hold(g.run('ZC_ASSET_LOADER.foreground(()=>{}).then(x=>JSON.stringify(x))')));
 assert.equal(r.ok,false);assert.equal(r.auto,false);assert.ok(Date.now()-t0<20000,'失敗就停：'+(Date.now()-t0)+'ms');
});
test('載入畫面：MB 進度、先進遊戲按鈕、重試與繼續都在',()=>{
 const html=fs.readFileSync(path.join(ROOT,'src/head.html'),'utf8'),scr=fs.readFileSync(path.join(ROOT,'src/scr.js'),'utf8');
 for(const id of ['zc-asset-progress','zc-asset-size','zc-asset-skip','zc-asset-retry','zc-asset-continue'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(scr,/ZC_ASSET_LOADER\.skip\(\)/);assert.match(scr,/result\.ok\|\|\(result\.skipped\|\|result\.auto\)&&result\.safe/);assert.match(scr,/p\.coreReady&&Date\.now\(\)-t0>=6000/);
});
