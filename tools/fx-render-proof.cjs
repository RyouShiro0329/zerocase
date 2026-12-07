// T-015（主人 2026-12-07）攻擊特效「播放畫面完全相同」的逐像素證明工具。
// 用法：NODE_PATH=$(npm root -g) node tools/fx-render-proof.cjs <要測的倉庫根目錄> <輸出.json>
//       node tools/fx-render-proof.cjs --compare <舊.json> <新.json>
// 做法：用 Chromium 開「要測的根目錄」的 index.html（素材全部從那個資料夾讀），進固定戰鬥畫面（tests/helpers/fixed-scenes.cjs 的 combat），
// 把 performance.now 與 requestAnimationFrame 固定住，直接呼叫五種特效的繪製函式，每 5 毫秒畫一張，
// 讀出敵人卡上特效畫布的全部像素（getImageData）算 SHA-256。舊版、新版各跑一次，--compare 逐張比對。
// 範圍：斬擊、鈍擊、穿刺、弓箭（弓／十字弓 × 命中／落空 × 連射）、GUN_VFX_CFG 全部槍（一般、連射後續發、爆頭、落空 × 兩組散布），
//       每一種另外跑「減少動態」；畫面 844×390、393×690、1280×720，像素密度 1 與 2（遊戲上限是 2）。
const fs=require('node:fs'),path=require('node:path');
const HERE=path.resolve(__dirname,'..');
const {prepare,scene}=require(path.join(HERE,'tests/helpers/fixed-scenes.cjs'));
const VIEWS=[[844,390],[393,690],[1280,720]],DPRS=[1,2],STEP=5;

function compare(a,b){
  const A=JSON.parse(fs.readFileSync(a,'utf8')),B=JSON.parse(fs.readFileSync(b,'utf8'));let n=0,same=0,drawn=0;const diff=[];
  const keys=new Set([...Object.keys(A.cases),...Object.keys(B.cases)]);
  for(const k of keys){const x=A.cases[k],y=B.cases[k];if(!x||!y||x.length!==y.length){diff.push(k+'：取樣數不同');continue}
    for(let i=0;i<x.length;i++){n++;if(x[i][0]===y[i][0]){same++;if(x[i][1]>0)drawn++}else diff.push(`${k} 第 ${i} 張（${i*STEP} 毫秒）：舊 ${x[i][1]} 個不透明像素、新 ${y[i][1]} 個`)}}
  return {total:n,same,drawn,diff,meta:{old:A.meta,new:B.meta}};
}

