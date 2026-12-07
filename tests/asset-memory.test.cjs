// v0.82.0（主人 2026-12-07 定案 T-014 素材記憶體預算）：圖片與音效共用一本 80 MB 解碼預算、分層＋LRU 淘汰、預載範圍由資料算。
// 每一項都有反向檢查（故意違規一次，證明抓得到）。數字的實測依據見 docs/DESIGN.md「素材記憶體預算」。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const H=require('./helpers/asset-memory.cjs');
const {simulate}=require('./helpers/deep-sim.cjs');
const {decodedOf,readRecord}=require('../tools/decoded-size.cjs');
const ROOT=path.join(__dirname,'..');
const MiB=H.MiB;
const clone=x=>JSON.parse(JSON.stringify(x));

test('預算：一本 80 MB、圖片和音效共用，舊的兩本預算已拆掉；短音效界線 2 MB',()=>{
 const g=H.memGame();const pol=JSON.parse(g.run('JSON.stringify(ZC_ASSET_LOADER.policy)'));
 assert.equal(pol.budget,80*MiB);assert.equal(pol.shortSound,2*MiB);assert.equal(pol.planTiers,3);
 assert.ok(!('audioBudget' in pol)&&!('imageBudget' in pol),'不能再有分開的兩本預算');
});

// ---- 主人補充第 1 項 ----
test('永遠不能丟的總量（常駐短音效＋最大特效圖＋最大長音效＋目前背景）不超過預算的 75%',()=>{
 const g=H.memGame();const r=H.checkPinned(H.staticData(g));
 assert.ok(r.ok,'超過：'+r.detail);
 assert.ok(r.total>40*MiB,'量得到東西（不是 0）：'+r.detail);
});
test('反向：永遠不能丟超過 75% 抓得到，並列出明細',()=>{
 const g=H.memGame();const d=H.staticData(g);
 const big=clone(d);big.rows.find(r=>r.url==='fx/gun-bullet-24.webp').decoded=40*MiB;// 假裝特效圖變大
 const r=H.checkPinned(big);assert.equal(r.ok,false);assert.match(r.detail,/最大特效圖 fx\/gun-bullet-24\.webp：40\.00 MB/);assert.match(r.detail,/上限 60\.00 MB/);
 const low=clone(d);low.budget=60*MiB;assert.equal(H.checkPinned(low).ok,false,'預算調低也抓得到');
 const miss=clone(d);delete miss.rows.find(r=>r.url==='sfx/step.mp3').decoded;assert.equal(H.checkPinned(miss).ok,false,'缺解碼大小也算失敗');
});

// ---- 主人補充第 2 項 ----
test('任一地點的背景解碼總量＋永遠不能丟不超過預算（超過就要拆地點或縮圖）',()=>{
 const g=H.memGame();const r=H.checkLocations(H.staticData(g));
 assert.ok(r.rows.length>=2,'至少有三樓、二樓兩個有背景的地點');
 assert.ok(r.ok,r.detail);
});
test('反向：某個地點背景太多抓得到，並提示拆地點或縮圖',()=>{
 const g=H.memGame();const d=H.staticData(g);
 const many=clone(d);for(let i=0;i<20;i++){const p='img/fake_'+i+'.webp';many.rows.push({url:p,type:'image',decoded:1280*720*4});many.sceneBg[p]=['A1']}
 const r=H.checkLocations(many);assert.equal(r.ok,false);assert.match(r.detail,/地點 A：背景 25 張/);assert.match(r.detail,/拆開或把圖縮小/);
});

