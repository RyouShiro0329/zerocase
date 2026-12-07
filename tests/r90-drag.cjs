// 手機直拿轉向（#stage.r90）時拖得動（v0.83.0，主人 2026-12-08，docs/DESIGN.md「三欄介面」）：由 tests/ui-regression.cjs 呼叫（固定版面截圖那一關，PR 與完整測試都會跑）。
// 用 Chrome 的觸控事件（CDP Input.dispatchTouchEvent）在 393×690 直拿畫面上真的拖：紀錄 #log、左欄角色卡 #battle-party（8 人）、彈出的技能清單 #choices 都要捲動。
// 另外把修正的監聽拿掉再拖一次，記錄原本的問題（拖不動）是不是還重現得出來；這一項只寫在說明，不當成通過條件。
const {scene,settled}=require('./helpers/fixed-scenes.cjs');
const P8=`[${['測試角色','乙','丙','丁','戊','己','庚','辛'].map((n,i)=>`{kind:'custom',pid:'${i?'p'+i:'qa-fixed'}',name:'${n}',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:2},tal:'keen',sk:'aid',load:{'g:knife':1}}`).join(',')}]`;/* 8 人：左欄角色卡一定要捲動 */
async function drag(cdp,x,y,dx,dy){const pt=(a,b)=>[{x:a,y:b,id:1}];
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt(x,y)});
 for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt(x+dx*i/8,y+dy*i/8)});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
async function center(p,sel){return p.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}},sel)}
async function run(p){const checks=[];const cdp=await p.context().newCDPSession(p);
 await scene(p,'exploration');
 await p.evaluate(P=>{newRun(eval(P),{diff:'normal'},'solo');MYPID='qa-fixed';G.node='A2';G.lv='A';G.phase='node';G.busy=0;busy=false;G.ex={p:2,fresh:0,nx:null,quiet:0};
  LOG=[['旅館・301 號房','hd']];for(let i=0;i<60;i++)LOG.push(['走廊安靜得只剩下雨聲。第 '+(i+1)+' 行。','']);showGame();layout();
  const f=newFoe(0,'infected',1,false);G.phase='fight';G.fight={foes:[f],order:[{k:'p',id:MYPID,init:15},{k:'f',id:0,init:8}],turn:0,round:1,pend:{},group:[MYPID],cur:null,tUsed:{},sl:{},hb:{},bg:{},P:1,loot:[],site:null,first:false};FTAB=null;draw();layout();
  for(const s of ['#log','#battle-party'])document.querySelector(s).scrollTop=0},P8);
 await settled(p);
 const rot=await p.evaluate(()=>document.querySelector('#stage').classList.contains('r90'));checks.push({name:'r90 拖曳：畫面有轉向',ok:rot,note:rot?'':'393×690 應該轉向'});
 for(const sel of ['#log','#battle-party','#choices']){
  if(sel==='#choices'){await p.evaluate(()=>{FTAB='skill';draw();document.querySelector('#choices').scrollTop=0});await settled(p)}/* 彈出的技能清單蓋在紀錄上，紀錄、角色卡先測 */
  const info=await p.evaluate(s=>{const e=document.querySelector(s);return {can:e.scrollHeight>e.clientHeight+20,top:e.scrollTop}},sel);
  if(!info.can){checks.push({name:`r90 拖曳 ${sel}`,ok:false,note:'固定情境的內容不夠長，捲不動，測不到'});continue}
  const c=await center(p,sel);await drag(cdp,c.x-30,c.y,60,0);/* 畫面轉了順時針 90 度：手指往右＝內容往下 */
  const after=await p.evaluate(s=>document.querySelector(s).scrollTop,sel);
  checks.push({name:`r90 拖曳 ${sel}`,ok:after>info.top+30,note:`scrollTop ${info.top} → ${after}`});
 }
 // 原本的問題：拿掉修正的監聽，拖曳 #log 不會捲（只記錄，不當成通過條件）
 const native=await p.evaluate(()=>{document.removeEventListener('touchmove',r90TouchMove,{capture:true});const e=document.querySelector('#log');e.scrollTop=0;return 0});
 {const c=await center(p,'#log');await drag(cdp,c.x-30,c.y,60,0);const t=await p.evaluate(()=>document.querySelector('#log').scrollTop);
  checks.push({name:'r90 拖曳：沒有修正時（只記錄）',ok:true,note:t>native+30?`瀏覽器本身也捲得動（scrollTop ${t}），原本的問題在這個 Chromium 不重現`:`拖不動（scrollTop ${t}），原本的問題重現`})}
 await p.evaluate(()=>document.addEventListener('touchmove',r90TouchMove,{passive:false,capture:true}));
 return checks}
module.exports={run};
