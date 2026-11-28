/* ================= 生存值 ================= */
/* 壓力值 0～100：到 100 失控。階段與原效果不變，畫面上只顯示階段名稱，不顯示總值 */
const FSTG=['平靜','緊繃','焦躁','崩潰邊緣','失控'];
const fstg=p=>p.mad||(p.fe||0)>=100?4:(p.fe||0)>=75?3:(p.fe||0)>=50?2:(p.fe||0)>=25?1:0;
const fstgN=p=>FSTG[fstg(p)];
// 恐懼上漲倍率：v0.31.0 起隊上最高統帥每點少漲 4%（單人加倍），冷靜再少漲 20%，抗體多漲 10%，夜晚多漲 25%
function fearRate(p){let m=1-.04*leadSt()*leadK();if(tr(p,'calm'))m*=.8;if(tr(p,'immune'))m*=1.1;if(isNight())m*=1.25;return Math.max(.4,m)*.5*(p.kind==='dar'?.5:1)}/* v0.71.3 一般壓力累積減半，妲爾在保底與整體減半後再減半；疲勞直接增加不變 */
// 舊的「理智點數」換算成恐懼值：1 點約 8，2 點約 15
const S2F=n=>n<=0?0:n===1?8:Math.round(n*7.5);
function fearMsg(p,s0,up){const s1=fstg(p),w=MP()?nm(p)+'：':'';
  if(s1!==s0)return out(`${w}${up?'陷入':'回到'}「${FSTG[s1]}」。`,up?'dmg':'good',true);
  out(`${w}${up?pick(['心跳越來越快。','手心全是冷汗。','背脊一陣發涼。']):pick(['呼吸慢慢穩了下來。','稍微鎮定了一些。'])}`,up?'dmg':'good',true)}
// 每次實際變化都留下紀錄；quiet 僅保留為舊呼叫相容參數，不再漏記數值。
function setFear(p,value){const before=p.fe||0,s0=fstg(p);p.fe=clamp(value,0,100);const delta=p.fe-before;if(!delta)return;
  const stage=fstg(p);out(`${nm(p)}：壓力 ${delta>0?'+':'−'}${Math.abs(delta)}${stage!==s0?`，${delta>0?'陷入':'回到'}「${FSTG[stage]}」`:''}。`,delta>0?'dmg':'good',true)}
function scare(p,n,quiet){if(!n||n<=0||p.dead||p.mad)return;n=Math.max(1,Math.round(n*fearRate(p)));setFear(p,(p.fe||0)+n)}
// floor：恐懼在 50 以上時最多只能降到 50（休息用）。紀錄採實際差額。
function relax(p,n,quiet,floor){if(!n||n<=0||p.dead||p.mad)return;const f0=p.fe||0;let v=Math.max(0,f0-n);if(floor&&f0>=50)v=Math.max(50,v);setFear(p,v)}
// 相容舊呼叫：loseSan(p, 舊理智點數)
function loseSan(p,n,quiet){if(n>0)scare(p,S2F(n),quiet);else if(n<0)relax(p,S2F(-n),quiet)}
// 劇情裡的 fear：正數直接加恐懼，負數降低恐懼
// 升級：生命上限 +1、每 2 級命中 +1（傷害不隨等級），恐懼 −10，另給 1 點能力點
function gainXP(p,n){if(!n||p.dead)return;p.xp+=n;while(p.lv-1<XPT.length&&p.xp>=XPT[p.lv-1]){p.lv++;p.pts++;p.max=maxHp(p);p.hp=Math.min(p.max,p.hp+1);out(`${MP()?nm(p)+'：':''}<b>升到 ${p.lv} 級</b>。生命上限 +1${p.lv%2?'':'、命中 +1'}，壓力稍微減輕，另外獲得 1 點能力點，可以在背包裡分配。`,'good',true);relax(p,10,true);snd('level')}}
// 全隊經驗：在場、沒倒下、沒發瘋的人各拿一樣多
function teamXP(n){for(const p of able())if(!p.mad)gainXP(p,n)}
function addInf(p,n){if(n>0){n=Math.round(n*DF().inf);if(tr(p,'immune'))n=Math.round(n*.7);if(tr(p,'sickly'))n=Math.round(n*1.3)}p.inf=clamp(p.inf+n,0,100)}
function hurtP(p,d,why){p.hp-=d;out(`${why||''}${nm(p)}生命 −${d}。`,'dmg')}
function addAlarm(n,p){const fx=G.lv&&LV[G.lv]&&LV[G.lv].fx||{};if(n>0){if(fx.noAlarm)return;n-=(fx.alarmMinus||0);n+=(fx.alarmPlus||0);if(p&&tr(p,'nightowl'))n--;if(n<=0)return;if(zDepth()>=2)n++;n=Math.ceil(n*alMul()-1e-9)}if(!n)return;
  // v0.24.0：警戒每個區域各自計算，三個階段（3 有動靜／6 被盯上／10 驚動）
  // v0.55.0（主人 2026-11-23）：打最後一波的時候警戒鎖在 10；6 的小波一個區域一次、只在戰鬥外；戰鬥中到 10 就亂入
  if(G.alarmFt===2)return;
  const a=ALV();
  const b=G.alarm||0;G.alarm=clamp(b+n,0,10);if(G.alarm<3)a.w3=0;
  out(`警戒 ${G.alarm}／10${G.alarm>=10?'　驚動':G.alarm>=6?'　被盯上了':G.alarm>=3?'　有動靜':''}`,'rule',true);
  if(G.alarm>=3&&b<3&&!a.w3&&!G.fight){a.w3=1;out(pick(ZWARN),'bad');snd('zstep',.5)}
  if(G.fight&&G.alarm>=6&&b<6)a.w6=1;
  if(G.fight&&G.alarm>=10&&b<10)alarmRaid()}
// 每層規則可以改警戒倍率：LV 的 fx.alarmMul 或 ROUTE 的 am（例如急診吵的動作加倍）
const alMul=()=>{if(!G||!G.lv)return 1;const fx=(LV[G.lv]||{}).fx||{},R=ROUTE[G.lv]||{};return (fx.alarmMul||1)*(R.am||1)};
// 戰鬥中警戒滿了：先預告一回合，下一輪開始時最後一波加入戰局
function alarmRaid(){const F=G.fight;if(!F||F.reinf||G.alarmFt===2)return;const f=zFac();F.reinf={r:F.round,f};snd('zstep');out(ZRAIDW[f]||ZRAIDW.inf,'bad')}
const ZRAIDW={inf:'拖行聲從四面八方靠過來，越來越快、越來越多。再撐一下，牠們就會衝進來。',hum:'外面有人吹了一聲口哨，好幾個人的腳步聲正往這裡跑。再過一下，他們就到了。',acru:'對講機的雜訊越來越近，有人在報你們的位置。再過一下，他們就會包上來。'};
async function deathCheck(){
  if(G.over)return true;
  let downed=0;
  for(const p of G.players){
    if(p.dead||!teamHere(p))continue;
    if(p.inf>=100){p.dead=1;p.down=0;p.hp=0;out(`${MP()?nm(p)+'的':''}感染值到了盡頭。高燒吞沒了${MP()?'他':'你'}的意識。${MP()?'他':'你'}倒在冰冷的地板上，最後看見的，是天花板上那盞一閃一閃的緊急照明。`,'dmg');continue}
    if((p.fe||0)>=100&&!p.mad&&!p.down){
      if(MP()&&G.players.length>1){p.mad=1;p.held=0;out(`${nm(p)}的腦袋裡有什麼東西斷掉了。他開始笑，笑到停不下來，眼神再也對不上焦。<b>${nm(p)}失控了</b>：沒辦法控制自己，戰鬥中會亂打身邊的人——敵人或隊友都有可能。用鎮定劑、安撫，或把他打倒再救起來，才能讓他恢復。`,'dmg');for(const q of able())if(q!==p)loseSan(q,1);continue}
      p.dead=1;p.mad=1;p.down=0;p.hp=0;out('你的腦袋裡有什麼東西斷掉了。你開始笑，笑到停不下來，再也分不清眼前的是什麼。你失控了。','dmg');continue}
    if(p.hp<=0&&!p.down){
      if(MP()&&G.players.length>1){p.down=1;p.evacCarry=0;p.hp=0;downed+=1;out(`${nm(p)}倒下了。還有呼吸，但已經站不起來。用 AED 或腎上腺素可以把人救回來；撐到下一個區域，也會慢慢醒過來。`,'dmg');for(const q of able())if(q!==p)loseSan(q,1)}
      else{p.dead=1;p.hp=0}
    }
  }
  if(!ctl().length){
    const saved=G.fight&&G.players.find(p=>evacWaiting(p)&&!p.dead&&!p.down&&!p.mad&&!p.away);
    if(saved){if(!liveF().length)await endFight();else await finishEvacuation(saved,false);return true}
    await gameOver();return true
  }
  if(downed)snd('death',1,3000);/* 與 gameOver 同音量；全隊倒下時只由 gameOver 播一次，避免連播兩次 */
  return false;
}
async function gameOver(){
  if(G.over)return;
  const solo=!MP();
  G.over={dead:1,mad:G.players.every(p=>p.mad||p.dead),text:solo&&G.players[0].mad?'你失控了。旅館的走廊從此多了一個不停在笑的房客。':!solo&&able().length?'還站著的人都已經不是自己了。笑聲在走廊裡迴盪了很久。':solo?(G.fight?'你被拖倒在地。牠們壓在你身上，你最後聽見的，是自己的呼吸聲越來越遠。':'你的腿再也撐不住了。你倒在地上，視線慢慢變暗。'):'最後一個人也倒下了。走廊恢復了安靜，只剩下咀嚼的聲音。'};
  G.fight=null;G.phase='over';dropSave();{const d=shardCalc(null);for(const k of Object.keys(d))d[k]+=(G.bank[k]||0);G.over.sh=d}
  await flush();stopBgm();await sndW('death',1,3000,.9);
  out(G.over.text,'dmg');
}
function shardCalc(endKey){const o={};const mul=DF().shard;for(const p of G.players){const alive=!p.dead&&!p.down;o[p.pid]=endKey&&alive?END[endKey].shards+p.kills+2*G.levels:endKey?Math.ceil((END[endKey].shards+p.kills+2*G.levels)/2):3+2*G.levels+p.kills;o[p.pid]=Math.round(o[p.pid]*mul)}return o}
/* ================= 時間（v0.8.0） =================
   G.clock：從存檔的 G.t0 起算的分鐘數（新局 20:00，未記起點的舊存檔 06:00）。玩家只看到「第 N 天・時段」，不顯示幾點幾分。
   選項的時間：很快（10～30 分）、要一陣子（1～2 小時）、要很久（3 小時以上）。 */