// ---- 預載範圍由資料算 ----
test('預載範圍由資料算出：每個節點的背景與分層，和獨立寫的算法完全一致；有背景的節點自己的背景一定在第 0 層',()=>{
 const g=H.memGame();assert.deepEqual(H.comparePlans(g),[]);
 const bad=JSON.parse(g.run(`JSON.stringify(Object.keys(N).filter(id=>sceneBgOf(id)&&!ZC_ASSET_LOADER.plan(id).some(x=>x.kind==='image'&&x.key===sceneBgOf(id)&&x.tier===0)))`));
 assert.deepEqual(bad,[]);
 assert.ok(JSON.parse(g.run(`JSON.stringify(ZC_ASSET_LOADER.plan('A6e').some(x=>x.key==='img/bg_2f_corridor_guard.webp'&&x.tier===1))`)),'三樓東側樓梯下一步是二樓保全走廊（跨地點也算得到）');
 const src=fs.readFileSync(path.join(ROOT,'src/engine_a.js'),'utf8');
 assert.ok(!/img\/bg_/.test(src),'載入器裡不准寫任何背景檔名（不准手寫清單）');
});
test('新地點自動套用：只加節點和 SCENE_BG 對照，不改載入器，就會被算進預載範圍',()=>{
 const g=H.memGame();
 g.run(`N.ZZ1={L:'ZZ',n:'測試一',t:'',c:[{id:'ZZ1.0',l:'走',t:'m',go:'ZZ2'}]};N.ZZ2={L:'ZZ',n:'測試二',t:'',next:'ZZ3'};N.ZZ3={L:'ZZ',n:'測試三',t:''};N.ZZ4={L:'ZZ',n:'測試四',t:''};
  SCENE_BG['img/bg_2f_bar.webp'].push('ZZ3');SCENE_BG['img/bg_2f_maple.webp'].push('ZZ4');ZC_ASSET_LOADER.planReset()`);
 const plan=JSON.parse(g.run(`JSON.stringify(ZC_ASSET_LOADER.plan('ZZ1').map(x=>x.tier+':'+x.key))`));
 assert.deepEqual(plan,['2:img/bg_2f_bar.webp','3:img/bg_2f_maple.webp']);
 assert.deepEqual(H.comparePlans(g),[],'獨立算法也一致');
});
test('反向：手寫清單、少算牌庫、少算一步都會被比對抓到',()=>{
 const g=H.memGame();
 g.run(`globalThis.__hand=id=>[{kind:'image',key:'img/bg_301.webp',tier:0}]`);
 assert.ok(H.comparePlans(g,'__hand').length>100,'手寫固定清單');
 g.run(`globalThis.__noDeck=id=>ZC_ASSET_LOADER.plan(id).filter(x=>x.tier<2)`);
 assert.ok(H.comparePlans(g,'__noDeck').length>0,'少算 2 步');
 g.run(`globalThis.__noLoc=id=>ZC_ASSET_LOADER.plan(id).filter(x=>x.tier<3)`);
 assert.ok(H.comparePlans(g,'__noLoc').length>0,'少算同地點');
});

