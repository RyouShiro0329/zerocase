#!/usr/bin/env node
// 一趟的長度（露涅希亞 2026-12-12，HANDOFF T-003 醫院 PR 0；主人 Q3 選 A：長度用「一趟走完要做幾次選擇、花多少遊戲時間」比）
// 做法：用測試機器人（tests/helpers/deep-sim.cjs）從指定起點跑多個固定種子，從進入那一組地點開始，
//   記到第一次離開那一組地點（或遊戲結束、到動作上限）為止：
//   選擇次數＝在劇情節點（phase 'node'）做的動作（純閱讀的「繼續」不算）；戰鬥、商店、撿東西另外記；
//   遊戲時間＝離開時的 G.clock 減掉進入時的 G.clock（分鐘）。
//   機器人一路續命（見下面的 KEEP），不會半路死掉。統計時去掉在起點那張卡就離開的種子（機器人直接走去別的地點）。
// 只讀不寫：不改任何基準、不改遊戲。機器人的走法不等於真人，數字拿來比「旅館一趟」和「醫院一趟」的相對長短。
// 用法：
//   node tools/run-length.cjs                     旅館（A1 起）、醫院（O0 起）、街區（J1 起）各跑 10 個種子
//   node tools/run-length.cjs --seeds 20          改種子數
//   node tools/run-length.cjs --only hotel        只跑一組（hotel／hospital／street）
//   node tools/run-length.cjs --html 檔案         用指定的 index.html
const path=require('node:path');
const {simulate}=require('../tests/helpers/deep-sim.cjs');

const GROUPS={
 hotel:{name:'旅館',start:'A1',lv:['A','B','C','D','E','F','G','H','I','P','R']},
 hospital:{name:'聖瑪莉醫院',start:'O0',lv:['O','OS','OT','OF','OB']}/* 醫院 PR 2（2026-12-15）：多了二樓 OS；PR 3（2026-12-17）：多了三樓 OT */,
 street:{name:'街區',start:'J1',lv:['J','K','M','Q','U','V']}/* 街區 PR 0（2026-12-25）：前街到十字路口，走到街區中樞 Z0 算離開 */
};
const PARTY=[{kind:'maggie',pid:'p1',name:'甲'}];
// 續命（同 tools/replay-compare.cjs 單數組的 KEEP）：每個完成的動作之後補滿隊伍、敵人壓到 1 血，
// 讓機器人不會半路死掉，量到的是「走完一趟」的長度；時間、警戒、檢定照常跑。
const KEEP=`(()=>{if(!G||!G.players||G.over||(G.phase==='gw'&&G.gw&&G.gw.reading))return;for(const p of G.players){p.dead=0;p.down=0;p.mad=0;p.hp=p.max;p.fe=0;p.inf=0;p.hun=Math.max(p.hun||0,8);p.thi=Math.max(p.thi||0,8);p.bleed=0;p.burn=0;p.held=0}
 if(G.fight&&G.fight.foes)for(const f of G.fight.foes)if(!f.dead){if(f.hp>1)f.hp=1;f.def=0}})()`;

function arg(name,def){const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:def}

async function measure(group,seed,{html}={}){
 const inSet=new Set(group.lv);
 let started=false,done=false,startClock=0,endClock=0,choices=0,other=0,why='動作上限';
 const levels=new Set(),per={};let moved=false;
 await simulate(seed,{maxActions:900,policy:'tactical',diff:'normal',startNode:group.start,builds:PARTY,includeTrace:false,htmlPath:html,
  onStep:async(i,st,run)=>{
   if(done)return;
   const s=JSON.parse(await run('JSON.stringify({lv:G.lv,clock:G.clock||0,over:!!G.over})'));
   const inside=inSet.has(s.lv);
   if(!started){if(!inside)return;started=true;startClock=s.clock}
   if(!inside||s.over){done=true;endClock=s.clock;why=s.over?'遊戲結束':'離開';return}
   levels.add(s.lv);endClock=s.clock;
   if(st.node&&st.node!==group.start)moved=true;
   await run(KEEP);
   if(st.reading)return;
   if(st.phase==='node'){choices++;per[s.lv]=(per[s.lv]||0)+1}else other++;
  }});
 return {seed,choices,other,minutes:endClock-startClock,why,moved,per:Object.entries(per).map(([k,v])=>k+' '+v).join('、')};
}

function stats(xs){const a=[...xs].sort((x,y)=>x-y);const sum=a.reduce((s,x)=>s+x,0);return {min:a[0],med:a[Math.floor(a.length/2)],max:a[a.length-1],avg:Math.round(sum/a.length*10)/10}}

async function main(){
 const n=+arg('--seeds',10),only=arg('--only',null),html=arg('--html',undefined);
 for(const [k,g] of Object.entries(GROUPS)){
  if(only&&only!==k)continue;
  const rows=[];
  for(let i=0;i<n;i++)rows.push(await measure(g,20261212+i*7919,{html:html&&path.resolve(html)}));
  console.log(`== ${g.name}（起點 ${g.start}，${n} 個種子，單人、tactical）`);
  for(const r of rows)console.log(`  種子 ${r.seed}：選擇 ${r.choices} 次、其他動作 ${r.other} 次、遊戲時間 ${r.minutes} 分鐘（${r.why}；各地點的選擇 ${r.per}${r.moved?'':'；在起點就離開'}）`);
  const use=rows.filter(r=>r.moved);
  if(use.length<rows.length)console.log(`  下面的統計去掉 ${rows.length-use.length} 個在起點那張卡就離開的種子（機器人直接走去別的地點，沒有進建築）`);
  if(!use.length)continue;
  const c=stats(use.map(r=>r.choices)),m=stats(use.map(r=>r.minutes));
  console.log(`  選擇次數：最少 ${c.min}、中位數 ${c.med}、平均 ${c.avg}、最多 ${c.max}`);
  console.log(`  遊戲時間：最少 ${m.min}、中位數 ${m.med}、平均 ${m.avg}、最多 ${m.max} 分鐘`);
 }
}
main().catch(e=>{console.error(e);process.exit(1)});