async function run(root,out){
  const {chromium}=require('playwright');const origin='https://fx.invalid';
  const b=await chromium.launch(),res={meta:{root,chromium:b.version(),step:STEP},cases:{}};
  try{for(const [width,height] of VIEWS)for(const dpr of DPRS)for(const reduced of [false,true]){
    const ctx=await b.newContext({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:width<1000,locale:'zh-TW',timezoneId:'Asia/Taipei',serviceWorkers:'block',reducedMotion:reduced?'reduce':'no-preference'});
    await prepare(ctx);
    await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();const f=path.resolve(root,'.'+decodeURIComponent(u.pathname));
      if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404,body:''});return r.fulfill({path:f})});
    const p=await ctx.newPage();await p.goto(origin+'/index.html');await scene(p,'combat');
    const tag=`${width}x${height}@${dpr}${reduced?'-reduced':''}`;
    const got=await p.evaluate(async STEP=>{
      let NOW=1e6;performance.now=()=>NOW;window.requestAnimationFrame=()=>0;window.cancelAnimationFrame=()=>{};
      // 圖片預算 48 MB 放不下全部特效圖：每一種要畫之前才載入（畫的時候算使用中，不會被丟）
      const card=document.querySelector('#foes .foe[data-id="0"]');if(!card)throw Error('找不到敵人卡');
      const hex=async buf=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',buf))].map(x=>x.toString(16).padStart(2,'0')).join('');
      const grab=async cls=>{const c=card.querySelector('.'+cls);if(!c)return ['none',0];const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let a=0;for(let i=3;i<d.length;i+=4)if(d[i])a++;return [await hex(d),a,c.width,c.height]};
      const out={};
      const sweep=async(name,total,cls,make)=>{const arr=[];for(let ms=0;ms<total;ms+=STEP){const fx=make();fx.t=NOW-ms;arr.push(await grab(cls))}out[name]=arr};
      const base=()=>({id:0,rid:G.rid,battle:G.fight,raf:0});
      await loadSlashVfx();await sweep('slash',SLASH_TIMING.total,'zc-slash-fx',()=>{const fx=base();SLASH_VFX.active=fx;return {set t(v){fx.t=v;renderSlashVfx(fx)}}});
      await loadBluntVfx();await sweep('blunt',BLUNT_TIMING.total,'zc-blunt-fx',()=>{const fx=base();BLUNT_VFX.active=fx;return {set t(v){fx.t=v;renderBluntVfx(fx)}}});
      await loadPierceVfx();await sweep('pierce',PIERCE_TIMING.total,'zc-pierce-fx',()=>{const fx=base();PIERCE_VFX.active=fx;return {set t(v){fx.t=v;renderPierceVfx(fx)}}});
      for(const mode of ['bow','crossbow'])for(const hit of [true,false])for(const follow of [false,true]){
        await loadArrowVfx();const tm=ARROW_TIMING[follow?'crossbow':mode];
        await sweep(`arrow-${mode}-${hit?'hit':'miss'}-${follow?'follow':'first'}`,hit?tm.end:tm.impact,'zc-arrow-fx',()=>{const fx={...base(),mode,hit,follow,frame:-1};ARROW_VFX.active=fx;return {set t(v){fx.t=v;renderArrowVfx(fx)}}});
      }
      const spreads=[[.37,-.61],[-.82,.44]];
      for(const wid of Object.keys(GUN_VFX_CFG)){const cfg=GUN_VFX_CFG[wid];await loadGunVfx(wid);if(!GUN_VFX.images[cfg.sheet])throw Error('槍械圖沒載入：'+wid);
        for(const v of ['single','burst','head','miss'])for(let s=0;s<spreads.length;s++){
          await sweep(`gun-${wid}-${v}-${s}`,cfg.total,'zc-gun-fx',()=>{clearGunVfx();const fx={...base(),wid,cfg,head:v==='head',miss:v==='miss',shot:v==='burst'?1:0,ox:spreads[s][0],oy:spreads[s][1],remote:false};GUN_VFX.list.add(fx);GUN_VFX.active=fx;return {set t(v){fx.t=v;renderGunVfx(fx)}}});
        }}
      return {cases:out,guns:Object.keys(GUN_VFX_CFG)};
    },STEP);
    for(const [k,v] of Object.entries(got.cases))res.cases[tag+' '+k]=v;res.meta.guns=got.guns;
    await ctx.close();
  }}finally{await b.close()}
  fs.writeFileSync(out,JSON.stringify(res));
  const n=Object.values(res.cases).reduce((a,x)=>a+x.length,0),drawn=Object.values(res.cases).reduce((a,x)=>a+x.filter(y=>y[1]>0).length,0);
  console.log(`${root}：${Object.keys(res.cases).length} 組、${n} 張（有畫出東西的 ${drawn} 張），槍 ${res.meta.guns.length} 種：${res.meta.guns.join('、')}`);
}

if(require.main===module){
  const a=process.argv.slice(2);
  if(a[0]==='--compare'){const r=compare(a[1],a[2]);console.log(`比對 ${r.total} 張：完全相同 ${r.same} 張（其中有畫出特效的 ${r.drawn} 張），不同 ${r.diff.length} 張`);for(const d of r.diff.slice(0,40))console.log('  不同：'+d);process.exitCode=r.diff.length?1:0}
  else run(path.resolve(a[0]),path.resolve(a[1])).catch(e=>{console.error(e.stack);process.exitCode=3});
}
module.exports={compare};