// ---- 預算不准超：長路線走過所有地點 ----
test('預算不准超：走過所有地點的每個節點，最壞情況（槍械特效一直在播＋雨聲雷聲）也不超過 80 MB、沒有超支',async()=>{
 const g=H.memGame();await H.pinWorst(g);const route=H.allLocationsRoute(g);
 const locs=new Set(JSON.parse(g.run(`JSON.stringify(${JSON.stringify(route)}.map(id=>N[id].L))`)));
 assert.ok(locs.size>=20&&route.length>=300,'真的走過所有地點：'+locs.size+' 個地點、'+route.length+' 個節點');
 const R=await H.walk(g,route);
 assert.equal(R.over,0,'真的要用卻騰不出空間：'+R.over+' 次');
 assert.ok(R.peak<=80*MiB,'峰值 '+(R.peak/MiB).toFixed(2)+' MB');
 assert.ok(R.stats.evicted>0,'有發生淘汰（預算真的有作用）');
 assert.ok(R.peak>60*MiB,'峰值量得到（不是 0）：'+(R.peak/MiB).toFixed(2));
});
test('反向：預算拿掉、或預算調到放不下永遠不能丟的，都抓得到',async()=>{
 const g=H.memGame();g.run('ZC_ASSET_LOADER.policy.budget=1e12');await H.pinWorst(g);const R=await H.walk(g,H.allLocationsRoute(g));
 assert.ok(R.peak>80*MiB,'沒有預算時峰值會超過 80 MB：'+(R.peak/MiB).toFixed(2));
 const g2=H.memGame();g2.run('ZC_ASSET_LOADER.policy.budget=40*1048576');await H.pinWorst(g2);const R2=await H.walk(g2,H.allLocationsRoute(g2));
 assert.ok(R2.over>0,'放不下時會記超支');
});
test('正在播的長音效不會被淘汰；淘汰後再要會重新解碼',async()=>{
 const g=H.memGame();g.run('ZC_ASSET_LOADER.policy.budget=30*1048576');
 const ok=await H.hold(g.run(`(async()=>{const L=ZC_ASSET_LOADER;const b=await L.sound('rain_outdoor_loop',1);ACTIVE_SFX.add({buffer:b});
   for(const p of ['img/bg_301.webp','img/bg_3f_corridor.webp','img/bg_3f_exit.webp','img/bg_3f_stairs.webp','img/bg_3f_barricade.webp','img/bg_2f_bar.webp'])await L.image(p,3);
   await L.sound('thunder_distant_01',1);await L.sound('genloop',1);
   const kept=BUF.rain_outdoor_loop===b;ACTIVE_SFX.clear();for(const n of ['pumpmix','waterpipe','firealarm','thunder_distant_02','rain_indoor_loop'])await L.sound(n,1);
   const gone=!BUF.rain_outdoor_loop,again=!!(await L.sound('rain_outdoor_loop',1));
   return {kept,gone,again,peak:L.stats.peakTotal,over:L.stats.overBudget,evicted:L.stats.evicted}})()`));
 assert.equal(ok.kept,true,'播放中的雨聲還在');assert.equal(ok.gone,true,'停播以後最久沒用的雨聲被淘汰');assert.equal(ok.again,true,'再要會重新解碼');
 assert.ok(ok.evicted>0);assert.equal(ok.over,0);assert.ok(ok.peak<=30*1048576);
});

// ---- 命中率 ----
const KEEP=`(()=>{if(!G||!G.players||G.over)return;for(const p of G.players){p.dead=0;p.down=0;p.mad=0;p.hp=p.max;p.fe=0;p.inf=0;p.hun=Math.max(p.hun||0,8);p.thi=Math.max(p.thi||0,8);p.bleed=0;p.burn=0;p.held=0}
 if(G.fight&&G.fight.foes)for(const f of G.fight.foes)if(!f.dead){if(f.hp>1)f.hp=1;f.def=0}})()`;
let ROUTES=null;
async function routes(){if(ROUTES)return ROUTES;ROUTES=[];
 // 正式引擎機器人從旅館三樓開局，每一步把隊伍補滿讓它走遠（同 tools/reach-measure.cjs 的續命），記下 G.node 的順序
 for(let s=1;s<=24;s++){const seq=[];await simulate(7000+s,{maxActions:1000,startNode:'A1',includeTrace:false,onStep:async(i,e,run)=>{await run(KEEP);const n=JSON.parse(await run('JSON.stringify(G&&!G.over?G.node:null)'));if(n&&seq[seq.length-1]!==n)seq.push(n)}});ROUTES.push(seq)}
 return ROUTES}
async function hitRate(setup){let enter=0,hit=0,peak=0,over=0;for(const q of await routes()){const g=H.memGame();if(setup)await setup(g);const R=await H.walk(g,q);enter+=R.enter;hit+=R.hit;peak=Math.max(peak,R.peak);over+=R.over}return {enter,hit,rate:hit/enter,peak,over}}
test('命中率：正式引擎跑 24 局旅館路線，走進有背景的場景時背景已經解碼好的比例 ≥ 95%（一般與最壞情況都算）',async()=>{
 const bgs=new Set();for(const q of await routes())for(const n of q)if(/^[AB]/.test(n))bgs.add(n);
 for(const [name,setup] of [['一般',null],['最壞（槍械特效＋雨聲雷聲常駐）',H.pinWorst]]){
  const r=await hitRate(setup);
  assert.ok(r.enter>=40,name+' 換背景次數夠多：'+r.enter);
  assert.ok(r.rate>=.95,name+' 命中率 '+(r.rate*100).toFixed(1)+'%（'+r.hit+'/'+r.enter+'）');
  assert.equal(r.over,0,name+' 沒有超支');assert.ok(r.peak<=80*MiB);
 }
});
test('反向：只預先解碼目前節點（不算 1 步、2 步、同地點），命中率掉到門檻以下會被抓到',async()=>{
 const r=await hitRate(async g=>{g.run('ZC_ASSET_LOADER.policy.planTiers=0')});
 assert.ok(r.rate<.95,'命中率應該掉下來：'+(r.rate*100).toFixed(1)+'%');
});