const T0=360;
// v0.55.0 新時間表（主人 2026-11-23）：一般 5～15、同地點移動 5～15、城市地點之間 30～90（夜裡在街上 2 小時）、一陣子 30～60、很久 3 小時、快速翻 5～10、繼續仔細翻 30～60、安靜躲一陣子 30
const TCOST={q:[5,15],mv:[5,15],c:[30,90],cn:[120,120],m:[30,60],l:[180,180],sq:[5,10],sd:[30,60],qh:[30,30]};
const TLAB={q:'很快',m:'要一陣子',l:'要很久',sq:'很快',sd:'要一陣子'};
const PERN={dawn:'清晨',day:'白天',dusk:'傍晚',night:'夜晚'};
// v0.22.3：新局從 20:00 開始；有 t0 的舊存檔保留原起點，沒有 t0 則照舊用 06:00
const T0N=1200;const t0=()=>(G&&G.t0!=null)?G.t0:T0;
const absMin=()=>t0()+((G&&G.clock)||0);
// 天數在清晨 05:00 才換，半夜仍算前一天的夜晚。
const dayN=()=>Math.max(1,Math.floor((absMin()-300)/1440)+1);
const hourN=()=>(absMin()%1440)/60;
const periodOf=h=>h>=5&&h<8?'dawn':h>=8&&h<17?'day':h>=17&&h<20?'dusk':'night';
const isNight=()=>!!G&&G.clock!=null&&periodOf(hourN())==='night';
const timeTxt=()=>`第 ${dayN()} 天・${PERN[periodOf(hourN())]}`;
// 粉筆天象：只讀遊戲時間，與地圖、章節、探索區域數無關。
const WEATHER_LABEL={clear:'晴朗',cloudy:'多雲',rain:'下雨',thunder:'雷雨'};
function weatherState(){
  const slot=Math.floor(((G&&G.clock)||0)/180),override=G&&G.weatherOverride;
  let kind='cloudy';
  if(override&&override.until>absMin()&&WEATHER_LABEL[override.kind])kind=override.kind;
  else if(G&&G.ev!=null&&EVPOOL[G.ev]&&EVPOOL[G.ev].id==='rain')kind='rain';
  else if(slot>0){let seed=2166136261;for(const c of String(G&&G.rid||'zerocase')+':'+slot)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;kind=['clear','cloudy','cloudy','rain','rain','thunder'][seed%6]}
  return {kind,label:WEATHER_LABEL[kind],rain:kind==='rain'||kind==='thunder',key:(G&&G.rid||'')+':'+slot+':'+kind+':'+(override&&override.until||0)};
}
function weatherMarkup(){const w=weatherState(),night=!!G&&periodOf(hourN())==='night',paths={moon:'<path d="M14 4a7.5 7.5 0 1 0 6 11A7.5 7.5 0 0 1 14 4Z"/><path d="M5 4v3 M3.5 5.5h3"/>',clear:'<circle cx="12" cy="10" r="4"/><path d="M12 2v2 M12 16v2 M4 10H2 M20 10h2 M5 3l2 2 M17 15l2 2 M5 17l2-2 M17 5l2-2"/>',cloudy:'<path d="M5 15h14a4 4 0 0 0 0-8 6 6 0 0 0-11-2 5 5 0 0 0-3 10Z"/>',rain:'<path d="M4 12h16a3 3 0 0 0 0-6 6 6 0 0 0-11-2 4 4 0 0 0-5 8Z M7 16l-2 4 M13 16l-2 4 M19 16l-2 4"/>',thunder:'<path d="M4 11h16a3 3 0 0 0 0-6 6 6 0 0 0-11-2 4 4 0 0 0-5 8Z M13 12l-4 6h4l-2 5 7-8h-5Z"/>'};return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[w.kind==='clear'&&night?'moon':w.kind]}</svg><span>${w.label}</span>`}
function skyClockState(){
  const h=hourN(),period=periodOf(h),night=period==='night';
  // v0.23.3 主人：清晨 05:00（換天）在最左、12:00 在弧頂、入夜往右；
  // 午夜到天亮前月亮停在最右，05:00 換天時才回到左端換成太陽（原本跨午夜就回左端，清晨前看起來像月亮在左邊）。
  const phase=h<5?1:h<12?(h-5)/14:.5+(h-12)/24;
  return {h,period,night,phase,x:12+216*phase,y:27-64*phase*(1-phase)};
}
function skyClockMarkup(){
  const {period,night,x:posX,y:posY}=skyClockState();
  const x=posX.toFixed(1),y=posY.toFixed(1);
  const sun='<circle r="4"/><path d="M0-7v-2 M0 7v2 M-7 0h-2 M7 0h2 M-5-5l-1.5-1.5 M5 5l1.5 1.5 M5-5l1.5-1.5 M-5 5l-1.5 1.5"/>';
  const moon='<path d="M3-7a7 7 0 1 0 3 11A7 7 0 0 1 3-7Z"/><path d="M10-7v3 M8.5-5.5h3"/>';
  const icon=night?moon:period==='dusk'?'<g class="sky-sunset">'+sun+'</g>':sun;
  return `<svg viewBox="0 0 240 34" role="img" aria-label="${timeTxt()}"><title>${timeTxt()}・全天由左至右表示時間推移：清晨五點在最左、正午在中央、午夜到天亮前在最右側</title><g class="chalk"><path class="sky-track" d="M12 27 Q120-5 228 27"/><path opacity=".18" d="M10 29 Q121-3 230 28"/><g class="sky-cloud" transform="translate(24 24) scale(.65)"><path d="M-10 4h18a3 3 0 0 0 0-6 5 5 0 0 0-9-3 4 4 0 0 0-7 4 2.5 2.5 0 0 0-2 5Z"/></g><g class="sky-stars"><path d="M224 22v5 M221.5 24.5h5 M232 28v3 M230.5 29.5h3"/><circle cx="234" cy="21" r=".6"/></g><g transform="translate(${x} ${y})">${icon}</g></g></svg>`;
}
// 到下一個清晨 05:00 還有幾分鐘（過夜用）
const untilDawn=()=>{const m=absMin()%1440;return (300-m+1440)%1440||1440};
// 選項要花多少時間（v0.55.0 起每個選項都明確標 t，不再從字面猜；tests 會檢查沒標的）：
// q 一般、mv 同地點移動、c 城市地點之間、m 要一陣子、l 要很久、qh 安靜躲一陣子、sleep／nap；搜索按鈕自動是 sq／sd
function tKind(c){if(!c)return null;if(c._searchMode)return c._searchMode==='quick'?'sq':'sd';
  const t=c.t||'q';if(t==='sleep'||t==='nap')return 'l';
  if(t==='c'&&isNight()&&((LV[G.lv]||{}).ch||1)>=2)return 'cn';
  return TCOST[t]?t:'q'}
function tMin(c){const k=tKind(c);if(!k)return 0;if(c.t==='sleep')return 480;if(c.t==='nap')return 240;if(typeof c.tf==='function')return Math.max(10,c.tf());const [a,b]=TCOST[k];return rnd(a,b)}
// 時間流逝：飢渴跟著時間走；跨過時段時提示。回傳 true 代表遊戲結束
const FATMSG={4:'開始覺得累了，眼皮有點重。',6:'很累了，注意力一直散掉。',8:'撐不住了，站著都快睡著。'};
async function passTime(min){if(!G||G.clock==null||!min||G.over)return false;
  const p0=periodOf(hourN()),d0=dayN();G.clock+=min;draw();
  const fs=1+.25*DF().food;const ti=Math.round(240*fs),hi=Math.round(360*fs);
  for(const p of able()){
    p.tT=(p.tT||0)+min;p.tH=(p.tH||0)+min;
    while(p.tT>=ti){p.tT-=ti;p.thi=Math.max(0,p.thi-1);if(p.thi===2)out(`${MP()?nm(p)+'的':''}喉嚨乾得發痛。需要喝水。`,'sys');if(p.thi===1)out(`${MP()?nm(p)+'的':''}嘴唇裂開了，頭一陣一陣地痛。`,'sys')}
    while(p.tH>=hi){p.tH-=hi;p.hun=Math.max(0,p.hun-1);if(p.hun===2)out(`${MP()?nm(p)+'的':''}胃在抽痛。需要吃點東西。`,'sys')}
    // v0.42.0 疲勞：醒著每 3 小時 +1，很餓或很渴時每 2 小時；6 格起恐懼慢慢上升
    if(!SLPING){const fi=p.hun<=3||p.thi<=3?120:180;p.tF=(p.tF||0)+min*fi/woundFatInterval(p,fi);while(p.tF>=fi){p.tF-=fi;const f0=p.fat||0;p.fat=Math.min(8,f0+1);if(p.fat>=6)setFear(p,(p.fe||0)+4);if(p.fat!==f0&&FATMSG[p.fat])out(`${MP()?nm(p)+'：':''}${FATMSG[p.fat]}`,'sys')}}
    // 脫水：每 1 小時生命 −2；餓壞了：每 6 小時生命 −2
    if(p.thi<=0){p.tS=(p.tS||0)+min;const n=Math.floor(p.tS/60);if(n){p.tS-=n*60;p.hp-=2*n;out(`${nm(p)}嚴重脫水，眼前一陣陣發黑。生命 −${2*n}。`,'dmg')}}else p.tS=0;
    if(p.hun<=0){p.tSh=(p.tSh||0)+min;const n=Math.floor(p.tSh/360);if(n){p.tSh-=n*360;p.hp-=2*n;out(`${nm(p)}餓得手腳發軟。生命 −${2*n}。`,'dmg')}}else p.tSh=0;
  }
  for(const p of able()){woundTick(p,min,!!SLPING);if(!SLPING)await woundDeteriorate(p)}
  toxTime(min);
  await chlorineExposure(min);
  await hspAir(min);
  const p1=periodOf(hourN()),d1=dayN();
  if(d1!==d0||p1!==p0){
    if(p1==='night')out('天黑了。入夜之後很難看清楚四周，感染者也比白天更躁動。','rule',true);
    else if(p1==='dusk')out('天色開始暗了下來。','rule',true);
    else if(p1==='dawn'){out(`<b>第 ${d1} 天</b>。天快亮了，窗外透進一點灰白的光。`,'rule',true);if(d1>(G.xpDay||1)){G.xpDay=d1;teamXP(3)}}
    else if(p1==='day'&&p0!=='dawn')out(`<b>第 ${d1} 天</b>。天已經亮了。`,'rule',true);
  }
  // v0.21.12：時間只更新頂端天象與文字，不再插入時間過場。
  if(await cityTick())return true;
  push();draw();
  return await deathCheck()}
/* ================= 污染區（v0.10.0） =================
   區域寫 fx.toxic＝每 30 分鐘感染 +幾；待在裡面越久累積越多（照時間，不照步數）。
   防毒面具（頭部）裝著濾罐就不吸進去；濾罐 p.mf 分鐘，只在污染區裡消耗，用完自動換背包裡的下一個。濕布只擋一半。
   目前沒有任何區域設定 fx.toxic（主人決定等全部地圖做完再指定）。 */
const FILTER_MIN=360;
const maskWorn=p=>!!(p.eq&&p.eq.face&&p.eq.face.k==='gasmask');
function toxTime(min){const tox=((LV[G.lv]||{}).fx||{}).toxic;if(!tox)return;
  for(const p of able()){let left=min;
    if(maskWorn(p)){
      while(left>0){if(!(p.mf>0)){if(hasI(p,'filter')){takeI(p,'filter');p.mf=FILTER_MIN;out(`${MP()?nm(p)+'：':''}濾罐用完了，換上新的濾毒罐。`,'sys',true)}else{if(p.mfWarn!==G.clock){p.mfWarn=G.clock;out(`${MP()?nm(p)+'的':''}面罩裡開始聞得到那股甜味了。<b>濾罐用完了</b>。`,'dmg',true)}break}}
        const u=Math.min(left,p.mf);p.mf-=u;left-=u}}
    if(left<=0){p.tX=0;continue}
    p.tX=(p.tX||0)+left;const n=Math.floor(p.tX/30);if(!n)continue;p.tX-=n*30;
    let v=n*tox;if(G.flags.mask)v=Math.max(1,Math.round(v/2));const b0=p.inf;addInf(p,v);
    if(p.inf>b0)out(`${MP()?nm(p)+'：':''}空氣裡有東西，每吸一口都黏在喉嚨裡。感染 +${p.inf-b0}${G.flags.mask?'（濕布擋掉了一些）':''}。`,'dmg',true)}}
// 加氯室：首次未防護暴露減輕判定，之後每累積30分鐘一次階段；離開保留進度。
async function chlorineExposure(min){if(G.node!=='WP3'||G.flags.wpcl)return;
  for(const p of able()){let left=Math.max(0,min||0);
    if(maskWorn(p)){if(!(p.mf>0)&&hasI(p,'filter')){takeI(p,'filter');p.mf=FILTER_MIN;out(`${nm(p)}換上新的濾毒罐。`,'sys',true)}
      if(!left&&p.mf>0)continue;
      while(left>0&&p.mf>0){const use=Math.min(left,p.mf);p.mf-=use;left-=use;if(left>0&&!(p.mf>0)&&hasI(p,'filter')){takeI(p,'filter');p.mf=FILTER_MIN;out(`${nm(p)}換上新的濾毒罐。`,'sys',true)}}if(left<=0&&min>0)continue}
    const all=p.resistExposure||(p.resistExposure={}),e=all.chlorine||(all.chlorine={entered:false,minutes:0});
    const apply=async(rule,n)=>{const c=await resistCheck(p,rule,{amount:n});const d=c.amount;if(d){p.hp=Math.max(1,p.hp-d);out(`${nm(p)}吸入了刺激性的氣體。`,'dmg',true)}if(c.ok)out(rule.mode==='delay'?`${nm(p)}撐過了這一段，身體的負擔暫時沒有惡化。`:`${nm(p)}及時穩住呼吸，這次的影響減輕了。`,'good',true)};
    if(!e.entered){e.entered=true;await apply(RESIST_EFFECTS.chlorine,3)}
    e.minutes+=left;const n=Math.floor(e.minutes/30);e.minutes-=n*30;if(n)await apply(RESIST_EFFECTS.chlorineLong,3*n)}
}
/* v0.56.0 醫院地下室「空氣」（PROPOSAL_HOSPITAL 第三層）：備用發電機開著、排風機沒修好，廢氣越積越重。
   廢氣主要是一氧化碳，防毒面具的濾毒罐擋不住（主人 2026-11-23 14:54 選 B：地下室另外是污染區，面具擋的是那個）。
   每 30 分鐘一階段：每個人擲體質抵抗，成功減半；生命最低留 1，同加氯室。發電機每響一小時，警戒 +1。 */
RESIST_EFFECTS.exhaust={st:'CON',dc:12,mode:'reduce',label:'抵抗廢氣'};
const HSP_AIR=['頭開始痛了，太陽穴一跳一跳的。','胃裡一陣一陣地噁心，手指尖有點麻。','眼前的東西開始晃，腳步踩不太穩。','嘴唇發麻，一直想睡。'];
const hspGen=()=>!!(G&&G.flags.hgen&&!G.flags.hgenoff&&!pwNow()&&!G.flags.acru);
const hspLit=()=>!!(G&&(pwNow()||G.flags.acru||hspGen()));
async function hspAir(min){if(!G||G.lv!=='OB'||!min||!hspGen())return;
  G.hgA=(G.hgA||0)+min;while(G.hgA>=60){G.hgA-=60;out('發電機一直在響，整個地下室都聽得見。','rule',true);addAlarm(1,null)}
  if(G.flags.hvent){G.hgT=0;return}
  G.hgT=(G.hgT||0)+min;
  while(G.hgT>=30){G.hgT-=30;G.hgS=(G.hgS||0)+1;const s=G.hgS;
    for(const p of able()){
      if(maskWorn(p)&&!p.hgMask){p.hgMask=1;out(`${MP()?nm(p)+'：':''}面罩擋得住太平間的味道，擋不住發電機的廢氣。`,'rule',true)}
      out(`${MP()?nm(p)+'：':''}${HSP_AIR[Math.min(HSP_AIR.length-1,s-1)]}`,'dmg',true);
      const c=await resistCheck(p,RESIST_EFFECTS.exhaust,{amount:Math.min(8,2*s)});
      if(c.ok)out(`${nm(p)}及時穩住呼吸，這次的影響減輕了。`,'good',true);
      if(c.amount){p.hp=Math.max(1,p.hp-c.amount);out(`${nm(p)}吸進了廢氣。生命 −${c.amount}。`,'dmg',true)}}}}
// 濾罐狀態只講大概，不寫數字
const mfTxt=p=>!(p.mf>0)?(hasI(p,'filter')?'沒有裝濾罐（背包裡有）':'沒有濾罐'):p.mf>FILTER_MIN*.66?'濾罐還很新':p.mf>FILTER_MIN*.33?'濾罐用了一半左右':'濾罐快用完了';
/* ================= 城市與天數（v0.9.0） =================
   一局 7 天。G.sch：本局各事件發生的時間（G.clock 的分鐘數），開局時決定，小範圍浮動。
   事件依序觸發：停電 → 撤離廣播 → 撤離車離開 → 劫匪 → A.C.R.U. 影子 → 滅菌作戰 → 旅館開始燒 → 預警 → 燃燒彈（硬截止）。 */
// v0.41.0 五個世界階段（主人 2026-11-20，docs/OUTSIDE_MAP_SPEC.md 第 2 節）。
// v0.54.0 一局 12 天（主人 2026-11-23：地圖還不夠深，30 天會變成到處逛）：①爆發 1～2 ②封鎖 3～4 ③失序 5～7 ④變異 8～9 ⑤滅菌 10～12
const DAYS=12;
const STAGES=[1,3,5,8,10];
const wStage=(d=dayN())=>STAGES.filter(x=>d>=x).length||1;
const atm=(d,h)=>(d-1)*1440+Math.round(h*60)-t0();
function makeSched(){const df=(G.opts&&G.opts.diff)||'normal';const r=(d,a,b)=>atm(d,a)+rnd(0,Math.round((b-a)*60));
  // v0.15.0 一局 10 天（主人 2026-11-14）：影子期第 6 天、A.C.R.U. 秘密介入第 8 天（旅館被佔領，不再燒）、第 10 天清晨燃燒彈
  const s={blackout:df==='hard'||df==='real'?r(2,17,20):r(2,20,23),nosignal:r(3,6,8),broadcast:r(3,8,10),nowater:r(4,8,16),evac:atm(5,6),evacgone:atm(5,7),
    raid:df==='hard'||df==='real'?r(5,17,19):atm(6,7),shadow:r(8,5,7),sweep:r(10,5,7),curfew:atm(11,20),warn:atm(DAYS,5),fire:atm(DAYS,6)};
  return s}
const CITY_EV=['blackout','nosignal','broadcast','nowater','evacgone','raid','shadow','sweep','curfew','warn','fire'];
// 事件池的條件：d0／d1 天數範圍、need 旗標
// v0.55.0（主人 2026-11-23）：危險地點抽不到商人。商人事件只在有休息點的地方、營地、地鐵站
const evShop=e=>(e.c||[]).some(c=>c.ok&&c.ok.r&&c.ok.r.shop);
let MERCH_L=null;
const merchOk=L=>{if(!MERCH_L){MERCH_L=new Set(['CA','U','BM']);for(const n of Object.values(N))if(n.rest)MERCH_L.add(n.L)}return MERCH_L.has(L)};
function evCands(nd){const ch=LV[nd.L].ch||1;let m=EVPOOL.map((e,i)=>i).filter(i=>(EVPOOL[i].ch||1)===ch&&evOk(EVPOOL[i])&&(!EVPOOL[i].at||EVPOOL[i].at.includes(nd.at||nd.L))&&(!evShop(EVPOOL[i])||merchOk(nd.L)));
  // v0.41.0 夜間巡邏（curfew）：晚上在街上只會撞見 A.C.R.U.
  if(ch===2&&G.flags.curfew&&isNight()){const a=m.filter(i=>EVPOOL[i].need==='acru');if(a.length)m=a}const zm=m.filter(i=>EVPOOL[i].z===nd.L);return zm.length?zm:m.filter(i=>!EVPOOL[i].z)}
const evOk=e=>(!e.d0||dayN()>=e.d0)&&(!e.d1||dayN()<=e.d1)&&(!e.need||flagOk(e.need))&&(!e.hide||!flagOk(e.hide))&&(!e.stg||e.stg.includes(hotelStage()));
async function cityTick(){if(!G.sch)return false;G.fired=G.fired||{};
  for(const k of CITY_EV){if(G.fired[k]||G.clock<G.sch[k])continue;G.fired[k]=1;if(await cityEvent(k))return true}
  return false}
async function cityEvent(k){const real=DF().num===0;
  if(k==='blackout'){G.flags.blackout=1;snd('click',.6);out('啪的一聲，所有的燈同時熄了。冰箱的嗡嗡聲停了，遠處的警報器也停了。整座城市一下子安靜得可怕。<b>停電了</b>：室內更暗；沒有裝手電筒且沒有夜貓子天賦時，有效感知再 −1。','rule')}
  else if(k==='nosignal'){G.flags.nosignal=1;out('手機的訊號格一格一格掉光，最後只剩「無服務」三個字。網路也斷了。從現在起，只能靠收音機、無線電，還有遇到的人打聽消息。','rule')}
  else if(k==='nowater'){G.flags.nowater=1;G.flags.tapoff=1;if(!G.flags.citywater)out('牆裡的水管咕嚕咕嚕響了一陣，然後安靜了。停電之後水壓一天比一天低，到今天，整座城市的水龍頭都轉不出水了。<b>停水了</b>。','rule')}
  else if(k==='broadcast'){G.flags.evacinfo=1;out(real?'街上的廣播車一遍一遍地放著同一段錄音：「市政府將在後天一早進行最後一次撤離，請民眾前往街區北口檢查站集合，由國民兵護送出城。」錄音很舊，雜訊很多。':'街上的廣播車一遍一遍地放著同一段錄音：「最後一班撤離車將於<b>後天早上六點</b>從街區北口檢查站出發。請攜帶身分證件，所有人都要接受檢查。」','rule')}
  else if(k==='evacgone'){G.flags.evacgone=1;out('北邊傳來一長串喇叭聲，然後是引擎聲，越來越遠。最後一班撤離車開走了。','rule')}
  else if(k==='raid'){G.flags.raiders=1;out('秩序撐不住了。街上開始有人成群結隊地砸門、搶東西，有些人手上有刀，有些人有槍。從現在起，街上不只有感染者。','rule')}
  else if(k==='shadow'){G.flags.shadow=1;out('天快亮的時候，一排沒有任何標示的黑色車輛無聲地開過街區，沒有開燈，也沒有停。車窗是黑的。','rule')}
  // v0.15.0 A.C.R.U. 不公開：第 8 天起秘密介入（控制、滅口、銷毀證據）；不廣播、不幫街區接電，旅館被佔領
  else if(k==='sweep'){G.flags.acru=1;out('天還沒亮，街上傳來一長串沒有開燈的車隊引擎聲。沒有廣播，沒有警笛。之後的一整個早上，你聽見好幾個地方響起短促的槍聲，每一次都只響幾下，就安靜了。','rule')}
  else if(k==='curfew'){G.flags.curfew=1;out('天黑之後，街上多了一種聲音：沒有開燈的車慢慢開過去，停一下，再往前開。手電筒的光偶爾從窗戶掃進來。從現在起，<b>晚上在街上</b>很容易撞見那些穿黑色制服的人。','rule')}
  else if(k==='warn'){G.flags.warn=1;if(SLPING)SLPWAKE=1;out('東邊的天空開始泛白。很高很高的地方，傳來飛機引擎低沉的聲音，不只一架。','rule')}
  else if(k==='fire'){await fireEnding();return true}
  if(k==='blackout'||k==='raid'||k==='sweep')hotelAuto();
  push();draw();return false}
// 燃燒彈：最後一天（第 DAYS 天）清晨還在地面
const FIRE_END={lab:'天亮了。燃燒彈打不進這麼深的地底，可是地面上的火把空氣抽走了。通風口先是灌進熱風，然後是濃煙，白色的走廊一段一段暗下去。',wp:'天亮了。淨水廠的沉澱池映著天上的火光，一池一池亮起來，像一排鏡子。燃燒彈落在管理大樓上，玻璃全碎了，水面上漂滿了灰。',pp:'天亮了。南岸的兩根煙囪是整座城市最高的東西，第一波燃燒彈就是對著它們落下來的。廠房的鐵皮屋頂一片一片掀開，裡面的機器還在轉。',camp:'天亮了。營地的帳篷早就拆光了，只剩那根煙囪還立在空地中間。第一顆燃燒彈落下來的時候，你們正站在它的影子裡。',
  base:'天亮了。基地早就撤空了，閘門開著，停機坪上只剩一台油罐車。第一團火落在油罐車旁邊，整片水泥地一下子變成白色的。',
  street:'天亮了。第一顆燃燒彈落在北口檢查站，接著是第二顆、第三顆。火從路口往四面八方推過來，比任何人能跑的都快。你最後看見的，是那個「……MALL」的招牌在火裡一個字母一個字母地被吞掉。',
  hotel:'天亮了。燃燒彈落在旅館四周的街區，火很快連成一片。旅館的外牆擋住了火，擋不住煙：濃煙從碎掉的大廳玻璃門灌進來，順著樓梯間一層一層往上爬。走廊上的煙霧偵測器同時尖叫，電池一個接一個耗盡。303、305、306 的門，再也沒有人來敲。',
  safe:'你們把門堵好，以為這裡夠安全。天亮的時候，屋頂傳來一聲悶響，接著整片天花板都紅了。門外的火聲，比任何感染者都大。'};
async function fireEnding(){if(G.over)return;const nd=N[G.node]||{};const key=(LV[G.lv]||{}).fire||(nd.rest?'safe':(LV[G.lv]||{}).ch===1?'hotel':'street');
  G.fight=null;G.over={dead:1,fire:1,mad:0,text:FIRE_END[key]};G.phase='over';stopCd();dropSave();{const d=shardCalc(null);for(const k of Object.keys(d))d[k]+=(G.bank[k]||0);G.over.sh=d}
  for(const p of G.players)if(!p.dead){p.dead=1;p.hp=0}
  await flush();stopBgm();snd('mimpact',1,2000);hd(`第 ${DAYS} 天・清晨`);out(G.over.text,'dmg')}
async function tickAll(){
  for(const p of able()){
    p.nT++;
    if(p.pk>0)p.pk--;
    if(p.inf>=40&&RNG()<.25)out((MP()?nm(p)+'：':'')+pick(['額頭燙得嚇人。','傷口周圍的皮膚開始發黑。','手指不聽使喚地抽動了一下。','突然很想咬點什麼。這個念頭讓人自己都嚇了一跳。']),'dmg');
    if(p.bleed>0){p.hp-=1;out(`${MP()?nm(p)+'的':''}傷口還在流血。生命 −1。`,'dmg');if(RNG()<.35){p.bleed--;out(p.bleed?'流血稍微緩和了一些。':'傷口的血自己慢慢止住了。','sys')}}
  }
  return !(await deathCheck());
}

/* ================= 節點流程 ================= */
let busy=false;const RQ=[];
async function run(fn){
  if(G&&G.over&&!fn.okOver)return;
  if(busy){RQ.push(fn);return}
  busy=true;if(G)G.busy=1;skipType=false;push();draw();
  try{await fn()}catch(e){console.error(e)}
  finally{busy=false;if(G)G.busy=0;reportEffects();await flush();push();draw();if(RQ.length)run(RQ.shift())}
}
const curNode=()=>G.ev!=null?EVPOOL[G.ev]:N[G.node];
/* v0.38.0 區域裡每個房間能翻找的次數有限（人數，最少 2 次）；用完剩下的搜尋點位消失，只留出口。
   會設旗標的選項（鑰匙、密碼之類劇情用）不算也不會被藏，避免卡關。 */
const zBudgetMax=()=>Math.max(2,able().length);
const zSpent=()=>(G.zb&&G.zb[G.node])||0;
const zIsSearch=c=>!c.zback&&!c.stay&&!c.go&&!(c.ok&&c.ok.go)&&!(c.ok&&c.ok.r&&c.ok.r.flag)&&!(c.ng&&c.ng.go);
// 走過的房間、往回走的出口一律封死：旅館只能往前（回訪旅館另有條件式入口）
function zSeal(cs){if(!G||G.ev!=null||!ZN[G.node]||ZN[G.node].role!=='hub')return cs;
  return cs.map(c=>c.zp&&((c.zp.k==='room'&&G.flags['v_'+c.zp.room]&&!(c.once&&c.keep&&G.used&&G.used[usedKey(c)]))||c.zp.k==='back')?{...c,_hid:1}:c)}
function zBudget(cs){if(!G||G.ev!=null||!ZN[G.node]||!['room','hub'].includes(ZN[G.node].role)||zSpent()<zBudgetMax())return cs;
  return cs.map(c=>(zIsSearch(c)||(c.zp&&c.zp.k==='room'))&&!(c.once&&c.keep&&G.used&&G.used[usedKey(c)])?{...c,_hid:1}:c)}
const choices=()=>xpCh(trustCh(darCh(rtView(zBudget(zSeal(zView(searchChoices(curNode()))))))));
// 不搬動原選項索引：快速翻留在原位置，繼續仔細翻附加在陣列尾端（_deepOf 指回原位置）。
const SEARCH_CACHE=new WeakMap();
function canSearch(c){
  if(!c||c.job||c.tf||(c.k&&c.k!=='PER')||c.t==='sleep'||!/(翻|搜|找)/.test(c.l)||/翻過|不要找|快速/.test(c.l))return false;
  const o=c.ok,r=o&&o.r;
  if(!r||!r.items||o.go||c.go||o.fight||o.qte||o.hz||o.code)return false;
  if(['fuse','diesel','spreader','gloves'].some(k=>r.items[k]))return false;
  if(Object.keys(r).some(k=>!['items','gear','mag','usd','usdAll'].includes(k)))return false;
  const units=Object.values(r.items).reduce((a,n)=>a+n,0);
  return units>1||!!r.gear||!!r.usd||!!r.usdAll;
}
// v0.55.0 搜索改成逐步深入（主人 2026-11-23 選 A）：每個搜索點先只有「翻○○」（很快、不檢定、拿明顯的一樣、聲音小）；
// 翻完才出現「繼續仔細翻○○」（要一陣子、要檢定、聲音大、拿藏起來的其他東西）。繼續仔細翻不算一次選擇（不佔走廊的次數）。
const deepLabel=c=>{if(c.dl)return c.dl;const o=c.l.replace(/^仔細/,'').replace(/^(不管它，先|到|在|從)/,'').replace(/^(翻找|翻開|翻翻|翻一翻|翻|搜|找)/,'').replace(/(找東西|裡翻找|翻找|翻看看|看看|裡找找|裡找|找找)$/,'');return '繼續仔細翻'+(o&&o!=='東西'?o:'這裡')};
function searchChoices(n){
  if(!n||!n.c)return [];
  if(SEARCH_CACHE.has(n.c))return SEARCH_CACHE.get(n.c);
  if(isV2(n.L)){SEARCH_CACHE.set(n.c,n.c);return n.c}/* v0.59.0 選擇卡地點：搜索點一開始就三選一，沒有繼續仔細翻 */
  const extra=[];
  const cs=n.c.map((c,i)=>{
    if(!canSearch(c))return c;
    const {k,d,ng,...q}=c;
    extra.push({...c,sign:undefined,l:deepLabel(c),k:c.k||'PER',d:c.d||11,s:undefined,once:1,_searchBase:500+i,_deepOf:i,_searchMode:'careful',ng:c.ng||{t:'你又翻了很久，沒有再找到別的東西。'}});
    return {...q,l:c.l.replace(/^仔細/,''),s:undefined,once:1,_searchBase:i,_searchMode:'quick'};
  });
  const result=cs.concat(extra);SEARCH_CACHE.set(n.c,result);return result;
}
// 快速翻：拿一樣明顯的東西，記下拿了什麼，繼續仔細翻的時候扣掉
const sqKey=b=>G.node+(G.ev!=null?'e'+G.ev:'')+'|'+b;
function quickSearchRes(res,c){
  const r=res.r||{},keys=Object.keys(r.items||{}).filter(k=>r.items[k]>0);
  if(!keys.length)return res;
  const k=pick(keys),loot={...r,items:{[k]:1}};
  delete loot.gear;delete loot.mag;delete loot.usd;delete loot.usdAll;
  if(c){G.sq=G.sq||{};G.sq[sqKey(c._searchBase)]=k}
  return {...res,t:'你很快翻了一下，先拿走最明顯的那一樣。',r:loot};
}
function deepSearchRes(res,c){
  const r=res.r||{};const k=G.sq&&G.sq[sqKey(c._deepOf)];if(!k||!r.items||!r.items[k])return res;
  const items={...r.items};items[k]--;if(items[k]<=0)delete items[k];
  const loot={...r,items};if(!Object.keys(items).length)delete loot.items;
  return {...res,r:loot};
}
// 這個搜索點快速翻過了沒（繼續仔細翻要在快速翻之後才出現）
function sqDone(c){const b=c._deepOf;const st=G.ev==null&&N[G.node]&&N[G.node].sr&&G.rs&&G.rs[G.node];if(st&&st.u[b])return true;return !!(G.used&&G.used[sqKey(b)])}
function reqList(c){return c.req?(Array.isArray(c.req)?c.req:[c.req]):[]}
// v0.29.0（主人 2026-11-17）：劇情選項要的道具要在同一個人身上（兩樣的也是），由身上有的人來做；可以先用互給物品拿過來
function reqHolders(c){const rs=reqList(c);return able().filter(p=>c.reqAny?rs.some(k=>hasI(p,k)):rs.every(k=>hasI(p,k)))}
function reqWhy(c){const rs=reqList(c),ns=rs.map(nameOf).join(c.reqAny?'或':'、');return !c.reqAny&&rs.length>1&&rs.every(tHas)?ns+'要在同一個人身上':'需要'+ns}
// 選人時能選誰：有要道具的選項只列身上有的人
function rollEl(c){let el=ctl();if(c&&c.blu){const w=bluWho(c.blu);el=el.filter(p=>w.includes(p))}if(!reqList(c).length)return el;const h=reqHolders(c);return el.filter(p=>h.includes(p))}
function teamCount(k){return able().reduce((a,p)=>a+(p.items[k]||0),0)}
// 美金：每個人身上各自帶，付錢時從帶頭的人開始扣，不夠再扣其他人
const teamUsd=()=>able().reduce((a,p)=>a+(p.usd||0),0);
function payUsd(n,first){for(const p of [first,...able().filter(q=>q!==first)]){if(!p||n<=0)continue;const x=Math.min(n,p.usd||0);p.usd-=x;n-=x}}
function usedKey(c){const i=c._searchBase!=null?c._searchBase:choices().indexOf(c);return G.node+(G.ev!=null?'e'+G.ev:'')+'|'+i}
function choiceOk(c){
  if(c._hid||c._dup||zUsed(c))return false;
  if(c.reqN&&Object.entries(c.reqN).some(([k,q])=>teamCount(k)<q))return false;
  if(c.usd&&teamUsd()<c.usd)return false;
  if(reqList(c).length&&!reqHolders(c).length)return false;
  if(c.karma&&able().some(p=>(p.karma||0)<c.karma))return false;
  if(c.fat&&!able().some(p=>(p.fat||0)>=c.fat))return false;
  if(c.need&&!flagOk(c.need))return false;return true}
function visible(c){if(c._hid||c._dup)return false;if(c.blu&&!bluWho(c.blu).length)return false;if(c.vis&&![].concat(c.vis).every(flagOk))return false;if(c._deepOf!=null&&!sqDone(c))return false;if(c.quiet&&G&&G.lv&&ALV().qh)return false;if(c.stg&&!c.stg.includes(hotelStage()))return false;if(c.hot!=null&&!!c.hot!==hotNow())return false;if(c.night&&!isNight())return false;if(c.once&&G.used&&G.used[usedKey(c)])return !!c.keep;if(c.job&&!G.players.some(p=>!p.dead&&!p.away&&teamHere(p)&&[].concat(c.job).includes(p.kind)))return false;if(c.hide&&flagOk(c.hide))return false;if(c.need&&!flagOk(c.need)&&!c.req&&!c.lock)return false;return true}
function nameOf(k){return k==='gun'?'槍械':k.startsWith('g:')?WEAP[k.slice(2)].n:ITEMS[k].n}
async function enterNode(id){
  if(await groundWait(id))return;
  id=hotelDecision(id);
  // 這個地方沒有合適的隨機事件就直接過去，不硬抽不合理的
  // v0.59.0 抽牌格：這一局有開的格子從牌庫抽一張卡（做完接回 G.dk.ret），沒開的、抽不到的跳過
  dkPrep(N[id]&&N[id].L);
  if(N[id]&&N[id].xpm)id=xpGen(N[id].L);/* v0.63.0 起：真的走進去才決定下一個情境（v0.64.0 每一層各有一個記號節點） */
  for(let n=0;n<16;n++){const s=N[id];if(s&&s.slot){if(dkOn(id)){if(s.fork){const D=dkSt();if(!(D.fk&&D.fk.id===id))dkFork(id);if(D.fk)break}else if(s.seg){const d=dkFork(id,1)[0];if(d){if(s.intro&&!G.flags['in_'+id]){G.flags['in_'+id]=1;out(s.intro,'',true)}forkTake(id,d,[]);id=d;break}}else{const d=dkDraw(id);if(d){G.dk.ret=s.next;id=d;break}}}id=s.next;continue}
    if(!rtSkip(id))break;if(N[id].sr&&srLeft(id))out('時間不多了，沒辦法每一間都翻。該往前走了。','rule');id=N[id].next}
  AUDIO_MOVING=true;stopAmbience();
  // v0.24.1：離開區域前先跑完那一層還沒發生的隨機事件；事件結束（走到原本的出口節點）時接回原本要去的地方
  if(G.zevGo){const zr0=ZN[id];if(zr0&&zr0.z===G.zevGo.z&&zr0.role==='join'){id=G.zevGo.to;G.zevGo=null}else if(!zr0||zr0.z!==G.zevGo.z)G.zevGo=null}
  if(!G.zevGo&&!G.guided)id=zLeave(id);
  if(END[id])return ending(id);
  const from=G.node;id=zRoute(id);
  const nd=N[id];if(!nd){console.error('no node',id);return}
  const afterScene=[];
  // v0.24.1 主人：同一個區域裡換場景前停一拍，讓上一段的聲音、文字收尾（突然的事件停很短）
  if(from&&G.lv===nd.L&&G.ev==null&&!(ZN[id]&&ZN[id].role==='hub'&&G.flags['v_'+id])){await flush();await wait((nd.pace==='sudden'?350:nd.pace==='slow'?1600:1000)*Math.max(.4,UI.spd)*(FAST?.3:1))}
  // v0.24.0：區域畫面。走到 hub 就算走過這個區域；同一個區域裡回到 hub 不算往前走（不再扣流血、吸入粉末）
  const zr=ZN[id],seen=!!G.flags['v_'+id];const soft=!!zr&&zr.role==='hub'&&seen&&!!ZN[from]&&ZN[from].z===zr.z;
  if(zr&&zr.role==='hub'){G.zd=G.zd||{};G.zd[zr.z]=1;G.flags['zd_'+zr.z]=1;for(const j of ZONES[zr.z].join)G.flags['v_'+j]=1}
  if(ROUTE[nd.L]){G.route=G.route||[];if(!G.route.includes(nd.L))G.route.push(nd.L);else if(nd.L!==G.lv)console.warn('單向路線：回到走過的地點',nd.L,'←',from)}
  if(nd.L!==G.lv){
    const first=G.lv==null;const prevLv=G.lv;G.lv=nd.L;G.lvSeen=G.lvSeen||[];const fresh=!G.lvSeen.includes(nd.L);if(fresh){G.lvSeen.push(nd.L);G.levels++}if(!first)zSwap(prevLv,nd.L);push();draw();await flush();
    const nch=LV[nd.L].ch||1;if(nch!==G.ch){G.ch=nch;await chapterCard(nch)}else{
      if(!first){
        const cue=movementSound(prevLv,nd.L);snd(cue,cue==='stairs'?.8:.55);
      }
    }await card(nd.L);
    // v0.23.2：換區域時先讓場景文字出來，系統說明放在後面；區域標題由場景標題代替，不再重複印一次。
    if(fresh&&LV[nd.L].rule)afterScene.push(()=>out(`環境：${esc(LV[nd.L].rule)}`,'rule',true));
    if(!first&&fresh){teamXP(1);afterScene.push(()=>{const ps=able().filter(p=>!p.mad&&(p.fe||0)>0);if(!ps.length)return;out(MP()?'換了個地方，大家稍微喘了口氣。':'換了個地方，稍微喘了口氣。','good',true);for(const p of ps)relax(p,10,true)})}
    if(typeof lateJoin==='function')lateJoin();
    for(const p of G.players)if(p.down&&!p.dead&&!p.leftBehind&&!p.evacCarry&&DF().wake){p.down=0;if(p.mad){p.mad=0;setFear(p,90)}p.hp=Math.max(1,Math.ceil(p.max*.25));out(`${nm(p)}咳了幾聲，慢慢撐著牆站了起來。生命回到 ${p.hp}。`,'good')}
  }else if(from&&from!==id){
    snd('step',.55);/* v0.71.2 同層換節點播腳步（換層仍走上面的 stairs／step；略過的中間格不另外播） */
  }
  if(from&&from!==id){for(const p of able()){woundUse(p,['leg']);await woundDeteriorate(p)}}
  G.node=id;G.gwOk=null;G.ev=null;G.audioVisit=(G.audioVisit||0)+1;G.audioEnteredAt=Date.now();G.votes={};G.rv={};G.pc=null;/* v0.21.0：地上的東西留在原地，回來還撿得到 */G.grounds=G.grounds||{};if(G.gnode&&G.gnode!==id)G.grounds[G.gnode]=G.ground.length?G.ground:undefined;if(G.gnode!==id)G.ground=G.grounds[id]||[];G.gnode=id;G.flags['v_'+id]=1;xpSync(id);if(nd.onEnter)await nd.onEnter();
  if(nd.ev){const ch=LV[nd.L].ch||1;const mine=evCands(nd);const pool=mine.filter(i=>!G.evSeen.includes(i));const i=pool.length?pick(pool):pick(mine);G.evSeen.push(i);G.ev=i;if(EVPOOL[i].id==='rain')beginRainAudio();out(EVPOOL[i].t,'lore');if(EVPOOL[i].audio)snd(EVPOOL[i].audio)}
  else if(seen&&zr&&(zr.role==='hub'||(zr.role==='room'&&zDone(zr.z)))){hd(nd.n);out(`你回到${/^\w/.test(nd.n)?' ':''}${nd.n}。`,'lore')}
  else if(seen&&nd.sr){hd(nd.n);if(from!==id)out(`你回到${/^\w/.test(nd.n)?' ':''}${nd.n}。`,'lore')}
  else{hd(nd.n+(CKIND[nd.kind]?'　｜'+CKIND[nd.kind]:''));out(nd.t,'lore');if(nd.tx){const x=nd.tx();if(x)out(x,'lore')}if(nd.tm)outMe(G.players.filter(p=>p.kind==='maggie'&&teamHere(p)),nd.tm,'lore');if(nd.audio)resultAudio({audio:nd.audio})/* v0.67.0 場景描寫裡已經發生的聲音（槍聲、無線電） */}
  for(const f of afterScene)f();
  if(id==='WP5')G.flags.wpfail=0;AUDIO_MOVING=false;syncAmbience();if(id==='A2')snd('woodimpact',1,2400);
  syncCodex(G,true);reportEffects();reportGround();
  // v0.57.0 地下（G）改成污染區（fx.toxic，照時間），不再每走一步扣
  {const fx=LV[G.lv].fx||{};
   if(fx.alarmNode&&!G.flags.dooroff)addAlarm(fx.alarmNode,null);
   if(fx.infNode){for(const p of able())addInf(p,G.flags.drypath?0:fx.infNode);if(!G.flags.drypath)out(`冰冷的積水漫過腳踝。感染 +${fx.infNode}。`,'dmg',true)}
   if(fx.spot&&!G.flags.dronegap&&RNG()<fx.spot){out('一道白光從頭頂掃過來，停在你身上。無人機的擴音器響了。','bad');addAlarm(3,null)}
   // 自己修好配電站之後：夜裡路燈把人照出來
   if(G.flags.powerfix&&!G.flags.acru&&isNight()&&(LV[G.lv].ch||1)===2&&!LV[G.lv].indoor&&RNG()<.35){out('路燈把整條街照得一清二楚。有東西看見你們了。','bad');addAlarm(2,null)}
   if(fx.toxic&&!G.flags['tx_'+G.lv]){G.flags['tx_'+G.lv]=1;out('這裡的空氣不對勁，帶著一股甜膩的霉味。<b>污染區</b>：待在這裡越久，感染累積越多；戴著裝了濾罐的防毒面具就不會吸進去。','rule')}}
  if(!soft&&!(await tickAll()))return;
  rejoinStranded(G.lv);
  const gd=G.guided;G.guided=0;if(gd)darArrive(id);
  if(!gd&&await alarmCheck(null,true))return;
  if(!gd&&await hazard(nd))return;
  makeHints();G.phase='node';startCd();autoSave();
}
/* ---- 察覺（v0.12.1，主人 2026-11-13）：不是每個地方、每個選項都有徵兆；每個徵兆有自己的門檻（被動感知＝10＋感知），
   只有感知夠的人看得到，內容刻意模糊（交談聲可能是商人、事件，也可能是衝突）。看到的人可以按「告知」讓隊友也看到。
   劇情或職業專屬的選項可以寫 sign:{t:'文字',dc:門檻}，那一條一定會有徵兆。 ---- */
const HINT={beast:['那個方向有拖行的聲音。','那邊太安靜了。','空氣裡有一股說不上來的味道。','地上有一道拖過的痕跡。'],
 voice:['那邊傳來交談的聲音。','那邊好像有人。','有腳步聲，停了一下，又走遠了。'],
 quiet:['那邊很安靜。','那邊太安靜了。'],
 thing:['那邊好像有什麼東西。','角落有東西反了一下光。','那邊的東西被翻動過。'],
 risk:['這件事好像沒有看起來那麼簡單。','那邊的地面看起來不太穩。']};
const SIGN_DC={beast:14,voice:13,quiet:12,thing:12,risk:13};
function signFor(c){if(c.sign)return {t:c.sign.t,dc:c.sign.dc||12,fixed:1};
  const okR=c.tb?(c.tb.find(r=>r.g==='good')||c.tb[0]):c.ok,ngR=c.tb?c.tb.find(r=>r.g==='bad'):c.ng;
  const rs=c.tb?c.tb.slice():[c.ok,c.ng].filter(Boolean);const dest=c.go||(rs.find(r=>r.go)||{}).go;const nd=dest&&N[dest];
  let k=null;const f=rs.map(r=>r.fight).find(Boolean);
  if(f)k=(f.names||[]).some(n=>FOES[typeOfName(n)].human)?'voice':'beast';
  else if(nd&&nd.trade)k='voice';
  else if(okR&&okR.r&&(okR.r.items||okR.r.gear)&&!c.stay)k='thing';
  else if(ngR&&ngR.p&&((ngR.p.hp||0)<0||(ngR.p.inf||0)>0))k='risk';
  else if(nd&&nd.rest)k='quiet';
  if(!k)return null;return {t:pick(HINT[k]),dc:SIGN_DC[k]+rnd(-1,2)}}
// 被動感知：10＋感知（含環境、恐懼等修正）＋觀察入微 2＋先察覺 3
const passPer=p=>10+statMod(p,'PER')+(tr(p,'keen')?2:0)+(hasSk(p,'sense')?3:0);
function makeHints(){G.hint={};G.told={};const cs=choices();const sg={};
  cs.forEach((c,i)=>{if(!visible(c))return;const s=signFor(c);if(s&&(s.fixed||RNG()<.35))sg[i]=s});
  for(const p of able()){if(fstg(p)>=2)continue;const v=passPer(p);const h={};for(const [i,s] of Object.entries(sg))if(v>=s.dc)h[i]=p.kind==='dar'?darSay(s.t):s.t;if(Object.keys(h).length)G.hint[p.pid]=h}}
// 告知：把自己察覺到的徵兆說給隊友聽
function tell(p,i){const h=G.hint&&G.hint[p.pid]&&G.hint[p.pid][i];if(!h||G.phase!=='node')return false;G.told=G.told||{};if(G.told[i])return false;G.told[i]={pid:p.pid,t:h};out(`${nm(p)}：「${h}」`,'sys');push();draw();return true}
/* ---- 投票 ---- */
function voters(){return live().filter(p=>!p.mad)}
function vote(pid,i){
  if(G.phase!=='node'||busy||G.over)return;if(P(pid)&&P(pid).mad)return;const c=choices()[i];if(!c||!visible(c)||!choiceOk(c))return;
  if(xpSplit()&&G.votes[pid]!==i&&!xpSoloOk(pid,i)){sfx('click',.2);return}/* v0.63.0 分頭做：同一個地方已經有隊友在翻 */
  // v0.23.2：再點一次自己投的選項＝取消投票（所有人都投完就立刻結算，來不及取消）
  if(G.votes[pid]===i){delete G.votes[pid];sfx('click',.3);push();draw();return}
  G.votes[pid]=i;sfx('click',.4);push();draw();
  if(voters().every(p=>G.votes[p.pid]!=null))resolveVote();
}
let TIE=false;
function tally(v,valid){TIE=false;const cnt={};for(const k of Object.values(v))cnt[k]=(cnt[k]||0)+1;const keys=Object.keys(cnt);if(!keys.length)return valid.length?pick(valid):null;const mx=Math.max(...keys.map(k=>cnt[k]));const top=keys.filter(k=>cnt[k]===mx);TIE=top.length>1;return pick(top)}
function resolveVote(){
  stopCd();if(xpSplit()&&Object.values(G.votes).some(i=>choices()[i]&&choices()[i].solo)){G.phase='busy';run(xpSplitResolve);return}
  const cs=choices();const valid=cs.map((c,i)=>i).filter(i=>visible(cs[i])&&choiceOk(cs[i]));
  const i=+tally(G.votes,valid);if(isNaN(i))return;
  const tie=TIE;
  const actor=voters().filter(p=>G.votes[p.pid]===i&&!p.down)[0]||ctl()[0];
  G.phase='busy';
  run(async()=>{if(MP()&&tie)out('票數相同，最後由運氣決定。','sys',true);await doChoice(i,actor)});
}
function rvote(pid,t){
  if(G.phase!=='roller'||busy||G.over)return;const tp=P(t);if(!tp||tp.dead||tp.down||tp.mad)return;if(!rollEl(choices()[G.pc]).includes(tp))return;
  if(G.rv[pid]===t){delete G.rv[pid];sfx('click',.3);push();draw();return}
  G.rv[pid]=t;sfx('click',.4);push();draw();
  if(voters().every(p=>G.rv[p.pid]!=null))resolveRoller();
}
function resolveRoller(){
  stopCd();const c=choices()[G.pc];let t;const el=rollEl(c);const pool=el.length?el:ctl();
  if(Object.keys(G.rv).length)t=tally(G.rv,[]);else t=c.k?pool.reduce((a,b)=>statMod(b,c.k)>statMod(a,c.k)?b:a).pid:pool[0].pid;
  const roller=pool.includes(P(t))?P(t):pool[0];G.phase='busy';const i=G.pc;
  run(()=>c.k?doCheck(i,roller):doPlain(i,roller));
}
/* ---- 倒數 ---- */
let cdT=null;
function startCd(force){
  if(!MP()||G.over)return;
  if(G.opts.cd==='force'||force){const ms=(G.opts.sec||20)*1000;G.cd={end:Date.now()+ms,ms};clearTimeout(cdT);cdT=setTimeout(cdExpire,ms)}
}
function stopCd(){clearTimeout(cdT);cdT=null;if(G)G.cd=null}
function cdExpire(){if(!G||!G.cd)return;G.cd=null;
  if(G.phase==='node')resolveVote();else if(G.phase==='roller')resolveRoller();else if(G.phase==='fight')autoTurn();}
/* ---- 執行選項 ---- */
async function doChoice(i,actor){
  reseed(G.stp||0,G.node,G.ev==null?'':G.ev,i);/* v0.58.0 子種子：同一張卡、同一個選項，結果一樣 */
  const c=choices()[i];
  out(`<span class="me">▸ ${c.l}</span>${MP()?`<small class="who">　${esc(actor.name)}帶頭</small>`:''}`,'act',true);
  const el=rollEl(c);
  if(c.k){
    if(MP()&&el.length>1){G.phase='roller';G.pc=i;G.rv={};startCd();return}
    return doCheck(i,el[0]||ctl()[0]);
  }
  if((reqList(c).length||c.blu)&&el.length){if(MP()&&el.length>1){G.phase='roller';G.pc=i;G.rv={};startCd();return}actor=el.includes(actor)?actor:el[0]}
  return doPlain(i,actor);
}
// v0.42.0 睡覺分段走時間，碰到最後的轟炸警報會醒（SLPWAKE）；睡著時不累積疲勞
async function spendTime(c){const m=tMin(c);if(c.t!=='sleep'&&c.t!=='nap')return passTime(m);
  SLPING=1;SLPWAKE=0;SLP0=periodOf(hourN());let done=0;
  try{while(done<m&&!SLPWAKE){const s=Math.min(30,m-done);done+=s;if(await passTime(s))return true}}finally{SLPING=0}
  SLPM=done;return false}
// 撐不住了（疲勞 8 格）：在休息點有一半機會不小心睡著，自動小睡 4 小時
async function dozeCheck(){if(!G||G.over||G.phase!=='node'||G.fight||G.ev!=null||!isRestNode(G.node))return;
  const t=able().filter(p=>(p.fat||0)>=8);if(!t.length||RNG()>=.5)return;
  out(`${MP()?t.map(nm).join('、')+'撐不住了，':'你撐不住了，'}靠著牆一坐下就睡著了。`,'sys');
  if(await spendTime({t:'nap'}))return;out(wakeLine(),'sys');sleepFx(true);push();draw()}
function sleepFx(nap){const full=(nap?4:8)*60,m=SLPM==null?full:SLPM,k=Math.min(1,m/full),h=Math.floor(m/60);SLPM=null;
  for(const q of G.players){if(q.dead||!teamHere(q))continue;
    if(!nap){if(q.mad){q.mad=0;setFear(q,Math.min(q.fe||100,85));out(`${nm(q)}睡了一覺，醒來時眼神終於對得上焦了。`,'good',true)}if(q.down){q.down=0;q.hp=Math.max(q.hp,1)}}
    const hp=Math.min(q.max-q.hp,Math.ceil(q.max*(nap?.2:.5)*k));if(hp>0){q.hp+=hp;out(`${MP()?nm(q)+'：':''}生命 +${hp}。`,'good',true)}relax(q,Math.round((nap?15:35)*k));
    const f=q.fat||0;q.fat=Math.max(q.thi<=1?Math.min(2,f):0,f-h);q.tF=0}}
/* v0.71.2 劇情選項動作音：依選項文字配既有音效。規則從嚴，避免門口／門票／門禁等誤中。
   優先序：敲 → 撬 → 關門 → 開門 → 攀爬 → 翻找（drawer）。doPlain 無匹配時退回 rummage；doCheck 無匹配不另外播（避免蓋過或搶在骰子前面）。
   v0.71.4（主人 2026-11-29）：門本來就關著、只是頂住／抵住／扣門閂，或文字寫明沒有聲音（輕輕帶上），回傳 ''：不播門聲，也不退回翻找聲。
   doCheck 的開門／關門聲只在成功時播（失敗＝門沒開、沒關上）；敲、撬是嘗試本身的聲音，成敗都播。 */
function optionFoley(l,fallback){
  l=String(l||'');
  if(/頂住門|抵住門|扣上門閂|輕輕帶上/.test(l))return '';
  if(/在下舖睡|凱文的房門鎖上/.test(l))return '';/* 凱文宿舍：扣門鏈、椅子頂門把，門本來就關著（主人 2026-11-29 定案不播） */
  if(/敲/.test(l)&&!/有人在敲|在敲窗/.test(l)&&/敲([^，。：]{0,8})?(門|窗|牆|鐵捲門)/.test(l))return 'woodknock';
  if(/撬開|撬起|把.{0,8}撬|用.{0,8}撬/.test(l)&&!/^翻|^搜|翻被撬|從撬開的/.test(l))return 'woodknock';
  if(!/^叫/.test(l)&&/關([^門櫃箱冰]{0,6}門)|把([^，。]{0,8})門([^，。]{0,4})?(關|鎖|帶上|頂|拉上)|帶上門|鎖上門|把門頂回|把房門鎖上/.test(l))return 'doorclose';
  if(!/(^|，)(不|別|不要)開門/.test(l)&&!/^叫/.test(l)&&!/門禁|門票|門診|門鈴/.test(l)&&!/櫃/.test(l)&&/開門|推門|推開[^，。]{0,8}門|拉門|拉開[^，。]{0,6}(門|鐵捲門)|把[^，。]{0,8}門打開|打開[^，。]{0,8}門|踹門|破門|撞開[^，。]{0,6}門|扳開[^，。]{0,8}門|撐開[^，。]{0,10}門|把鐵捲門拉高|推推看[^，。]{0,6}門|鑰匙開[^，。]{0,4}門|開(邊門|側門)/.test(l))return 'dooropen';
  if(/(^|，)(進(廚房)?後門|從[^，。]{0,12}(後門|側門|大門|鐵門|維修門|連通門|員工專用門|鐵捲門)|鑽進鐵捲門|從鐵捲門)/.test(l)||/推開(維修門|大門)/.test(l)||/進\s*\d{3}：門/.test(l)||/^(員工專用門|雙開門|後門[，,])/.test(l)||/從撬開的.{0,6}門進去/.test(l)||(/門禁卡(打開|進)/.test(l)&&!/櫃/.test(l))||/刷門禁卡進/.test(l))return 'dooropen';
  if(/攀|爬/.test(l)&&!/爬起來/.test(l))return 'step';
  if(/翻|櫃|抽屜|箱|袋|架|找|搜/.test(l))return 'drawer';
  return fallback==null?null:fallback;
}
function optionFoleyVol(k){return k==='step'?.55:.6}
async function doPlain(i,actor){
  const c=choices()[i];
  if(MP()&&reqList(c).length)out(`由${nm(actor)}來。`,'sys',true);
  const foley=optionFoley(c.l,'rummage');if(foley)snd(foley,optionFoleyVol(foley),1800);
  if(await spendTime(c))return;
  const res=c.tb?pickRes(c,null,i):c.ok;
  await applyRes(c,res,actor,!!(c.tb&&res.g==='bad'));
  await dozeCheck();
}
async function doCheck(i,roller){
  const c=choices()[i];let extra=0;const notes=[];
  if(c.bonusFlag&&G.flags[c.bonusFlag]){extra+=3;notes.push('先前的觀察 +3')}
  // v0.30.0（主人 2026-11-17 16:45）：全隊投票的檢定沒有協助 +2（推能力最高的人擲，配點才有意義）；協助留給之後的分頭行動
  if(MP())out(`由${nm(roller)}來。${notes.length?notes.join('，')+'。':''}`,'sys',true);else if(notes.length)out(notes.join('，')+'。','sys',true);
  if(await spendTime(c))return;
  const r=await check(roller,c.k,c.d,c.l,extra);
  let res=r.ok?c.ok:c.ng,bad=!r.ok;
  // v0.59.0 結果表：大成功只出最好的、大失敗只出最壞的，成功從好＋普通、失敗從普通＋壞裡照權重抽
  if(c.tb){res=pickRes(c,r.crit?'crit':r.fumble?'fumble':r.ok?'ok':'fail',i);bad=res.g==='bad'}
  const foley=optionFoley(c.l);if(foley&&!(bad&&/^door/.test(foley)))snd(foley,optionFoleyVol(foley),1800);
  await applyRes(c,res,roller,bad);
  await dozeCheck();
}
let CURC=null;
async function applyRes(c,res,actor,bad){CURC=c;if(c.darGo)G.guided=1;
  const zs=zStay();if(zs&&!c.zback)zCount();
  if(res&&!bad&&c._searchMode==='quick')res=quickSearchRes(res,c);
  if(res&&!bad&&c._deepOf!=null)res=deepSearchRes(res,c);
  if(c.fork&&G.ev==null)forkPick(c);
  let nextId=c.go||((N[G.node].deck||N[G.node].dsub)&&G.ev==null&&G.dk&&G.dk.ret)||N[G.node].next;
  if(N[G.node].op&&G.ev==null&&!c.go&&!(res&&res.go))nextId=opNext(c);/* v0.60.0 301 房間、開場事件 */
  if(N[G.node].hub&&G.ev==null&&!c.go&&!(res&&res.go))nextId=exNext(c,res);/* v0.62.0 三樓走廊的基本行動（v0.63.0 起不再用） */
  if(c._xpDeep&&res)res=xpDeepRes(res);
  if(xpOn()&&!c.go&&!(res&&res.go))nextId=xpNext(c,res);/* v0.63.0 三樓情境探索：原卡關閉，進下一個情境 */
  // v0.39.0 搜索點：記下選過的（之後消失）；就地翻找的選項做完留在原地，次數用完才往前
  const sr=G.ev==null&&N[G.node].sr&&!c.srOut?G.node:null,srIn=!!sr&&!c.go&&!(res&&res.go);
  if(sr){const st=srSt(sr);st.u[c._searchBase!=null?c._searchBase:choices().indexOf(c)]=1;if(c._deepOf==null&&!c.quiet)st.n++;if(srIn)nextId=sr}
  if(!res){if(zs&&!c.go)return zStayHere(c);if(srIn&&srMore(sr))return zStayHere(c);if(await groundWait(nextId))return;if(await alarmCheck(nextId))return;return enterNode(nextId)}
  resultAudio(res);
  if(res.t)out(res.t,bad?'bad':'');recordCodexChoice(c,res,bad);
  await outcome(res,actor);
  if(actor&&c.t!=='sleep'&&c.t!=='nap'){const label=c.l||'',hard=c.k==='STR'||/攀|爬|跳|逃/.test(label),parts=hard?(c.k==='STR'?['arm','torso']:['arm','leg','torso']):woundPartsFor(c.k,label);if(parts.length)woundUse(actor,parts,hard?2:1);await woundDeteriorate(actor)}
  if(G.over)return;
  if(res.hz){const sub=await storyHz(res,actor);if(G.over)return;if(sub&&sub.go)res=Object.assign({},res,{go:sub.go});if(sub&&sub.fight)res=Object.assign({},res,{fight:sub.fight})}
  if(res.qte){const sub=await storyQte(res,actor);if(G.over)return;if(sub&&sub.go)res=Object.assign({},res,{go:sub.go});if(sub&&sub.fight)res=Object.assign({},res,{fight:sub.fight})}
  if(res.code){await storyCode(res,actor);if(G.over)return}
  // v0.24.0：區域裡仔細搜查會出聲（簡單尋找很安靜）
  // v0.40.0 翻找會有聲音：仔細搜查 +2、簡單尋找 +1（不寫在選項上，讓玩家自己摸索）
  if(c._searchMode&&(ZONES[G.lv]||ROUTE[G.lv]))addAlarm(c._searchMode==='careful'?2:1,actor);
  // 安靜躲一陣子：一個區域一次，警戒 −3
  if(c.quiet){const a=ALV(),b=G.alarm||0;a.qh=1;G.alarm=Math.max(0,b-3);if(G.alarm<3)a.w3=0;out(`警戒 ${G.alarm}／10${G.alarm>=6?'　被盯上了':G.alarm>=3?'　有動靜':''}`,'rule',true)}
  if(c.once||zMark(c)){G.used=G.used||{};G.used[usedKey(c)]=1}
  if(zMark(c)&&zIsSearch(c)||(c.zp&&c.zp.k==='room'&&ZN[G.node]&&ZN[G.node].role==='hub')){G.zb=G.zb||{};G.zb[G.node]=(G.zb[G.node]||0)+1;if(G.zb[G.node]===zBudgetMax())out('能翻的都翻過了，再耗下去只是浪費時間。該往前走了。','rule')}
  if(res.r&&res.r.shop){await openShop(res.r.shop,res.stay||c.stay?null:(res.go||nextId));return}
  // 留在原地的選項如果打起來，打完回到這個節點（v0.11.0 修正：之前會直接略過戰鬥）
  const stayHere=(!isV2(G.lv)&&(res.stay||c.stay))||(zs&&!res.go&&!c.go)||(srIn&&srMore(sr))||(!sr&&c._searchMode==='quick'&&!bad&&!res.go&&!c.go);/* v0.55.0 快速翻完留在原地，才能決定要不要繼續仔細翻 */
  if(stayHere&&!res.fight)return zStayHere(c);
  const target=res.go||(stayHere?G.node:nextId);
  // v0.14.0 win：打贏（不是逃跑）才給的獎勵，在 endFight 結算
  if(res.fight){G.after=target;G.winR=res.win||null;await startFight(moreFoes(res.fight));return}
  if(await groundWait(target))return;
  if(await alarmCheck(target))return;
  await enterNode(target);
}
// v0.39.0 前面的抉擇讓戰鬥多出敵人（more：{need 旗標, names, t}），例：發電機的燈把感染者引進大廳
// v0.57.0 more 可以是陣列：前面的選擇各自讓這場多一隻
function moreFoes(f){if(!f||!f.more)return f;for(const m of [].concat(f.more)){if(!m||!flagOk(m.need))continue;out(m.t,'bad');f={...f,n:(f.n||1)+m.names.length,names:[...(f.names||[]),...m.names]}}return f}
// 留在原地：v0.24.0 起在區域裡的任何動作之後都檢查警戒（原本只在換地方時檢查）
// v0.43.2 主人：要離開時地上還有東西，先停下來；全隊都按「繼續往前」才走（單人自己按），免得東西留在原地就不見了
/* v0.43.3 主人：搜索點翻完被自動跳過也算離開；enterNode 一開始就檢查，所有換場景的路都會停 */
async function groundWait(go){if(!G||G.over||G.fight||!go||END[go]||(go===G.node&&!rtSkip(go))||!G.ground||!G.ground.length||G.gwOk===go||!ctl().length)return false;
  G.gw={go,ready:{}};G.votes={};G.rv={};G.pc=null;G.phase='gw';stopCd();out('地上還有東西。要撿的打開背包撿起來，好了再按「繼續往前」。','sys',true);push();draw();return true}
async function groundGo(p){const W=G.gw;if(!W||G.phase!=='gw')return;W.ready[p.pid]=1;push();draw();
  if(!ctl().every(q=>W.ready[q.pid]))return;
  G.gw=null;G.gwOk=W.go;G.phase='busy';if(await alarmCheck(W.go))return;return enterNode(W.go)}
async function zStayHere(c){G.votes={};G.rv={};G.pc=null;if(await alarmCheck(null,true))return;if(await zEvent())return;makeHints();G.phase='node';startCd();autoSave()}
async function alarmCheck(target,here){
  if(here)target=null;
  if(G.fight||G.over||G.guided)return false;const a=ALV(),f=zFac();
  // 戰鬥中升到 3 的預警，打完才說
  if(G.alarm>=3&&G.alarm<6&&!a.w3){a.w3=1;out(pick(ZWARN),'bad');snd('zstep',.5)}
  if(G.alarm>=10&&!a.big){a.big=1;a.w6=1;a.w3=1;await flush();snd('zstep');snd('groan');out(ZBIG[f]||ZBIG.inf,'bad');G.after=target;G.alarmFt=2;await startFight(bigWave());return true}
  if(G.alarm>=6&&!a.w6){a.w6=1;await flush();snd('zstep');snd('groan');out(ZSMALL[f]||ZSMALL.inf,'bad');G.after=target;G.alarmFt=1;await startFight(smallWave());return true}
  return false}
function itemTag(t){return `<span class="pk">${t}</span>`}
async function outcome(o,actor){
  const r=o.r||{},p=o.p||{};const got=[];let skipHp=false;const rk=r.karma;/* 善惡值先讀：有些是看旗標決定的（凱文），旗標下面才會改 */
  if(r.items)for(const [k,q] of Object.entries(r.items)){const lf=addI(actor,k,q);got.push(itemTag(`${ITEMS[k].n}${q>1?' ×'+q:''}`));if(lf>0)out(`${MP()?nm(actor)+'的':''}背包放不下，${ITEMS[k].n}${lf>1?' ×'+lf:''}先放在地上（打開背包可以撿）。`,'sys',true)}
  if(r.gear){addGear(actor,r.gear,r.mag);const w=WEAP[r.gear];got.push(itemTag(w.n+(w.kind==='gun'?`（${r.mag||0}／${w.mag}）`:'')))}
  if(got.length&&tr(actor,'scav')&&RNG()<.3){const mats=Object.keys(ITEMS).filter(k=>ITEMS[k].t==='mat'&&!['deadlight','sewing'].includes(k));const k=pick(r.items?Object.keys(r.items).filter(x=>ITEMS[x].t==='mat').concat(mats.slice(0,6)):mats.slice(0,6));addI(actor,k);got.push(itemTag(ITEMS[k].n+'（多撿到的）'))}
  if(got.length&&skLeft(actor,'search')){skUse(actor,'search');if(RNG()<.5){const v=rnd(1,3);actor.usd=(actor.usd||0)+v;got.push(itemTag(`$${v}（仔細搜）`))}else{const mats=Object.keys(ITEMS).filter(k=>ITEMS[k].t==='mat'&&!['deadlight','sewing'].includes(k));const k=pick(mats);addI(actor,k);got.push(itemTag(ITEMS[k].n+'（仔細搜）'))}}
  if(r.bm)bmEffect(r.bm,actor);
  if(r.usd){actor.usd=(actor.usd||0)+r.usd;got.push(itemTag(`$${r.usd}`))}
  if(r.usdAll){for(const q of able())q.usd=(q.usd||0)+r.usdAll;got.push(itemTag(`${MP()?'每人 ':''}$${r.usdAll}`))}
  if(r.payUsd)payUsd(r.payUsd,actor);
  if(got.length){await flush();await sndW('pickup',.8,700,.6);out(`${MP()?nm(actor):''}取得　${got.join('')}`,'good',true)}
  if(r.flag)for(const f of [].concat(r.flag))G.flags[f]=(G.flags[f]||0)+1;
  if(o.questDone||r.questDone)finishCodexQuest(G,o.questDone||r.questDone);
  syncCodex();syncAmbience();
  if(r.pay)for(const [k,q] of Object.entries(r.pay)){let left=q;for(const ow of able()){const n=Math.min(left,ow.items[k]||0);if(n){takeI(ow,k,n);left-=n}if(!left)break}}
  // 過夜：睡到清晨（時間已在選項扣掉），生命回 50%、恐懼 −35，發瘋的人恢復
  if(r.sleep||r.nap)sleepFx(!r.sleep);
  if(r.rest){for(const q of able()){const hp=Math.min(q.max-q.hp,r.rest.hp||0);q.hp+=hp;out(`${MP()?nm(q)+'：':''}生命 +${hp}。`,'good',true);if(r.rest.san)relax(q,20,false,1)}}
  if(rk)for(const q of able())q.karma=(q.karma||0)+rk;
  if(r.use){const keys=r.use==='$req'?reqList(CURC||{}):[r.use];for(const k of keys){const ow=owner(k,actor);if(ow){if(k.startsWith('g:')){const g=ow.gear.find(x=>x.id===k.slice(2));if(g&&WEAP[g.id].kind==='spray'){g.dur--;if(g.dur<=0)rmGear(ow,g.u)}}else takeI(ow,k);break}}}
  if(r.burn){await flush();G.pendingBurn=1;syncBgmState();E('st',snap());snd('mthrow');await wait(450);await sndW('mimpact',1,1500,.5);
    if(gasZone()){await explode();}}
  if(r.gasboom){skipHp=true;if(G.flags.gasoff)out('……什麼都沒有發生。瓦斯總閥剛才已經被關掉了。槍聲在廚房裡迴盪。','good');else await explode()}
  if(p.fear){const n=p.fear;for(const q of able()){if(n>0){if(o.resist==='storyFear')await resistFear(q,n);else scare(q,n)}else relax(q,Math.round(-n*1.5))}}
  if(p.hp&&!skipHp){await flush();if(p.hp<0){/* v0.67.0 受傷聲照結果上標的 hs（''＝事件音效已經有了，不另外播），不再看文字猜 */const hs=o.hs===undefined?'hurt':o.hs;if(hs)snd(hs,.6);hurtP(actor,-p.hp)}else{const h=Math.min(actor.max-actor.hp,p.hp);actor.hp+=h;if(h>0)out(`${MP()?nm(actor)+'：':''}生命 +${h}。`,'good',true)}}/* v0.64.0 回血也寫進紀錄（跟休息一樣的格式） */
  if(p.inf)addInf(actor,p.inf);
  if(p.hun)actor.hun=clamp(actor.hun+p.hun,0,10);if(p.thi)actor.thi=clamp(actor.thi+p.thi,0,10);
  if(p.hun||p.thi)out(`${MP()?nm(actor)+'：':''}${p.hun?`飢餓 ${p.hun>0?'+':''}${p.hun}　`:''}${p.thi?`口渴 ${p.thi>0?'+':''}${p.thi}`:''}`.trim(),p.hun<0||p.thi<0?'dmg':'good',true);/* v0.64.0 吃東西、喝水的結算照吃道具的格式寫出來 */
  if(r.stopBleed){const q=able().find(x=>(x.bleed||0)>0);if(q){q.bleed=0;out(`${MP()?nm(q)+'的':''}傷口止住了，不再流血。`,'good',true)}}
  if(p.bleed){actor.bleed=Math.min(2,actor.bleed+p.bleed);out(`${MP()?nm(actor)+'的':''}傷口開始流血。`,'dmg',true)}
  if(p.frac&&!actor.frac&&LASTJ==='fumble'){actor.frac=1;out(`<b>骨折</b>：${MP()?nm(actor)+'的':''}腿使不上力。有效敏捷 −3，連帶影響相關攻防、先攻；用夾板固定或止痛藥生效期間解除。`,'dmg',true)}
  woundState(actor);
  LASTJ=null;
  if(p.alarm)addAlarm(p.alarm,actor);
  await deathCheck();
}
// v0.57.0 旅館一樓後場整層都是瓦斯（第三層「瓦斯」）：開槍、點火會引爆；扳掉總閥就沒事。炸過的話大廳會多一隻（hboom）
const gasZone=()=>!!G&&G.lv==='E'&&!G.flags.gasoff;
async function explode(){
  G.flags.gasoff=1;if(G.lv==='E')G.flags.hboom=1;await flush();await sndW('mimpact',1,1500,.4);
  out(/^F/.test(G.node||'')?'瓦斯被點燃了。整個廚房轟地一聲亮成白色，熱浪把所有人掀倒在地上。':'瓦斯被點燃了。整條員工通道轟地一聲亮成白色，熱浪把所有人掀倒在地上。','dmg');
  for(const p of able()){loseSan(p,1,true);hurtP(p,5)}
  if(G.fight){for(const f of aliveF())applyDmg(f,8,['fire'],null,true);for(const f of G.fight.foes)if(f.hp<=0&&!f.dead)await kill(f,null)}
  await deathCheck();
}
async function ending(key){
  const e=END[key];await flush();snd('dooropen');
  hd((e.final?'結局・':'')+e.n);out(e.t,'lore');
  // v0.9.0 沒有章節了：離開旅館這類出口只是換地點，不結算碎片
  if(e.next&&N[e.next]){
    for(const p of G.players){
      if(p.leftBehind||p.evacWounds)continue;
      if(p.mad&&!p.dead){p.mad=0;p.down=0;setFear(p,50);p.hp=Math.max(p.hp,Math.ceil(p.max/2));out(`${nm(p)}在大家的拉扯下安靜了下來，坐在路邊看著自己的手，好像剛想起自己是誰。`,'good')}
      else if(p.down&&!p.dead){p.down=0;p.hp=Math.ceil(p.max/3);out(`${nm(p)}被大家架著走出來，慢慢醒了過來。`,'good',true)}
    }
    push();draw();await wait(400);
    return enterNode(e.next);
  }
  const sh=shardCalc(key);for(const [k,v] of Object.entries(sh))G.bank[k]=(G.bank[k]||0)+v;
  G.over={dead:0,end:key,n:e.n,sh:{...G.bank}};G.phase='over';stopCd();dropSave();
}
async function chapterCard(ch){const C=CHAPTERS[ch];const c=$('#lvcard');E('cc',ch);await showChapter(ch)}
async function showChapter(ch){const C=CHAPTERS[ch];const c=$('#lvcard');c.innerHTML=`<span class="k">${C.en}</span><b>${C.n}</b><em>${C.title}</em>`;c.hidden=false;c.classList.remove('go');void c.offsetWidth;c.classList.add('go');
  sfx('level');await Promise.race([wait((FAST?1000:3000)*Math.max(.5,UI.spd)),new Promise(r=>{c.onclick=r})]);c.hidden=true}

/* ================= 商店 ================= */
// 開店：抽商品、定價；stayAt 為 null 代表關店後回到原本的選項，否則前往那個節點
function openShop(id,go){const S=SHOPS[id];if(S.nice&&evilTeam()){snd('ng',.5);out(S.nice,'bad');return shopLeave(go)}const pool=[...S.pool];const n=Math.min(pool.length,rnd(S.n0,S.n1));const items=[];
  for(let i=0;i<n;i++){const k=pool.splice(rnd(0,pool.length-1),1)[0];const amm=ITEMS[k].t==='ammo',one=['wear','tool'].includes(ITEMS[k].t)||k==='repairkit';items.push({k,q:amm?(S.box?rnd(8,15):rnd(3,8)):one?1:rnd(1,3),p:Math.max(1,Math.round(PRICE[k]*(S.mk||1)*(0.7+RNG()*0.6)))})}
  G.shop={id,items,ready:{},go:go||null,key:G.rid+'-'+(++G.seq)};G.phase='shop';stopCd();push();draw()}
function shopBuy(p,i){const S=G.shop;const it=S&&S.items[i];if(!it||it.q<=0)return false;
  const pr=buyPrice(p,it);if((p.usd||0)<pr){msgTo(p,'錢不夠。');return false}if(roomFor(p,it.k)<1){msgTo(p,'背包放不下。');return false}
  p.usd-=pr;it.q--;addI(p,it.k,1);snd('pickup',.6);out(`${MP()?nm(p):'你'}花 $${pr} 買了${ITEMS[it.k].n}。`,'sys',true);S.ready={};return true}
/* v0.40.0 隱藏的善惡值（p.karma）：惡值越高買東西越貴，善不影響價錢。−2 以下貴 20%，−4 以下貴 50%；
   −6 以下一般商人（傑西、蘿絲）不跟你們交易，需要信任的求助選項（trust）要多過一關統帥檢定（主人 2026-11-20） */
const karmaMul=p=>(p.karma||0)<=-4?1.5:(p.karma||0)<=-2?1.2:1;
const evilTeam=()=>!!G&&able().some(p=>(p.karma||0)<=-6);
// 好口才：買東西便宜 20%（跟惡值的加價疊在一起算）
const buyPrice=(p,it)=>Math.max(1,Math.round(it.p*karmaMul(p)*(tr(p,'talker')?.8:1)));
function shopLeave(go){if(go)return (async()=>{if(await groundWait(go))return;if(await alarmCheck(go))return;return enterNode(go)})();G.votes={};G.rv={};G.pc=null;makeHints();G.phase='node';startCd();autoSave();push();draw()}
/* v0.26.0 燙手貨與賣武器：只有黑市商人收燙手貨（滅菌部隊的槍、制服）；一般商人裡只有流浪商人和德克收武器 */
const hotG=g=>!!(g&&g.hot&&!g.drop);
const hotP=p=>!!(p&&p.gear&&p.gear.some(hotG));
const hotNow=()=>!!(G&&G.players&&G.players.some(p=>!p.dead&&!p.away&&teamHere(p)&&hotP(p)));
function gearSellPrice(g,shopId){const S=SHOPS[shopId],w=WEAP[g.id];if(!S||!w||w.sig)return 0;if(g.hot&&!S.hot)return 0;if(!S.guns)return 0;
  const t=WSELL[g.id]||[2,3];let v=S.hot?t[1]:t[0];if(!v)return 0;
  if(w.dur&&g.dur!=null)v=Math.max(1,Math.ceil(v*g.dur/w.dur));
  if(w.kind==='gun'&&g.mag>0&&w.ammo)v+=g.mag*sellPrice(w.ammo);
  return v}
const shopBuys=(S,k)=>!!S&&(S.hot||S.pool.some(x=>ITEMS[x].t===ITEMS[k].t));
const itemSellPrice=(k,shopId)=>HOTITEM(k)?(SHOPS[shopId]&&SHOPS[shopId].hot?20:0):shopBuys(SHOPS[shopId],k)?sellPrice(k):0;
// 一般商人拒收燙手貨：說一句話，順便提到地鐵站那個人（第一次就記進備忘錄）
function shopRefuse(p,what){const S=SHOPS[G.shop.id];snd('ng',.5);out(`${MP()?nm(p)+'拿出'+what+'。':''}${S.rf||'對方搖頭，不收。'}`,'bad');
  if(!G.flags.bmknown){out('「真想脫手的話，」對方壓低聲音，「地鐵站積水那一層後面有一道維修通道，裡面那個人什麼都收。別說是我講的。」','sys');bmKnow('refuse','有個商人說：地鐵站積水那一層後面的維修通道裡，有個人什麼都收，包括那些穿黑衣服的人的東西。')}
  return true}
function bmKnow(key,text){G.flags.bmknown=1;try{codexNote(G,'blackmarket','收燙手貨的人','地鐵站・維修通道',key,text);syncCodex()}catch(e){}}
function shopSellG(p,u){if(!G.shop)return false;const g=gearOf(p,u);if(!g||g.drop)return false;const S=SHOPS[G.shop.id],w=WEAP[g.id];
  if(g.hot&&!S.hot)return shopRefuse(p,w.n);
  const v=gearSellPrice(g,G.shop.id);if(!v){msgTo(p,'這裡不收武器。');return false}
  rmGear(p,u);p.usd=(p.usd||0)+v;snd('pickup',.5);out(`${MP()?nm(p):'你'}把${w.n}${w.kind==='gun'&&g.mag>0?`（連同裡面的 ${g.mag} 發）`:''}賣了 $${v}。`,'sys',true);return true}
function shopSell(p,k){if(!G.shop||!hasI(p,k))return false;if(HOTITEM(k)&&!SHOPS[G.shop.id].hot)return shopRefuse(p,ITEMS[k].n);const v=itemSellPrice(k,G.shop.id);if(!v)return false;takeI(p,k);p.usd=(p.usd||0)+v;snd('pickup',.5);out(`${MP()?nm(p):'你'}把${ITEMS[k].n}賣了 $${v}。`,'sys',true);return true}
async function shopReady(p){const S=G.shop;if(!S)return;S.ready[p.pid]=1;push();draw();
  if(!ctl().every(q=>S.ready[q.pid]))return;
  G.shop=null;out('你們離開了商店。','sys',true);
  if(S.go){if(await groundWait(S.go))return;if(await alarmCheck(S.go))return;return enterNode(S.go)}
  G.votes={};G.rv={};G.pc=null;makeHints();G.phase='node';startCd();autoSave()}

/* ================= v0.24.0 地圖重構：區域＋點位（資料在 story4.js 的 ZONES） =================
   ZN[節點]：{z 區域, role}。role：hub 區域畫面／join 原本的清單或出口節點（一律換成 hub）／room 可重回的房間／
   ev 隨機事件／pass 往別的區域的通道（東側樓梯）／story 第一次進來時的劇情（區域走過之後再進來就直接到 hub）。
   G.zd[區域]＝已經走到過區域畫面；G.zc[區域]＝在區域畫面做過幾件事（隨機事件在做過一件事之後才發生）。 */
const DEPN=['外圍','內部','深處','最深處'];
const ZN={};
function zTo(d,z){if(!d||END[d]||!N[d])return null;const L=N[d].L;if(L===z){const nx=N[d].next;return nx&&N[nx]&&N[nx].L!==z?N[nx].L:null}return ZONES[L]?L:null}
function buildZones(){
  for(const [z,Z] of Object.entries(ZONES)){
    if(N[Z.hub])throw new Error('區域畫面代號重複：'+Z.hub);
    for(const [id,nd] of Object.entries(N))if(nd.L===z)ZN[id]={z,role:nd.ev?'ev':'story'};
    for(const r of Z.rooms||[])ZN[r]={z,role:'room'};
    for(const j of Z.join)ZN[j]={z,role:'join'};
    for(const [k,v] of Object.entries(Z.lock||{})){const [nid,l]=k.split('|');const c=(N[nid].c||[]).find(x=>x.l===l);if(!c)throw new Error('找不到上鎖選項：'+k);c.lock=v.why;c.lockT=v.t;c.door=1;if(v.nomemo)c.nomemo=1}
    for(const k of Z.door||[]){const [nid,l]=k.split('|');const c=(N[nid].c||[]).find(x=>x.l===l);if(!c)throw new Error('找不到門的選項：'+k);c.door=1}
    // 區域畫面的文字＝原本清單、出口節點的文字；拿掉「只能挑一個」這類跟新規則矛盾的句子（原本的節點不動）
    const hub={L:z,n:Z.n,t:(Z.tj||Z.join).map(j=>N[j].t).join('\n\n').replace(/你只來得及進一個地方。|黑暗裡，你只能挑一扇門。/g,'').replace(/[ 　]*\n\n[ 　]*\n\n/g,'\n\n').trim(),hub:z,c:[]};
    const ons=Z.join.map(j=>N[j].onEnter).filter(Boolean);if(ons.length)hub.onEnter=function(){for(const f of ons)f.call(this)};
    const rooms=Z.rooms||[],dest=c=>c.go||(c.ok&&c.ok.go);
    const add=(c,zp)=>{hub.c.push({...c,zp,_searchBase:hub.c.length})};
    const js=[];for(const j of Z.join)for(const c of N[j].c||[])js.push(c);
    const refd=new Set(js.map(dest).filter(d=>rooms.includes(d)));
    for(const r of rooms)if(!refd.has(r))add({l:N[r].n,go:r,t:'mv',kind:'移動'},{k:'room',room:r});
    for(const c of js){const d=dest(c);if(d&&rooms.includes(d))add({...c,kind:'移動'},{k:'room',room:d,first:1})}
    for(const c of js)if(!dest(c))add({...c,once:1,keep:1,kind:'搜尋'},{k:'search'});
    for(const c of js){const d=dest(c);if(d&&!rooms.includes(d)){const k=c.l,j0=Z.join.find(j=>(N[j].c||[]).includes(c)),key=j0+'|'+k,o={...c};
      const of=(Z.opens||{})[key];if(of){o.opens=of;o.ok={...c.ok,r:{...((c.ok||{}).r||{}),flag:of}}}
      if((Z.each||[]).includes(key)){o.each=1;const ow=Object.values(Z.opens||{});if(ow.length)o.hide=ow[0];o.ok={...c.ok,p:{...((c.ok||{}).p||{}),alarm:((c.ok||{}).p||{}).alarm||1}}}
      add(o,{k:'exit',to:zTo(d,z)})}}
    for(const [nid,l] of Z.ex||[]){const c=N[nid].c.find(x=>x.l===l);if(!c)throw new Error('找不到出口：'+nid+'|'+l);add({...c},{k:'exit',to:zTo(dest(c),z)})}
    for(const [to,l] of Z.bk||[])add({l,go:ZONES[to].hub,need:'zd_'+to,kind:'移動'},{k:'back',to});
    N[Z.hub]=hub;ZN[Z.hub]={z,role:'hub'};
  }
  for(const Z of Object.values(ZONES))for(const c of N[Z.hub].c){const d=c.go||(c.ok&&c.ok.go);if(d&&ZN[d]&&ZN[d].z===N[Z.hub].L&&ZN[d].role==='story')ZN[d].role='pass'}
}
buildZones();
const RN={};
function buildRoute(){
  for(const [L,R] of Object.entries(ROUTE)){
    R.seq.forEach((id,i)=>{const nd=N[id];if(!nd)throw new Error('路線找不到節點：'+id);if(nd.L!==L)throw new Error('路線節點不在這個地點：'+id);RN[id]=L;if(R.seq[i+1])nd.next=R.seq[i+1]});
    for(const [sid,rooms] of Object.entries(R.search||{})){const nd=N[sid];if(!RN[sid])throw new Error('搜索點不在路線上：'+sid);nd.sr=1;
      for(const r of rooms){if(!N[r]||N[r].L!==L)throw new Error('找不到搜索點的房間：'+r);N[r].next=sid;RN[r]=L;
        if(!nd.c.some(c=>(c.go||(c.ok&&c.ok.go))===r))nd.c.push({l:N[r].n,go:r,t:'mv'})}}
    for(const [k,v] of Object.entries(R.lock||{})){const [nid,l]=k.split('|');const c=(N[nid].c||[]).find(x=>x.l===l);if(!c)throw new Error('找不到上鎖選項：'+k);c.lock=v.why;c.lockT=v.t;c.door=1;if(v.nomemo)c.nomemo=1}
  }
}
buildRoute();
// 旅館走廊只能挑一件事做（主人 2026-11-20：拿了消防斧就不能再進房間）
const srMax=id=>((ROUTE[(N[id]||{}).L]||{}).sn)||1;
const srSt=id=>{G.rs=G.rs||{};return G.rs[id]||(G.rs[id]={n:0,u:{}})};
// 搜索點還有沒有能做的事（次數還沒用完，而且有沒選過、現在選得了的選項）
function srLeft(id){const st=(G.rs||{})[id]||{n:0,u:{}};return searchChoices(N[id]).some((c,i)=>c._deepOf==null&&!st.u[c._searchBase!=null?c._searchBase:i]&&visible(c)&&choiceOk(c))}
const srDeep=id=>{const st=(G.rs||{})[id];if(!st)return false;return searchChoices(N[id]).some(c=>c._deepOf!=null&&st.u[c._deepOf]&&!st.u[c._searchBase]&&choiceOk(c))};
const srMore=id=>((G.rs||{})[id]||{n:0}).n<srMax(id)&&srLeft(id)||srDeep(id);
// 這張卡要不要跳過：沒有合適隨機事件的地方、條件不符合的卡、已經翻完的搜索點
function rtSkip(id){const nd=N[id];if(!nd||!nd.next)return false;if(nd.slot)return !dkOn(id);if(nd.ev)return !evCands(nd).length;if(nd.cond&&!flagOk(nd.cond))return true;return !!(nd.sr&&G.flags['v_'+id]&&!srMore(id))}
// 單向路線的選項：走過的地點從出口消失；搜索點選過的消失，最後加「不再找了」
function rtView(cs){if(!G||G.ev!=null)return cs;const nd=N[G.node];if(!nd||!(RN[G.node]||XPL[nd.L]))return cs;/* v0.64.0 情境探索的地點：每一張卡都算在路線上 */
  const gone=new Set((G.route||[]).filter(L=>L!==nd.L)),dest=c=>c.go||(c.ok&&c.ok.go);
  const st=nd.sr?(G.rs||{})[G.node]||{n:0,u:{}}:null;
  if(!st&&!cs.some(c=>{const d=dest(c);return d&&N[d]&&gone.has(N[d].L)}))return cs;
  const full=st&&st.n>=srMax(G.node);
  const o=cs.map((c,i)=>{const b=c._searchBase!=null?c._searchBase:i,d=dest(c),x={...c,_searchBase:b};if((d&&N[d]&&gone.has(N[d].L))||(st&&st.u[b])||(full&&c._deepOf==null))x._hid=1;return x});
  if(st&&nd.next)o.push({l:'不再找了，往前走',go:nd.next,t:'mv',kind:'移動',_searchBase:900,srOut:1});
  return o}
const zDone=z=>!!(G&&G.zd&&G.zd[z]);
function zRoute(id){const r=ZN[id];if(!r)return id;const Z=ZONES[r.z];
  if(r.role==='join'||(r.role==='story'&&zDone(r.z)))id=Z.hub;
  // v0.24.1 主人選 C：區域裡的隨機事件，每做一件事有機率發生（回到區域畫面也算），離開前還沒發生就在離開時發生
  if(id===Z.hub&&zDone(r.z)&&zEvPending(r.z)&&!G.guided&&RNG()<ZEVP)return Z.ev;
  return id}
const ZEVP=.3;
const zEvPending=z=>{const Z=ZONES[z];return !!(Z&&Z.ev&&!G.flags['v_'+Z.ev])};
// 離開區域時，還沒發生的隨機事件先發生，結束後再往原本要去的地方
function zLeave(id){const cr=G.ev==null&&ZN[G.node];if(!cr||!zDone(cr.z)||!zEvPending(cr.z))return id;
  const tl=END[id]?null:N[id]&&N[id].L;if(tl===cr.z)return id;G.zevGo={z:cr.z,to:id};return ZONES[cr.z].ev}
// 目前是不是「留在原地」的區域畫面：hub，或是區域走過之後的房間
function zStay(){if(!G||G.ev!=null)return false;const r=ZN[G.node];return !!r&&(r.role==='hub'||(r.role==='room'&&zDone(r.z)))}
const zNoop=c=>!c.k&&!c.req&&!c.need&&!c.go&&!c.stay&&!c.t&&!c.hide&&(!c.ok||(!c.ok.r&&!c.ok.p&&!c.ok.go&&!c.ok.fight&&!c.ok.qte&&!c.ok.hz&&!c.ok.code&&!c.ok.stay));
function zEff(c){const zp=c.zp;if(!zp)return c;
  if(zp.k==='room'&&zp.first&&G.flags['v_'+zp.room])return {...c,l:N[zp.room].n,k:null,d:null,ok:{go:zp.room},ng:null,req:null,need:null,lock:null,door:0,s:'',sign:null,t:'q'};
  if(zp.k==='exit'&&zp.to&&!c.each&&(c.opens?flagOk(c.opens):zDone(zp.to)))return {...c,k:null,d:null,ok:{go:ZONES[zp.to].hub},ng:null,req:null,reqAny:null,need:null,hide:null,lock:null,door:0,s:'',sign:null,t:null};
  return c}
function zView(cs){if(!G||G.ev!=null)return cs;const r=ZN[G.node];if(!r)return cs;
  if(r.role==='hub'){const seen=new Set();return cs.map(c=>{const o=zEff(c);if(o!==c&&o.zp&&o.zp.k==='exit'){const k=o.ok.go;if(seen.has(k))return {...o,_dup:1};seen.add(k)}return o})}
  if(r.role!=='room'||!zDone(r.z))return cs;
  const Z=ZONES[r.z],hide=(Z.hideL||{})[G.node]||[];
  const o=cs.map((c,i)=>{const x={...c,_searchBase:c._searchBase!=null?c._searchBase:i};if(hide.includes(c.l)||zNoop(c))x._hid=1;else if(!c.stay&&!c.hide){x.once=1;x.keep=1}return x});
  o.push({l:'回到'+(/^\w/.test(N[Z.hub].n)?' ':'')+N[Z.hub].n,go:Z.hub,t:'mv',kind:'移動',zback:1,_searchBase:999});
  return o}
// 房間裡選過的選項都記下來（第一次照劇情走過去時也記），回來時標成「已搜過」
const zMark=c=>{const r=ZN[G.node];return G.ev==null&&!!r&&(r.role==='room'||r.role==='hub')&&!c.stay&&!c.hide&&!c.zback&&!c.go&&!(c.ok&&c.ok.go)}
const zUsed=c=>!!(c.once&&c.keep&&G.used&&G.used[usedKey(c)]);
function zNote(c){if(!G||G.ev!=null)return '';const r=ZN[G.node];if(!r)return '';
  if(zUsed(c))return choiceKind(c)==='搜尋'?'已搜過':'做過了';const zp=c.zp;if(!zp)return '';
  if(zp.k==='room')return G.flags['v_'+zp.room]?'去過':'還沒進去';
  if(zp.k==='exit')return zp.to?(zDone(zp.to)?`出口・往${LV[zp.to].n}`:'出口'):`出口・離開${ZONES[r.z].loc}`;
  if(zp.k==='back')return `往${LV[zp.to].n}`;return ''}
// 為什麼不能選（上鎖的點位、已搜過的點位點下去時說明）
function zWhy(c){if(zUsed(c))return choiceKind(c)==='搜尋'?'這裡已經翻過了。':'這件事已經做過了。';if(c.lock&&c.need&&!flagOk(c.need))return c.lock;
  if(reqList(c).length&&!reqHolders(c).length)return reqWhy(c)+'。';
  if(c.reqN&&Object.entries(c.reqN).some(([k,q])=>teamCount(k)<q))return '需要'+Object.entries(c.reqN).map(([k,q])=>ITEMS[k].n+' ×'+q).join('、')+'。';
  if(c.usd&&teamUsd()<c.usd)return `需要 $${c.usd}。`;if(c.karma)return '他們還不夠信任你們。';return '現在還不能這麼做。'}
// 點了上鎖的點位：自己這邊播聲音、跳提示；有備忘價值的請房主記進備忘錄
let ZLOCKT=0;
function zLockClick(i){const c=G&&choices()[i];if(!c||!visible(c))return;const used=zUsed(c);
  const memo=!used&&c.lock&&!c.nomemo&&c.need&&!flagOk(c.need),fresh=memo&&!(G.codex&&G.codex.notes['lock:'+c.lockT]);
  sfx(!used&&c.door?'doorlocked':'click',.8);toast((c.lockT&&!used?c.lockT+'：':'')+zWhy(c)+(fresh?'（記進備忘錄）':''));
  // 備忘錄更新的通知不要蓋掉「缺什麼」的提示
  if(memo){ZLOCKT=Date.now();act({a:'lock',i})}}
const zPlace=()=>{const r=ZN[G.node];if(r)return ZONES[r.z].loc+'・'+LV[r.z].n;const R=ROUTE[G.lv];return R?R.loc+'・'+LV[G.lv].n:''};
function zLockNote(i){const c=choices()[i];if(!c||!c.lock||c.nomemo||!c.need||flagOk(c.need))return;const pl=zPlace();if(!pl)return;
  codexNote(G,'lock:'+c.lockT,c.lockT,pl,'locked',c.lock);push();draw()}
function zCount(){const r=ZN[G.node];if(!r)return;G.zc=G.zc||{};G.zc[r.z]=(G.zc[r.z]||0)+1}
async function zEvent(){if(!zStay())return false;const r=ZN[G.node],Z=ZONES[r.z];if(!zEvPending(r.z)||RNG()>=ZEVP)return false;await enterNode(Z.ev);return true}
/* ---- 警戒（PROPOSAL_MAP 第十節，主人 2026-11-16 04:29 同意）：每個區域各自計算 0～10。
   3 有動靜（只有提示）／6 被盯上（下一個動作來一小波：那個區域陣營 1～2 隻普通敵人）／10 驚動（菁英一隻＋依人數加隨從）。
   強敵打完警戒回到 3，這次停留標成「已驚動」不再累積；離開兩小時以上才重新累積。離開區域時記下數字，回來時 −2，每離開一小時再 −1。 */
// v0.40.0 警戒跟著整個區域走：首次旅館的每一層樓都算同一個區域，換樓層不會清掉（主人 2026-11-20）
const alZ=L=>ROUTE[L]?(ROUTE[L].az||L):L;
function ALV(){G.zal=G.zal||{};const k=alZ(G.lv);return G.zal[k]||(G.zal[k]={})}
const zDepth=()=>{const Z=G&&(ZONES[G.lv]||ROUTE[G.lv]);return Z?Z.d:0};
function zSwap(a,b){a=alZ(a);b=alZ(b);if(a===b)return;G.zal=G.zal||{};const A=G.zal[a]||(G.zal[a]={});A.v=G.alarm||0;A.t=G.clock||0;
  const B=G.zal[b]||(G.zal[b]={});let v=B.v||0;if(B.t!=null){const away=(G.clock||0)-B.t;v=Math.max(0,v-2-Math.floor(away/60));if(away>=120){B.roused=0;B.big=0;B.rn=0;B.w6=0;B.qh=0}}
  if(v<3)B.w3=0;G.alarm=v}
// 最後一波打完或逃走：警戒清成 0，這一帶可以重新累積（6 的小波一個區域一次，不重來）
function alarmClear(){G.alarm=0;Object.assign(ALV(),{big:0,w3:0,w6:1,roused:0})}
function zFac(){const c={};for(const t of dayPool())c[FOES[t].fac]=(c[FOES[t].fac]||0)+1;return Object.keys(c).sort((a,b)=>c[b]-c[a])[0]||'inf'}
const ZELITE={inf:'devourer',hum:'collector',acru:'acru_captain'};
function zFoes(f){const el=ZELITE[f];const pp=dayPool().filter(t=>FOES[t].fac===f&&t!==el&&!ELITE.includes(t));return pp.length?pp:[f==='acru'?'acru_trooper':f==='hum'?'cutter':'infected']}
function smallWave(){const f=zFac(),pp=zFoes(f),n=rnd(1,2);return {n,mode:'ambush',noElite:1,types:Array.from({length:n},()=>pick(pp))}}
// v0.25.0：感染者區域的強敵從當時已開放的巨噬者／獵食者／收割者抽一隻（旅館等第一章區域只出巨噬者）
function zBoss(f){if(f!=='inf')return ZELITE[f];const c=['devourer'];if((LV[G.lv]||{}).ch===2){if(dayN()>=5)c.push('predator');if(wStage()>=3)c.push('harvester')}return pick(c)}
function bigWave(){const f=zFac(),pp=zFoes(f),k=Math.ceil(Math.max(1,able().length)/2);return {n:1+k,mode:'ambush',types:[zBoss(f),...Array.from({length:k},()=>pick(pp))]}}
const ZWARN=['遠處傳來東西被撞倒的聲音，然後又安靜了。聲音已經傳出去了。','附近有腳步聲停了下來，好像在聽。','某個地方有東西在動，越來越近，又停住了。'];
const ZSMALL={inf:'拖行聲越來越快。有東西循著聲音找過來了。',hum:'壓低的說話聲和腳步聲靠了過來。有人聽見你們了。',acru:'轉角傳來對講機的雜訊，接著是靴子踩在地上的聲音。'};
const ZBIG={inf:'四面八方都是拖行聲和喘氣聲。你們把這一帶整個驚動了。',hum:'有人吹了一聲口哨，接著是好幾個人的腳步聲。他們是衝著你們來的。',acru:'好幾支手電筒同時照了過來。有人在對講機裡報了你們的位置。'};

/* ================= v0.33.0 訪客妲爾：察覺的說法、靈界的橋樑 =================
   主人 2026-11-18：察覺只換說法；靈界的橋樑擲感知 12，成功時「祂」指出這個地點裡去過的休息點，
   選項多一個「跟著『祂』的指引走」：時間減半、不抽隨機事件與意外、不檢查警戒；走到才算用掉，冷卻兩天（遊戲時間）。
   失敗不算用掉，到下一步（下一次進節點）才能再試；首領的地方（LV.boss）不能用。
   只帶去「去過的」休息點：直接帶到沒去過的地方會跳過那段劇情和門鎖檢定。 */
const DAR_PRE=['……這個孩子跟我說……','……這位先生跟我說……','……這位女士跟我說……'];
const darSay=t=>pick(DAR_PRE)+String(t).replace(/。$/,'')+'……';
const DAR_CD=2*1440;
const isRestNode=id=>{const nd=N[id];return !!nd&&!nd.ev&&(!!nd.rest||(nd.c||[]).some(c=>{const r=c.ok&&c.ok.r;return !!r&&!!(r.rest||r.sleep)}))};
let RESTN=null;
const restNodes=()=>RESTN||(RESTN=Object.keys(N).filter(isRestNode));
// v0.39.0 單向路線：只指同一段路上去過的休息點（不帶回走過的地點）
const darLoc=L=>ZONES[L]?'z:'+ZONES[L].loc:'l:'+L;
// v0.40.0 惡值太高：需要信任的選項多一關統帥檢定（本來就要檢定的難度 +3）。複本要固定，usedKey 才找得到
const TRUSTC=new WeakMap();
function trustCh(cs){if(!G||!evilTeam())return cs;return cs.map(c=>{if(!c.trust)return c;let x=TRUSTC.get(c);if(x)return x;
  x=c.k?Object.assign({},c,{d:c.d+3}):Object.assign({},c,{k:'CHA',d:14,s:'統帥檢定',ng:{t:'對方看了你們很久，最後搖了搖頭。「我聽說過你們。」',stay:1}});
  TRUSTC.set(c,x);return x})}
function darCh(cs){if(!G||!G.dar||G.dar.node!==G.node||G.ev!=null||!N[G.dar.to])return cs;
  return cs.concat([{l:'跟著「祂」的指引走',s:`……往${N[G.dar.to].n}……`,go:G.dar.to,t:'q',tf:()=>rnd(30,60),kind:'移動',darGo:1}])}
async function darBridge(p){
  if(!p||p.kind!=='dar'||G.fight||G.over||G.phase!=='node'||G.ev!=null||p.down||p.dead||p.mad)return false;
  const say=t=>out(`${esc(p.name)}：「${t}」`,'sys');
  if(G.dar&&G.dar.node===G.node){say('……路……已經指給你們了……');return false}
  if((p.darCd||0)>(G.clock||0)){say('……『祂』還沒有回應……');return false}
  if(p.darFail&&p.darFail===G.audioVisit){say('……現在……聽不見……');return false}
  if((LV[G.lv]||{}).boss){say('……這裡……『祂』不肯過來……');return false}
  if(isRestNode(G.node)){say('……這裡……已經很安全了……');return false}
  out(`${esc(p.name)}閉上眼睛，像是在聽什麼人說話。`,'sys');
  const r=await check(p,'PER',12,'靈界的橋樑');
  if(!r.ok){p.darFail=G.audioVisit;say('……太吵了……聽不清楚……');push();draw();return true}
  const loc=darLoc(G.lv),all=restNodes().filter(id=>id!==G.node&&darLoc(N[id].L)===loc);
  const been=all.filter(id=>G.flags['v_'+id]);
  if(!all.length){say('……這附近……沒有……');push();draw();return true}
  if(!been.length){say('……有一個地方……可是……現在還過不去……');push();draw();return true}
  const to=been.find(id=>N[id].L===G.lv)||been[0];
  G.dar={pid:p.pid,node:G.node,to};
  say('……『祂』……在看著我們……');out(`「祂」指的方向，是${N[to].n}。`,'good');
  push();draw();return true}
function darArrive(id){const d=G.dar;G.dar=null;if(!d||d.to!==id)return;const p=P(d.pid);if(!p)return;
  p.darCd=(G.clock||0)+DAR_CD;out(`一路上什麼都沒有遇到，安靜得不太自然。${esc(p.name)}輕輕說了一聲：「……謝謝……」`,'good')}

/* ================= v0.59.0 選擇卡引擎（主人 2026-11-24 定案，Claude 專案 zerocase/PLAN_CHOICE_CARDS.md 第一、二節） =================
   只套用在 ROUTE 上標 v2:1 的地點（目前只有旅館三樓 A）；還沒轉換的地點照舊。
   tb：選項的結果表 [{g:'good'|'mid'|'bad',w:權重,t,r,p,go,fight,win…}]，格式和 ok 一樣，取代 ok／ng。
   blu：藍色選項 {job,tr,item,need,any}，同一個人要全部符合；不符合看不到；多人只讓符合的人擲。
   sign.w：有人告知這個徵兆時，結果表權重照它調整（例 {bad:.5}）。luck:1＝純看運氣（測試檢查每層最多 2 個）。
   抽牌格：ROUTE.seq 裡 slot:1 的節點；ROUTE.slots:[最少,最多] 這一局開幾格（種子決定，G.dk.on）。
   牌庫：節點寫 deck:'A'（本層）或 deck:'hotel'（通用）、w 權重（可以是函式）、dcond 條件 {need,hide,d0,d1,stg,fn}、cc:1＝條件牌。
   路況：ROUTE.road:[{id,p}]，進這個地點時照種子寫成旗標 rd_<id>（1／0）。LV.x.tbMul：地點或世界狀態的權重修正。 */
const isV2=L=>!!(L&&ROUTE[L]&&ROUTE[L].v2);
const CKIND={cross:'十字路口',nightmare:'惡夢',clue:'線索',rest:'喘息'};
function bluWho(b){if(!b||!G)return [];if(Array.isArray(b))return [...new Set(b.flatMap(bluWho))];/* 陣列＝任一組條件 */if(b.need&&!flagOk(b.need))return [];
  const js=b.job?[].concat(b.job):null,ts=b.tr?[].concat(b.tr):null,its=b.item?[].concat(b.item):null;
  return able().filter(p=>(!js||js.includes(p.kind))&&(!ts||ts.some(t=>tr(p,t)))&&(!its||(b.any?its.some(k=>hasI(p,k)):its.every(k=>hasI(p,k)))))}
const TBG=['good','mid','bad'];
function tbW(c,i){const m=(LV[G.lv]||{}).tbMul;const mul=(typeof m==='function'?m():m)||{};
  const told=i!=null&&G.told&&G.told[i]&&c.sign&&c.sign.w||{};
  return c.tb.map(r=>(r.need&&!flagOk(r.need))||(r.hide&&flagOk(r.hide))?0:(r.w==null?1:r.w)*(mul[r.g]==null?1:mul[r.g])*(told[r.g]==null?1:told[r.g]))}
function pickRes(c,j,i){const tb=c.tb,w=tbW(c,i);const ids=tb.map((r,k)=>k).filter(k=>w[k]>0);if(!ids.length)return tb[0];
  const has=g=>ids.some(k=>tb[k].g===g),top=g=>ids.filter(k=>tb[k].g===g).reduce((a,b)=>w[b]>w[a]?b:a);
  if(j==='crit')return tb[top(TBG.find(has))];
  if(j==='fumble')return tb[top([...TBG].reverse().find(has))];
  let pool=ids;
  if(j==='ok'){pool=ids.filter(k=>tb[k].g!=='bad');if(!pool.length)pool=ids}
  else if(j==='fail'){pool=ids.filter(k=>tb[k].g!=='good');if(!pool.length)pool=ids}
  let x=pool.reduce((a,k)=>a+w[k],0)*RNG();for(const k of pool){x-=w[k];if(x<0)return tb[k]}return tb[pool[pool.length-1]]}
// 開局種子決定的東西（開哪幾格、路況）用另一條亂數，跟按選項的順序無關
function subRng(s){s=s>>>0;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
function dkSt(){const D=G.dk||(G.dk={});D.on=D.on||{};D.seen=D.seen||[];D.cc=D.cc||{};if(D.ret===undefined)D.ret=null;return D}
function dkPrep(L){const R=L&&ROUTE[L];if(!G||!R||(!R.slots&&!R.road))return;const D=dkSt();if(D.on[L])return;
  const rg=subRng(seedKey(G.sd||0,'prep',L));const sl=R.seq.filter(id=>N[id]&&N[id].slot);let on=sl.slice();
  if(R.slots){const [a,b]=R.slots;const k=Math.min(sl.length,a+Math.floor(rg()*(b-a+1)));while(on.length>k)on.splice(Math.floor(rg()*on.length),1)}
  D.on[L]=on;for(const x of R.road||[])if(G.flags['rd_'+x.id]==null)G.flags['rd_'+x.id]=rg()<x.p?1:0}
function dkOn(id){const nd=N[id];if(!nd||!nd.slot||!G)return false;dkPrep(nd.L);return (dkSt().on[nd.L]||[]).includes(id)}
let DKL=null;const dkList=k=>((DKL||(DKL=Object.keys(N).reduce((o,id)=>{const d=N[id].deck;if(d)(o[d]=o[d]||[]).push(id);return o},{})))[k]||[]);
function dkOk(n){const c=n.dcond;if(!c)return true;if(c.need&&!flagOk(c.need))return false;if(c.hide&&flagOk(c.hide))return false;
  if(c.d0&&dayN()<c.d0)return false;if(c.d1&&dayN()>c.d1)return false;if(c.stg&&!c.stg.includes(hotelStage()))return false;if(c.fn&&!c.fn())return false;return true}
const dkW=id=>{const w=N[id].w;const v=typeof w==='function'?w():w;return v==null?(N[id].cc?3:1):v};
// 抽法：本層「條件成立、這一局沒出過」的先抽，本層一般牌抽乾才從通用補；條件牌成立才插進來，一層最多 2 張
function dkDraw(sid){const L=N[sid].L,D=dkSt();const R=ROUTE[L]||{};
  const ok=id=>!D.seen.includes(id)&&dkOk(N[id]);
  const loc=dkList(L).filter(ok),norm=loc.filter(id=>!N[id].cc),cond=(D.cc[L]||0)<2?loc.filter(id=>N[id].cc):[];
  let pool=norm.concat(cond);if(!norm.length&&R.deck)pool=dkList(R.deck).filter(id=>ok(id)&&!N[id].cc).concat(cond);
  if(!pool.length)return null;
  const ws=pool.map(dkW),tot=ws.reduce((a,b)=>a+b,0);let x=tot*RNG(),id=pool[pool.length-1];for(let k=0;k<pool.length;k++){x-=ws[k];if(x<0){id=pool[k];break}}
  D.seen.push(id);if(N[id].cc)D.cc[L]=(D.cc[L]||0)+1;N[id].L=L;/* 通用牌跟著抽到它的地點 */return id}
/* ---- v0.60.0 選路翻牌（主人 2026-11-24 選 A，Claude 專案 zerocase/PROPOSAL_FORK_CARDS.md 第二節） ----
   抽牌格標 fork:1：先翻 2～5 張牌庫卡給玩家選路（線索＝卡的 peek，感知夠多看到 peek2），選了才進那張卡。
   張數：基本 3～4（這一格的子種子）；有手電筒、夜貓子或被動感知 14 以上 +1；警戒 6 以上 −1。
   分段：格子和牌庫卡標 seg（w／m／e），只翻同一段的卡，沒標的通用卡哪一段都能出現。
   沒被選的放回牌庫，下一格不出現（G.dk.skip）；條件牌一格最多 1 張、一層最多出現 2 張；翻出來的記在 G.dk.fk，讀檔回來一樣。 */
/* v0.61.0（主人 2026-11-24 05:15 選 A：分支再收束）：只有路口（fork:1）讓玩家選，2～3 條路；其他格子照順序自動抽一張（同一段），不用選 */
function dkForkN(){let k=2+Math.floor(subRng(seedKey(G.sd||0,'forkn',G.dk&&G.dk.fkn||0))()*2);
  if(able().some(p=>hasI(p,'flashlight')||tr(p,'nightowl')||passPer(p)>=14))k++;if((G.alarm||0)>=6)k--;return Math.max(2,Math.min(3,k))}
function dkFork(sid,n,salt){const S=N[sid],L=S.L,D=dkSt(),R=ROUTE[L]||{};D.skip=D.skip||[];D.fc=D.fc||{};
  const rg=subRng(seedKey(G.sd||0,'fork',sid+(salt||'')));D.fkn=sid;const k=n||dkForkN();
  const ok=id=>!D.seen.includes(id)&&!D.skip.includes(id)&&(!N[id].seg||N[id].seg===S.seg)&&dkOk(N[id]);
  const pick=(pool,n)=>{pool=pool.slice();const o=[];while(o.length<n&&pool.length){const ws=pool.map(dkW),tot=ws.reduce((a,b)=>a+b,0);let x=tot*rg(),j=pool.length-1;for(let q=0;q<pool.length;q++){x-=ws[q];if(x<0){j=q;break}}o.push(pool.splice(j,1)[0])}return o};
  const loc=dkList(L).filter(ok),cond=(D.cc[L]||0)<2?loc.filter(id=>N[id].cc):[];
  if(n===1){const o=pick(loc.filter(id=>!N[id].cc).concat(cond),1);const p2=o.length?o:R.deck?pick(dkList(R.deck).filter(id=>ok(id)&&!N[id].cc),1):[];if(p2[0]&&N[p2[0]].cc)D.cc[L]=(D.cc[L]||0)+1;D.fc[L]=(D.fc[L]||0)+1;return p2}/* 照順序自動抽：一般牌、條件牌一起照權重抽一張 */
  let cc=[];if(cond.length){const c=pick(cond,1)[0];if(rg()<Math.min(1,dkW(c)/3))cc=[c]}
  let got=pick(loc.filter(id=>!N[id].cc),k-cc.length);
  if(got.length+cc.length<k&&R.deck)got=got.concat(pick(dkList(R.deck).filter(id=>ok(id)&&!N[id].cc&&!got.includes(id)),k-cc.length-got.length));
  if(cc.length){got.splice(Math.floor(rg()*(got.length+1)),0,cc[0]);D.cc[L]=(D.cc[L]||0)+1}
  D.fc[L]=(D.fc[L]||0)+1;if(!n)D.fk=got.length?{id:sid,o:got}:null;return got}
// 選路卡的選項：每條路一個，【選路】，時間算移動；同一組翻牌回傳同一個陣列（「做過了」、投票靠索引）
const FKC={};
function forkCs(sid){const F=G&&G.dk&&G.dk.fk;if(!F||F.id!==sid)return [];const key=sid+'|'+F.o.join();if(FKC[key])return FKC[key];
  return FKC[key]=F.o.map(id=>{const n=N[id],pk=typeof n.peek==='function'?n.peek():n.peek;const c={t:'mv',kind:'選路',l:pk||n.n,go:id,fork:1};if(n.peek2)c.sign={t:n.peek2.t,dc:n.peek2.dc||12};return c})}
function forkTake(sid,id,others){const D=dkSt();D.seen.push(id);D.skip=others||[];D.ret=N[sid].next;N[id].L=N[sid].L;D.fk=null}
function forkPick(c){const F=dkSt().fk;forkTake(G.node,c.go,F?F.o.filter(x=>x!==c.go):[])}
/* ---- v0.60.0 開場不固定（PROPOSAL_FORK_CARDS 第八節）：301 房間卡最多 3 張，開場事件什麼時候來、來哪一張照種子 ----
   房間卡（op:1）的動作標 opk，做完記 op_<opk>、換下一張房間卡；開門出去（opout）從第 2 張起才看得到；第 3 件做完一定出去。
   G.op＝{n 做了幾件, ev 第幾件之後來（0＝不來）, k 哪一張, done}；開場事件卡標 opev:1，做完回房間（或出門）。 */
/* ---- v0.62.0 四個基本行動（主人 2026-11-24 11:29「開始做」；參考狐霖的後室 RPG；Claude 專案 zerocase/PROPOSAL_BASIC_ACTIONS.md） ----
   三樓走廊是一張常駐的行動卡（hub:1）：往前走／觀察四周／搜索這裡／找空房休息。只有往前走會推進（G.ex.p，玩家看不到數字）。
   往前走：從這一段的牌庫抽一張事件（有時一段很安靜）；p＝6 是 310 老夫妻、8 是轉角的馬可、12 是出口。事件、錨點做完回到走廊。
   觀察四周（感知 11，手電筒或夜貓子不用擲）：先看到下一張的線索；看到了可以「繞開，從另一邊走」，換一張不知道的。
   觀察、搜索、休息每個位置各一次，往前走之後重來；都會花時間。 */
const EXS=p=>p<=3?'w':p<=7?'m':'e',EXANC={6:'A4f',8:'A6d',12:'A6'};
function exSt(){if(!G.ex)G.ex={p:0,fresh:1,nx:null,quiet:0};return G.ex}
function exDraw(seg){const X=exSt();return dkFork('AX'+seg,1,'#'+X.p+'.'+(X.d||0))[0]||null}
function exNext(c,res){const X=exSt(),D=dkSt(),a=c.exa,okd=!c.k||res===c.ok;
  if(a==='look'){G.flags.ex_look=1;X.fresh=0;if(okd){if(EXANC[X.p+1])G.flags.ex_anc=1;else{X.nx=X.nx||exDraw(EXS(X.p+1));if(X.nx)G.flags.ex_seen=1}}return 'AH'}
  if(a==='search'){G.flags.ex_srch=1;X.fresh=0;return 'AS'+EXS(X.p)}
  if(a==='rest'){G.flags.ex_rest=1;X.fresh=0;return 'AH'}
  let skip=[];if(a==='detour'&&X.nx){skip=[X.nx];X.nx=null;X.d=(X.d||0)+1}
  for(const k of ['ex_look','ex_seen','ex_srch','ex_rest','ex_anc'])delete G.flags[k];
  X.p++;X.fresh=1;X.quiet=0;if(EXANC[X.p]){X.nx=null;return EXANC[X.p]}
  let id=X.nx;X.nx=null;
  if(!id){if(X.p>1&&!skip.length&&subRng(seedKey(G.sd||0,'quiet',X.p))()<.2){X.quiet=1;return 'AH'}D.skip=skip;id=exDraw(EXS(X.p))}
  if(!id){X.quiet=1;return 'AH'}
  forkTake('AX'+EXS(X.p),id,skip);D.ret='AH';return id}
const OPEV=['A2','AO2','AO3','AO4','AO5'];
function opSt(){if(!G.op){const rg=subRng(seedKey(G.sd||0,'open','A'));const a=rg(),b=rg();G.op={n:0,ev:a<.3?1:a<.65?2:a<.85?3:0,k:Math.min(4,Math.floor(b*5)),done:0}}return G.op}
/* v0.63.1（主人 2026-11-24 17:46）：301 也改成情境探索。房間是一串會變的情境：醒來（A1）→ 窗邊（A1w）／書桌旁（A1m）／門邊（A1d）→ 準備出去（A1z）；
   選項標 opgo＝下一個情境，選了就換卡，不回到剩下的動作清單。開場事件照種子插在第 1 個（ev 1）或第 2 個選擇（ev 2、3）之後，打斷原本要去的情境，結束後接回去（G.op.nx）。 */
function opNext(c){const nd=N[G.node];if(!G.op&&nd.opev)G.op={n:3,ev:0,k:0,done:1};/* 舊存檔停在撞門那張：做完直接出門 */const o=opSt(),out=N.A1.next;
  if(c.opout)return out;
  if(nd.opev){const nx=o.nx||(o.n>=3?'OUT':'A1z');o.nx=null;return nx==='OUT'?out:nx}
  const nx=c.opgo||'OUT';o.n++;G.flags.op_any=1;
  if(!o.done&&o.ev&&Math.min(2,o.ev)===o.n&&nx!=='OUT'){o.done=1;o.nx=nx;return OPEV[o.k]}
  return nx==='OUT'?out:nx}
/* ---- v0.63.0 情境探索（主人 2026-11-24 與 GPT 討論定案，ZEROCASE_HOTEL_EXPLORATION_SPEC；第一階段只有首次旅館三樓） ----
   取消 v0.62.0 的常駐四個基本行動（AH）。每次有效選擇結算後，原卡所有選項關閉，直接進下一個情境。
   地理固定：301 → 西段（301～306）→ 轉角（305 前）→ 中段（307～310）→ 防火門 → 東段 → 走廊盡頭的出口（A6）。
   每局不同：每一段裡的隨機情境張數、順序、哪幾張、未知客房（AU）裡有什麼，都照種子；固定房號的劇情只在自己那一段。
   G.xp＝{q 這一層的路線表, k 走到第幾格, seg 現在哪一段, ne 東段走過幾張, seen 這一局出過的, rm 現在這扇門, rooms, dq 搜索深挖, cc 條件牌張數}
   路線表的格子：卡片代號（固定）、'R'（從這一段的牌庫抽一張）、'?代號'（條件成立才出現）、'@段'（換段，印一段走路的描寫）。
   下一張在真的走進去（enterNode('AN')）時才決定：戰鬥、警戒波次打完，照當下的狀態重新判斷。 */
/* v0.64.0（主人 2026-11-24 20:52）：三樓專屬的地理、節點、出口條件、牌庫設定搬進 XPL.A，其他樓層和之後的地點共用同一套引擎。
   XPL[地點]＝{mark 記號節點, aq 繼續翻的節點, ex 出口卡（不套情境探索）, skip 不套的卡, last 走到底的那張, cnt 計數的段落,
     plan(rg,X) 路線表, cond(id,rg,X) 條件卡成立嗎, draw(seg,rg,X) 抽一張（沒寫就照 deck 抽）, deck 牌庫, segIn(X,t) 換段的描寫, ch(X) 依地理多出來的選項, run 不再停留跳到哪一張}
   三樓的設定原樣搬過來，同一個種子走出來的路線、遇到的卡都和 v0.63.1 一樣（tests/explore.test.cjs、tests/hotel-xp.test.cjs）。 */
/* 地點設定 XPL 寫在 story4.js（三樓在「v0.64.0 共用情境探索：三樓設定」）；這裡只有共用的引擎 */
const xpL=()=>G&&XPL[G.lv]?G.lv:null;
const xpOn=()=>{const L=xpL(),C=L&&XPL[L];return !!(C&&G.ev==null&&N[G.node]&&!N[G.node].op&&!C.ex.includes(G.node)&&!(C.skip||[]).includes(G.node))};
function xpSt(L){L=L||G.lv;const C=XPL[L];if(!C)return G.xp;
  if(!G.xp||(G.xp.L||'A')!==L){G.xp={k:0,seg:null,ne:0,seen:[],rooms:{},cc:0};if(L!=='A')G.xp.L=L}/* 三樓的狀態和 v0.63.1 一樣（不加 L）；換到別的樓層才重新開一份 */
  const X=G.xp;if(!X.q){X.q=xpPlan(X);if(L!=='A')xpResume(X)}
  return X}
// 剛走進這一層，或是讀進舊存檔（v0.63.1 以前停在二樓以下）：路線表上已經走過的卡（v_ 旗標）算看過，接在最後走過的那一張後面
function xpResume(X){let p=-1;X.q.forEach((t,i)=>{const id=t[0]==='?'?t.slice(1):t;if(N[id]&&G.flags['v_'+id]){p=i;if(!X.seen.includes(id))X.seen.push(id)}});
  if(p>=0){X.k=p+1;for(let i=p;i>=0;i--)if(X.q[i][0]==='@'){X.seg=X.q[i].slice(1);break}}
  return X}
function xpPlan(X){const L=X.L||'A';return XPL[L].plan(subRng(seedKey(G.sd||0,'xplan',L)),X)}
function xpCond(id){const X=G.xp,C=XPL[X.L||'A'];const rg=subRng(seedKey(G.sd||0,'xpc',id));
  if(X.seen.includes(id))return false;return C.cond?C.cond(id,rg,X):true}
function xpDraw(seg){const X=G.xp,L=X.L||'A',C=XPL[L],rg=subRng(seedKey(G.sd||0,'xpd',L==='A'?X.k:L+X.k));
  if(C.draw)return C.draw(seg,rg,X);
  const ok=id=>!X.seen.includes(id)&&(!N[id].seg||[].concat(N[id].seg).includes(seg))&&dkOk(N[id])&&(!N[id].cc||X.cc<2);
  const pool=dkList(C.deck).filter(ok);if(!pool.length)return null;
  const ws=pool.map(dkW),tot=ws.reduce((a,b)=>a+b,0);let x=tot*rg(),id=pool[pool.length-1];for(let i=0;i<pool.length;i++){x-=ws[i];if(x<0){id=pool[i];break}}
  X.seen.push(id);if(N[id].cc)X.cc++;return id}
// 走進下一個情境：路線表往前走到第一張成立的卡；沒有合格的情境就照地理走到下一段，最後一定到出口
function xpGen(L){const X=xpSt(L),C=XPL[X.L||'A'];
  for(let n=0;n<60&&X.k<X.q.length;n++){const t=X.q[X.k++];
   if(t[0]==='@'){X.seg=t.slice(1);const s=C.segIn?C.segIn(X,t):C.segt&&C.segt[X.seg];if(s)out(s,'',true);continue}
   if(t==='R'){const d=xpDraw(X.seg);if(d){if(X.seg===C.cnt)X.ne++;return d}continue}
   if(t[0]==='#'){if(C.gate&&!C.gate(t.slice(1),X)){while(X.k<X.q.length&&X.q[X.k]!=='/')X.k++;X.k++}continue}/* 「#名稱」到「/」是一段只在條件成立時才走的路（例：從員工樓梯下來的人，才從員工通道繞到前場） */
   if(t==='/')continue;
   const id=t[0]==='?'?t.slice(1):t;if(t[0]==='?'&&!xpCond(id))continue;if(X.seen.includes(id))continue;if(N[id].cond&&!flagOk(N[id].cond))continue;
   X.seen.push(id);if(X.seg===C.cnt&&id!==C.last)X.ne++;return id}
  return C.last}
// 從別的地方直接走進路線表上的卡（樓梯、窗戶、選項的 go）：接在那張卡後面，前面沒走過的跳過
function xpSync(id,load){const nd=N[id],C=nd&&XPL[nd.L];if(!C||C.ex.includes(id)&&!load)return;const X=load?G.xp:xpSt(nd.L);if(!X||!X.q)return;
  const at=t=>t===id||t==='?'+id;if(X.k>0&&at(X.q[X.k-1]))return;/* 剛才就是照路線表走進來的 */
  let p=-1;for(let i=X.k;i<X.q.length;i++)if(at(X.q[i])){p=i;break}if(p<0)return;
  X.k=p+1;for(let i=p;i>=0;i--)if(X.q[i][0]==='@'){X.seg=X.q[i].slice(1);break}if(!X.seen.includes(id))X.seen.push(id)}
// 搜索深挖：快速翻完，這張卡如果還有仔細翻的地方，換一張新的卡（繼續深入／帶著所得離開），原卡不再出現
const xpDeepSrc=id=>(N[id]&&N[id].c||[]).filter(c=>c.t==='sd'&&!c._hid&&visible(c));
function xpTook(res){const r=(res&&res.r)||{};return {items:Object.assign({},r.items||{}),gear:r.gear||null,usd:r.usd||0}}
function xpDeepRes(res){const T=G.xp&&G.xp.dq&&G.xp.dq.took;if(!T||!res||!res.r)return res;const r=Object.assign({},res.r);let cut=0;
  if(r.items){const it=Object.assign({},r.items);for(const [k,q] of Object.entries(T.items))if(it[k]){const x=Math.min(q,it[k]);it[k]-=x;cut+=x;if(it[k]<=0)delete it[k]}if(Object.keys(it).length)r.items=it;else delete r.items}
  if(T.gear&&r.gear===T.gear){delete r.gear;delete r.mag;cut++}if(T.usd&&r.usd){r.usd=Math.max(0,r.usd-T.usd);if(!r.usd)delete r.usd;cut++}
  return Object.assign({},res,{r,t:res.t+(cut?'\n\n剛才已經拿走的，這次沒有再算進去。':'')})}
function xpNext(c,res){const X=xpSt();const C=XPL[X.L||'A'];const a=c.xpa;if(c.xpx==='run'||c===XP_RUN)xpRun();
  if(a==='listen'){X.rm.heard=res===c.ok?2:1;return 'AUl'}
  if(a==='in'){if(X.rm.lk&&X.rm.k==='empty')G.flags.xp_lk=1;else delete G.flags.xp_lk;return X.rm.k==='surv'?'AUs':'AUe'}
  if(c.t==='sq'&&res&&!res.fight&&!res.go&&res.g!=='bad'&&!XP_SOLO){const d=xpDeepSrc(G.node);if(d.length){X.dq={from:G.node,took:xpTook(res)};return C.aq}}
  if(G.node===C.aq)X.dq=null;
  return C.mark}
function xpCh(cs){if(!xpOn()||!G.xp||!G.xp.q||(G.xp.L||'A')!==G.lv||N[G.node].hub)return cs;const C=XPL[G.lv];const o=C.ch?C.ch(G.xp):[];
  return o.length?cs.concat(o):cs}
function xpRun(){const X=xpSt(),C=XPL[X.L||'A'];const to=C.run||C.last;const i=X.q.indexOf(to);if(i>=0)X.k=i}
/* ---- 多人：同一個場景裡分頭做（spec 第 9 節）。卡片標 split:1，選項標 solo:1（各自做）與 spot（同一個地方只能一個人）。
   沒標 solo 的選項（離開、躲起來）照全隊投票。全員送出後：各自做的依隊伍順序結算，時間只算最長的那一件；
   有人選了全隊的選項就照多數決，沒有的話一起往下一個情境。中途打起來，還沒輪到的人不算做過。 */
let XP_SOLO=0;
const xpSplit=()=>!!(MP()&&G&&G.ev==null&&N[G.node]&&N[G.node].split);
function xpSoloOk(pid,i){const cs=choices(),c=cs[i];if(!c||!c.solo)return true;const p=P(pid);if(c.blu||reqList(c).length){if(!rollEl(c).includes(p))return false}
  for(const [q,j] of Object.entries(G.votes||{}))if(q!==pid&&cs[j]&&cs[j].solo&&cs[j].spot===c.spot)return false;return true}
async function xpSplitResolve(){const cs=choices();const vs=voters().filter(p=>G.votes[p.pid]!=null);
  const solo=G.players.filter(p=>vs.includes(p)&&cs[G.votes[p.pid]].solo&&!p.down);const grp={};for(const p of vs)if(!cs[G.votes[p.pid]].solo)grp[p.pid]=G.votes[p.pid];
  const mx=Math.max(0,...solo.map(p=>tMin(cs[G.votes[p.pid]])));
  if(solo.length){out(`大家分頭動手：${solo.map(p=>`${nm(p)}${cs[G.votes[p.pid]].l}`).join('；')}。`,'sys',true);if(await passTime(mx))return}
  XP_SOLO=1;try{for(const p of solo){const i=G.votes[p.pid],c=cs[i];reseed(G.stp||0,G.node,'',i,p.pid);out(`<span class="me">▸ ${c.l}</span><small class="who">　${esc(p.name)}</small>`,'act',true);
    const r=c.k?await check(p,c.k,c.d,c.l,0):null;let res=c.tb?pickRes(c,r?(r.crit?'crit':r.fumble?'fumble':r.ok?'ok':'fail'):null,i):r?(r.ok?c.ok:c.ng):c.ok;const bad=c.tb?res.g==='bad':r?!r.ok:false;
    if(!res)continue;resultAudio(res);if(res.t)out(res.t,bad?'bad':'');await outcome(res,p);if(G.over)return;
    if(res.fight){XP_SOLO=0;G.after=xpNext(c,res);G.winR=res.win||null;await startFight(moreFoes(res.fight));return}}}finally{XP_SOLO=0}
  const g=Object.keys(grp).length?+tally(grp,[]):null;
  if(g!=null){const actor=vs.find(p=>grp[p.pid]===g)||ctl()[0];return doChoice(g,actor)}
  const nx=XPL[G.lv]?XPL[G.lv].mark:'AN';if(await alarmCheck(nx))return;return enterNode(nx)}
