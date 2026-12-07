const fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'../..');
const VIEWS=[[844,390],[1280,720],[393,690]];
// v0.83.0 三欄介面：探索多檢查左欄角色卡 #lrail，戰鬥多檢查左欄玩家卡 #lrail、右欄敵人卡 #rrail（只增加，原本的選擇器都留著）
const SCENES={gate:['#gate'],character:['#scr'],exploration:['.topbar','#lrail','#logp','#chp'],combat:['.topbar','#cbar','#lrail','#logp','#rrail','#chp'],bag:['#ov .box']};
async function prepare(ctx){
 await ctx.addInitScript(()=>{
  const OriginalDate=Date;const epoch=1795665600000;Date=class extends OriginalDate{constructor(...args){super(...(args.length?args:[epoch]))}static now(){return epoch}};
  localStorage.setItem('zc5-ui',JSON.stringify({snd:0,bgm:0,spd:.3,orient:'auto'}));localStorage.setItem('zc5-meta',JSON.stringify({shards:0,unlocked:['maggie','liao'],runs:0,clears:0,got:[]}));
 });
 // 模擬傳輸只在本機測試頁注入；不連 Firebase、不需要 fbfake.js。
 await ctx.addInitScript({path:path.join(ROOT,'tests/multiplayer/mock.js')});
}
async function scene(p,name){
 if(name==='gate')return;
 await p.evaluate(()=>{BOOTED=true;UI.snd=0;UI.bgm=0;$('#gate').hidden=true;showMenu();layout()});
 if(name==='character')return;
 await p.evaluate(()=>{
  ROLE='solo';MYPID='qa-fixed';newRun([{kind:'custom',pid:MYPID,name:'測試角色',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},tal:'keen',sk:'aid',load:{water:2,bar:2,bandage:2,'g:knife':1}}],{diff:'normal'},'solo');
  G.sd=777;G.stp=4;G.node='A2';G.lv='A';G.phase='node';G.busy=0;busy=false;G.ex={p:2,fresh:0,nx:null,quiet:0};LOG=[['旅館・301 號房','hd'],['走廊安靜得只剩下雨聲。',''],['你停下腳步，確認身上的物資。','sys']];showGame();layout();
 });
 if(name==='combat')await p.evaluate(()=>{
  const f=newFoe(0,'infected',1,false);f.n='感染者';G.phase='fight';G.fight={foes:[f],order:[{k:'p',id:MYPID,init:15},{k:'f',id:0,init:8}],turn:0,round:1,pend:{},group:[MYPID],cur:null,tUsed:{},sl:{},hb:{},bg:{},P:1,loot:[],site:null,musicId:'qa-fixed',musicStart:Date.now(),first:false};draw();layout();
 });
 if(name==='bag')await p.evaluate(()=>panel('bag'));
}
async function settled(p){
 // 畫面上的圖片是延遲載入的（遊戲先放 data-zc-src 和 zc-asset-image 空殼，素材載完才設 src）。
 // 以前這裡只對「當下已有的圖」呼叫 decode()，空殼的 decode() 會立刻失敗被吞掉，結果有時在敵人頭像出現之前就截圖。
 // 現在先等：看得到的 <img> 全部載入（沒有 zc-asset-image 空殼、complete 且有寬度）並 decode 完；上限 10 秒，逾時不丟錯，
 // 讓後面的像素比對照實判定（不放寬任何門檻）。
 await p.evaluate(async()=>{await document.fonts.ready;
  const shown=i=>i.getClientRects().length>0&&getComputedStyle(i).visibility!=='hidden';
  // 沒有 src 也沒有 data-zc-src 的 <img> 是沒有圖的空殼（例如封面的佔位），不用等
  const ready=i=>!(i.hasAttribute('data-zc-src')||i.getAttribute('src'))||(!i.classList.contains('zc-asset-image')&&i.complete&&i.naturalWidth>0);
  // 場景背景（#scbg）：遊戲決定這個場景要背景（SCENE_BG_CUR 不是空的）之後，素材載完才加 on；沒有背景的場景不用等
  const bgPending=()=>{const el=document.querySelector('#scbg');return !!el&&typeof SCENE_BG_CUR==='string'&&SCENE_BG_CUR!==''&&!el.classList.contains('on')};
  const t0=performance.now();
  while(performance.now()-t0<10000&&([...document.images].some(i=>shown(i)&&!ready(i))||bgPending()))await new Promise(r=>setTimeout(r,50));
  await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));
  // decode 完之後遊戲可能又因為圖片載入重排或換圖，再確認一次
  while(performance.now()-t0<10000&&([...document.images].some(i=>shown(i)&&!ready(i))||bgPending()))await new Promise(r=>setTimeout(r,50));
  await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))});
 await p.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'});
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
}
module.exports={ROOT,VIEWS,SCENES,prepare,scene,settled};