// ---- 素材完整 ----
function completeness(rows,sceneBg,sounds,record){const by=new Map(rows.map(r=>[r.url,r])),bad=[];
 for(const p of Object.keys(sceneBg))if(!by.has(p))bad.push('背景不在下載清單：'+p);else if(!by.get(p).decoded)bad.push('背景沒有解碼大小：'+p);
 for(const [n,p] of Object.entries(sounds))if(!by.has(p))bad.push('音效不在下載清單：'+n+' '+p);else if(!by.get(p).decoded)bad.push('音效沒有解碼大小：'+n);
 for(const r of rows)if((r.type==='image'||r.type==='audio')&&!r.decoded)bad.push('沒有解碼大小：'+r.url);
 for(const r of rows.filter(r=>r.type==='audio')){const x=record.audio[r.url];if(!x||x.hash!==r.hash||x.decoded!==r.decoded)bad.push('實測紀錄對不上：'+r.url)}
 return bad}
test('素材完整：每個 SCENE_BG 背景、每個音效代號用到的檔都在下載清單裡，每個圖片和音效都有實測的解碼大小',()=>{
 const g=H.memGame();const d=H.staticData(g);
 assert.deepEqual(completeness(d.rows,d.sceneBg,d.sounds,readRecord()),[]);
 for(const r of d.rows.filter(r=>r.type==='image'))assert.equal(decodedOf(r),r.decoded,'圖片解碼大小＝檔頭寬×高×4：'+r.url);
 const n=JSON.parse(g.run('JSON.stringify(SFILES.length)'));assert.equal(Object.keys(d.sounds).length,n+1);
});
test('反向：少一個檔、少一個解碼大小、實測紀錄過期都抓得到',()=>{
 const g=H.memGame();const d=H.staticData(g),rec=readRecord();
 const a=clone(d);a.rows=a.rows.filter(r=>r.url!=='img/bg_2f_bar.webp');assert.ok(completeness(a.rows,a.sceneBg,a.sounds,rec).some(x=>/背景不在下載清單：img\/bg_2f_bar/.test(x)));
 const b=clone(d);b.rows=b.rows.filter(r=>r.url!=='sfx/genloop.ogg');assert.ok(completeness(b.rows,b.sceneBg,b.sounds,rec).some(x=>/音效不在下載清單：genloop/.test(x)));
 const c=clone(d);delete c.rows.find(r=>r.url==='sfx/thud.mp3').decoded;assert.ok(completeness(c.rows,c.sceneBg,c.sounds,rec).some(x=>/thud/.test(x)));
 const e=clone(rec);e.audio['sfx/step.mp3'].hash='0';assert.ok(completeness(d.rows,d.sceneBg,d.sounds,e).some(x=>/實測紀錄對不上：sfx\/step\.mp3/.test(x)));
});

// ---- 開場與 loadSounds ----
test('loadSounds 只解碼常駐短音效；長音效不在開場解碼',async()=>{
 const g=H.memGame();await H.hold(g.run('loadSounds()'));
 const r=JSON.parse(g.run(`JSON.stringify({buf:Object.keys(BUF).sort(),short:ZC_ASSET_LOADER.shortSounds().filter(n=>n!=='crossbowshot').sort()})`));
 assert.deepEqual(r.buf,r.short);assert.ok(!r.buf.includes('rain_indoor_loop'));
});
