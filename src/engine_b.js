/* ================= 音效 ================= */
let AC=null,NB=null,SFX_MASTER=null;const BUF={};
/* ZeroCase Audio Mix v2 / 2026-11-14：依事件分類統一短音效增益；不改動原始檔名與 BGM。 */
const SFX_TYPES={
  ui:['click','ok','crit','rattle','land','dry'],
  movement:['stairs','step','zstep','dooropen','doorclose'],
  foley:['heal','pill','rummage','zipper','drawer','pickup','equip','craft','eat','gulp'],
  combat:['crossbowshot','piercehit','bowdraw','bowimpact','beretta','berettaReload','revolver','revolverCock','casing','fist','claw','knife','headshot','mthrow','mimpact','death','fal','falReload','mp5','mp5Reload','rifle','bolt','bite','smash','splat','spit','thud','squish','bhit','shotgun','sgpump','sgshell','sgshellbr','sgopen','sgclose','revopen','reveject','revshell','revclose','m500','whoosh','groan','hurt','ext','zap'],
  system:['level','ng','fumble','miss'],
  environment:['rain_indoor_loop','rain_outdoor_loop','thunder_distant_01','thunder_distant_02','glassbreak','woodknock','woodimpact','genstart','genloop','firealarm','dryfire','glassstep','waterpipe','pumpmix','pumpstop','radiostatic','radio02','radio23','radio24','doorlocked']
};
// 初始音量級距：待桌機與手機試聽後再微調；不是已完成 LUFS 實測的數據。
const SFX_CATEGORY_GAIN={ui:.56,movement:.65,foley:.78,combat:.92,system:.8,environment:.6};
// 解碼峰值接近滿刻度的素材另外衰減；實際聽感仍待手機／耳機驗收。
const SFX_TRIM={crossbowshot:.85,piercehit:.8,bowdraw:.85,bowimpact:.8,rain_indoor_loop:.8,rain_outdoor_loop:.8,thunder_distant_01:.45,thunder_distant_02:.45,beretta:.72,revolver:.72,m500:.80,fal:.65,mp5:.65,rifle:.7,shotgun:.65,headshot:.4,dryfire:.55,glassbreak:.65,woodknock:.55,woodimpact:.45,firealarm:.28,genstart:.5,genloop:.3,glassstep:.7,waterpipe:.35,pumpmix:.45,pumpstop:.45,radiostatic:.5,radio02:1,radio23:1,radio24:1};
const SFX_OFFSET={woodknock:.85,glassbreak:.265};/* v0.71.2 播放時跳過檔案開頭靜音（秒），不改檔案；緩衝夠長才套用。glassbreak 可聽見的碎裂約在 0.265～0.271 秒，對齊起音；走 play()／sfx() 的碎玻璃，以及 cueAt／shotCue 組合槍聲裡的玻璃，一併套用。遠距 beretta 的槍聲偏移由 shotCue 另外傳入，不寫進這張表（避免近處 shot1／戰鬥槍聲一併提早）。 */
const SFX_CATEGORY=Object.fromEntries(Object.entries(SFX_TYPES).flatMap(([cat,names])=>names.map(n=>[n,cat])));
function sfxLevel(k,v){const raw=Number(v??1);return Math.max(0,Math.min(1.5,Number.isFinite(raw)?raw:1))*(SFX_CATEGORY_GAIN[SFX_CATEGORY[k]]??.85)*(SFX_TRIM[k]??1)}
// Web Audio 合成聲原本忽略音量參數；僅在同步排程 SYN 期間設定縮放倍率。
let SFX_SYN_SCALE=1;
function synthAtVolume(k,v,scale){const previous=SFX_SYN_SCALE;SFX_SYN_SCALE=scale;try{return SYN[k](v)||0}finally{SFX_SYN_SCALE=previous}}

const SFILES=['ng','fumble','miss','sgpump','sgshell','sgshellbr','sgopen','sgclose','revopen','reveject','revshell','revclose','m500','piercehit','bowdraw','bowimpact','rain_indoor_loop','rain_outdoor_loop','thunder_distant_01','thunder_distant_02','heal','pill','rummage','stairs','zipper','step','drawer','pickup','dooropen','doorclose','beretta','berettaReload','revolver','revolverCock','casing','fist','claw','knife','zstep','headshot','mthrow','mimpact','death','click','equip','fal','falReload','mp5','mp5Reload','rifle','bolt','bite','smash','splat','spit','thud','squish','bhit','shotgun','glassbreak','firealarm','genstart','genloop','dryfire','woodknock','woodimpact','glassstep','waterpipe','pumpmix','pumpstop','radiostatic','radio02','radio23','radio24'];
function audio(){if(!UI.snd)return null;try{if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)();SFX_MASTER=AC.createGain();SFX_MASTER.gain.value=.86;const limiter=AC.createDynamicsCompressor();limiter.threshold.value=-5;limiter.knee.value=3;limiter.ratio.value=10;limiter.attack.value=.004;limiter.release.value=.16;SFX_MASTER.connect(limiter);limiter.connect(AC.destination);const len=AC.sampleRate;NB=AC.createBuffer(1,len,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1}if(AC.state==='suspended'||AC.state==='interrupted'){const r=AC.resume();if(r&&r.catch)r.catch(()=>{})}return AC}catch(e){return null}}
let loading=null;const AUDIO_LOAD_STATUS={failed:new Set()};
function loadSounds(){
  if(loading)return loading;if(!audio())return Promise.resolve();
  loading=Promise.all(ZC_ASSET_LOADER.shortSounds().filter(n=>n!=='crossbowshot').map(n=>ZC_ASSET_LOADER.sound(n))).finally(()=>{loading=null});return loading;// v0.82.0：只解碼常駐短音效，長音效照預載範圍
}
function soundStatus(){return {expected:SFILES.length+(BUF.crossbowshot?1:0),loaded:Object.keys(BUF).length,failed:[...AUDIO_LOAD_STATUS.failed],ambient:AMBIENT?AMBIENT.id:null,active:ACTIVE_SFX.size}}
// 所有短音效及合成排程均可停止；不影響獨立的背景音樂。
let RADIO_UNTIL=0,PUMP_STOP_VISIT='';
const ACTIVE_SFX=new Set();
function trackSfx(source,gain){ACTIVE_SFX.add(source);source.onended=()=>{ACTIVE_SFX.delete(source);if(AMBIENT&&AMBIENT.source===source)AMBIENT=null;try{source.disconnect();gain.disconnect()}catch(e){}};return source}
function stopSfx(){ZC_ASSET_LOADER.cancel();RADIO_UNTIL=0;GEN_SFX_UNTIL=0;for(const source of ACTIVE_SFX){try{source.stop()}catch(e){}}ACTIVE_SFX.clear()}
let AMBIENT=null,AMBIENT_KEY='',AMBIENT_SPEC=null,AMBIENT_TOKEN=0,AMBIENT_TIMER=null,AUDIO_MOVING=false,GEN_SFX_UNTIL=0;
const ALARM_PLAYED=new Set(),THUNDER_PLAYED=new Set();let THUNDER_SOURCE=null;
function rainSpec(lv=G.lv){
  if(!weatherState().rain||['C','G','P','U','SA','SB','SC'].includes(lv))return null;
  const indoor=!!(LV[lv]||{}).indoor;
  return {id:indoor?'rain_indoor_loop':'rain_outdoor_loop',loop:true};
}
/* 事件觸發的雨：下 6 遊戲小時（主人 2026-12-07 定案，原本 90 分鐘）；規則在 weatherState（engine_c_surv.js） */
const EVENT_RAIN_MIN=360;
function beginRainAudio(){G.weatherOverride={kind:'rain',until:absMin()+EVENT_RAIN_MIN}}
function syncThunder(){
  if(!UI.snd||!G||G.over||AUDIO_MOVING||document.hidden||!rainSpec())return;
  const w=weatherState();if(w.kind!=='thunder'||THUNDER_PLAYED.has(w.key))return;
  const id=w.key.length%2?'thunder_distant_01':'thunder_distant_02';
  if(!BUF[id])return;THUNDER_PLAYED.add(w.key);if(THUNDER_PLAYED.size>100)THUNDER_PLAYED.delete(THUNDER_PLAYED.values().next().value);
  const ms=play(id,sfxLevel(id,(LV[G.lv]||{}).indoor?.45:1),18000);if(ms)THUNDER_SOURCE=[...ACTIVE_SFX].at(-1);
}
/* keepThunder：只換環境音（換節點、室內外切換、離開發電機），正在響的遠雷讓它播完（主人 2026-12-07 定案）；關聲音、切走分頁、離開遊戲才一起停 */
function stopAmbience(keepThunder){if(THUNDER_SOURCE&&!keepThunder){try{THUNDER_SOURCE.stop()}catch(e){}THUNDER_SOURCE=null}AMBIENT_TOKEN++;clearTimeout(AMBIENT_TIMER);AMBIENT_TIMER=null;if(AMBIENT){try{AMBIENT.source.stop()}catch(e){}AMBIENT=null}AMBIENT_KEY='';AMBIENT_SPEC=null}
/* 雨聲不中斷（主人 2026-12-07 定案，PROPOSAL_RAIN_WEATHER）：雨聲的 key 不含節點，只看「這一局＋雨聲檔名」（檔名本身分室內／室外），
   同一局、室內外沒變、還在下雨時換節點不重播；移動中（AUDIO_MOVING）正在下的雨照下，到了新節點再判斷室內外或地下。
   發電機、抽水機、水管綁定節點，key 照舊含節點與第幾次造訪，離開就停。 */
function ambientSpec(){
  if(!UI.snd||!G||G.over||document.hidden)return null;
  if(AUDIO_MOVING)return AMBIENT_SPEC&&AMBIENT_SPEC.rain?AMBIENT_SPEC:null;
  if(N[G.node]&&N[G.node].L!==G.lv)return null;
  const visit=G.audioVisit||0,base=G.rid+':'+G.node+':'+visit;
  const a=ambientKind(G.node,G.lv,PUMP_STOP_VISIT!==base);if(!a)return null;
  if(a.kind==='generator')return {id:'genloop',key:base+':generator',loop:true,delay:Math.max(0,GEN_SFX_UNTIL-Date.now(),ROLE==='client'?0:G.audioGenNode===G.node?Math.min(7500,(G.audioGenAt||0)+7500-Date.now()):0)};
  if(a.kind==='pump')return {id:'pumpmix',key:base+':pump',loop:true};
  if(a.kind==='pipes')return {id:'waterpipe',key:base+':pipes',loop:true};
  return {...a.rain,rain:true,key:G.rid+':rain:'+a.rain.id};
}
/* v0.82.0（T-014）：環境音的判斷抽出來，播放（ambientSpec）和預載範圍（ambientAt，ZC_ASSET_LOADER.plan 用）共用同一段，不會各寫一份對不上。 */
function ambientKind(node,lv,pumpOn=true){
  if((node==='G2'&&G.flags.power)||(node==='PP3'&&G.flags.ppgen))return {kind:'generator'};
  if(lv==='WP'&&pumpOn&&(node==='WP5'||node==='WP5b'&&!G.flags.wpfail&&G.flags.citywater))return {kind:'pump'};
  if(node==='WP4'&&G.flags.citywater)return {kind:'pipes'};
  const rain=rainSpec(lv);return rain?{kind:'rain',rain}:null;
}
/* 某個節點會用到的環境音（含下雨時的雷聲）；只看資料與目前旗標、天氣，不動任何狀態 */
function ambientAt(node){if(!G||!N[node])return [];const a=ambientKind(node,N[node].L);if(!a)return [];
  if(a.kind==='generator')return ['genloop'];if(a.kind==='pump')return ['pumpmix'];if(a.kind==='pipes')return ['waterpipe'];
  return [a.rain.id,'thunder_distant_01','thunder_distant_02']}
function syncAmbience(){
  if(G&&G.audioAlarmOff!=null&&G.audioAlarmOff===(G.audioVisit||0))stopSfxOf('firealarm');/* T-011：拆掉偵測器（audioStop）就停；隊友收到新狀態（setG）時也停 */
  const soft=!!(UI.snd&&G&&!G.over&&!document.hidden);/* 只是換環境音：遠雷播完 */
  const spec=ambientSpec();if(!spec){if(AMBIENT_KEY)stopAmbience(soft);return}
  if(AMBIENT_KEY===spec.key){syncThunder();return;}
  stopAmbience(soft);AMBIENT_KEY=spec.key;AMBIENT_SPEC=spec;const token=AMBIENT_TOKEN;
  const start=()=>{
    if(token!==AMBIENT_TOKEN||!UI.snd)return;
    const now=ambientSpec();if(!now||now.key!==spec.key)return;
    if(!now.loop&&ALARM_PLAYED.has(now.key))return;
    const a=audio(),buffer=BUF[now.id];if(!a||!buffer){AMBIENT_KEY='';return}
    const source=a.createBufferSource(),gain=a.createGain();source.buffer=buffer;source.loop=now.loop;gain.gain.value=sfxLevel(now.id,1);source.connect(gain);gain.connect(SFX_MASTER||a.destination);trackSfx(source,gain);
    AMBIENT={id:now.id,source};source.start();syncThunder();
    if(!now.loop){ALARM_PLAYED.add(now.key);if(ALARM_PLAYED.size>100)ALARM_PLAYED.delete(ALARM_PLAYED.values().next().value);source.stop(a.currentTime+Math.min(buffer.duration,now.ms/1000))}
  };
  const ready=()=>{if(token!==AMBIENT_TOKEN)return;const now=ambientSpec();if(!now||now.key!==spec.key)return;if(now.delay>0)AMBIENT_TIMER=setTimeout(start,now.delay);else start()};
  if(BUF[spec.id])ready();else ZC_ASSET_LOADER.sound(spec.id,1).then(ready).catch(()=>{});
}
function setSoundEnabled(on){UI.snd=on?1:0;if(!on){stopAmbience();stopSfx();if(SFX_MASTER)SFX_MASTER.gain.value=0}else{ZC_ASSET_LOADER.resetFailures();audio();if(SFX_MASTER)SFX_MASTER.gain.value=.86;syncAmbience();loading=null;loadSounds().then(syncAmbience)}}
/* v0.84.0 T-011（主人 2026-12-09）：AD3 煙霧偵測器響一段時間就自己停，不循環、不蓋掉雨聲；檔案開頭約 1.3 秒靜音，8 秒＝約 6.5 秒的警報聲 */
const AUDIO_MAX={firealarm:8000};
function stopSfxOf(id){if(!BUF[id])return;for(const s of [...ACTIVE_SFX])if(s.buffer===BUF[id]){try{s.stop()}catch(e){}}}
function resultAudio(o){
  if(!o)return;
  if(o.audioStop==='firealarm'){G.audioAlarmOff=G.audioVisit||0;syncAmbience()}
  if(o.audio==='genstart'){if(G.flags[o.audioFlag])return;G.audioGenAt=Date.now();G.audioGenNode=G.node;snd('genstart',1,7500)}
  else if(o.audio)for(const k of [].concat(o.audio))snd(k,1,AUDIO_MAX[k]);/* v0.67.0 可以是陣列；AUDIO_MAX 有寫的照那個長度播 */
}
function foeStep(f){return FT(f).fac==='inf'?'zstep':'step'}
function encounterStep(foes){return foes.some(f=>FT(f).fac==='inf')?'zstep':'step'}
function radioLine(id){snd(id,1,4000)}
function movementSound(from,to){const floors={A:3,B:2,E:1,F:1,G:-1,I:1};return floors[from]!=null&&floors[to]!=null&&floors[from]!==floors[to]?'stairs':'step'}
function headshotHit(w,aimed,crit,shot,spread,target,primary){return w.kind==='gun'&&aimed>0&&crit&&shot===0&&!spread&&target===primary}
// 探索沿用Evil；戰鬥成立立即切一般／激戰配樂，不另播遭遇曲。
const BGM=new Audio();
const BGM_MIX={mode:null,allowed:false,timer:null,epoch:0,fight:null,started:false,intense:false,tracks:{explore:BGM,battle:new Audio(),intense:new Audio()}};
for(const [mode,a] of Object.entries(BGM_MIX.tracks)){
  a.loop=true;a.preload='metadata';a.volume=mode==='explore'?.55:0;
  const stem=mode==='explore'?'bgm':mode==='intense'?'bgm_hitman_intense':'bgm_hitman_battle';
  a.src=ZC_ASSET_LOADER.url('sfx/'+stem+(a.canPlayType('audio/ogg; codecs="vorbis"')?'.ogg':'.mp3'));
  if(a.addEventListener)for(const event of ['canplay','playing','waiting','stalled','error'])a.addEventListener(event,()=>{a.zcState=event;ZC_ASSET_LOADER.media(mode,a,event);if(event==='playing'){a.zcBlocked=false;a.zcRetries=0}if(event==='waiting'||event==='stalled'){ZC_ASSET_LOADER.stats.bgmStalls++;if((a.zcRetries||0)<2){a.zcRetries=(a.zcRetries||0)+1;const epoch=BGM_MIX.epoch;setTimeout(()=>{if(epoch===BGM_MIX.epoch&&BGM_MIX.mode===mode&&UI.bgm&&!document.hidden)syncBgmState()},1500)}}});
  a.onerror=()=>{if(!a.src.split('?')[0].endsWith('.mp3')){a.src=ZC_ASSET_LOADER.url('sfx/'+stem+'.mp3');syncBgmState()}else{a.zcFailed=true;a.zcFailedAt=Date.now();syncBgmState()}};
}
function syncBgmState(){
  const M=BGM_MIX,F=G&&G.fight;
  if(F&&F.musicIntense==null)F.musicIntense=G.alarmFt===2;
  const id=F&&(F.musicId||G.rid+':legacy'),bgmNewFight=id!==M.fight;
  if(id!==M.fight){M.fight=id;M.started=false;M.intense=!!(F&&(F.musicIntense==null?G.alarmFt===2:F.musicIntense))}
  if(F&&F.musicIntense)M.intense=true;
  if(F&&F.musicStarted)M.started=true;
  const waiting=F&&Array.isArray(F.escaped)&&F.escaped.includes(MYPID);
  let mode=waiting?'explore':F?(M.intense?'intense':'battle'):G&&G.pendingBurn?'battle':'explore';
  if(M.tracks[mode].zcFailed)mode='explore';
  if(!M.allowed||!UI.bgm||document.hidden||G&&G.over){clearInterval(M.timer);M.timer=null;M.epoch++;for(const a of Object.values(M.tracks))try{a.pause()}catch(e){};return}
  const a=M.tracks[mode],changed=M.mode!==mode||(bgmNewFight&&mode!=='explore'&&!(G&&G.pendingBurn));
  if(changed){const old=M.mode;M.mode=mode;clearInterval(M.timer);const epoch=++M.epoch,from=Object.values(M.tracks).map(x=>x.volume),keys=Object.keys(M.tracks),at=Date.now(),ms=mode==='explore'?900:150;
    if(mode!=='explore'||old===null)a.currentTime=0;
    const fade=()=>{if(epoch!==M.epoch)return;const t=Math.min(1,(Date.now()-at)/ms);keys.forEach((k,i)=>{const x=M.tracks[k];x.volume=from[i]+((k===mode?(k==='explore'?.55:.30):0)-from[i])*t;if(t===1&&k!==mode){x.pause();if(k!=='explore')x.currentTime=0}});if(t===1){clearInterval(M.timer);M.timer=null}};
    M.timer=setInterval(fade,25);
  }else if(!M.timer){for(const [k,x] of Object.entries(M.tracks)){if(k===mode)x.volume=k==='explore'?.55:.30;else{x.pause();x.volume=0}}}
  if(a.paused)try{const playEpoch=M.epoch;a.zcPlayEpoch=playEpoch;const p=a.play();if(p&&p.then)p.then(()=>{if((M.mode!==mode||!M.allowed||!UI.bgm||document.hidden)&&a.zcPlayEpoch===playEpoch)a.pause()}).catch(e=>{a.zcBlocked=e.name==='NotAllowedError';ZC_ASSET_LOADER.media(mode,a,'error');if(a.zcBlocked)zcAssetAudioPrompt()})}catch(e){}
}
function beginEncounterBgm(){if(G&&G.fight){if(!G.fight.musicId)G.fight.musicId=G.rid+':'+Date.now();if(G.fight.musicIntense==null)G.fight.musicIntense=G.alarmFt===2}syncBgmState()}
function beginBattleBgmOnce(){const F=G&&G.fight;if(!F||G.over||F.musicStarted)return;F.musicStarted=true;syncBgmState();E('bgm',{rid:G.rid,id:F.musicId,intense:!!F.musicIntense});push()}
function restoreExploreBgm(){syncBgmState()}
function startBgm(){BGM_MIX.allowed=true;ZC_ASSET_LOADER.recoverMedia();syncBgmState()}
function stopBgm(){BGM_MIX.allowed=false;syncBgmState()}
// 播放並回傳「播完」的 Promise（max 為最長等待）
function play(n,vol=1,max=4000,delay=0,off){if(document.hidden||!UI.snd)return null;const a=audio();if(!a||a.state!=='running'||!BUF[n]){ZC_ASSET_LOADER.boost(n);return null}ZC_ASSET_LOADER.event('played',n);const s=a.createBufferSource();s.buffer=BUF[n];const g=a.createGain();g.gain.value=vol;s.connect(g);g.connect(SFX_MASTER||a.destination);trackSfx(s,g);let skip=Math.max(0,off!=null?off:(SFX_OFFSET[n]||0));if(skip&&skip>=BUF[n].duration-.05)skip=0;const ms=Math.min(max,Math.max(0,BUF[n].duration-skip)*1000);s.start(a.currentTime+delay,skip);s.stop(a.currentTime+delay+ms/1000);return ms}
function noise(t,dur,f,q,vol,type){const a=audio();if(!a)return;const s=a.createBufferSource();s.buffer=NB;const fl=a.createBiquadFilter();fl.type=type||'bandpass';fl.frequency.value=f;fl.Q.value=q||1;const g=a.createGain();g.gain.setValueAtTime(Math.max(.0005,vol*SFX_SYN_SCALE),a.currentTime+t);g.gain.exponentialRampToValueAtTime(.0005,a.currentTime+t+dur);s.connect(fl);fl.connect(g);g.connect(SFX_MASTER||a.destination);trackSfx(s,g);s.start(a.currentTime+t,Math.random()*.5);s.stop(a.currentTime+t+dur+.02)}
function tone(t,f,dur,vol,type,f2){const a=audio();if(!a)return;const o=a.createOscillator();o.type=type||'sine';o.frequency.setValueAtTime(f,a.currentTime+t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,a.currentTime+t+dur);const g=a.createGain();g.gain.setValueAtTime(.0001,a.currentTime+t);g.gain.linearRampToValueAtTime(Math.max(.0005,vol*SFX_SYN_SCALE),a.currentTime+t+.008);g.gain.exponentialRampToValueAtTime(.0005,a.currentTime+t+dur);o.connect(g);g.connect(SFX_MASTER||a.destination);trackSfx(o,g);o.start(a.currentTime+t);o.stop(a.currentTime+t+dur+.03)}
const SYN={
 humanstep(){noise(0,.06,550,1,.22,'lowpass');noise(.28,.06,650,1,.2,'lowpass');return 360},
 infectedstep(){noise(0,.28,240,.7,.23,'lowpass');noise(.4,.22,380,.7,.19,'lowpass');return 660},
 doorlocked(){noise(0,.04,1700,3,.18);noise(.12,.05,1100,2,.18);tone(.02,240,.13,.07,'triangle',170);return 200},
 rattle(len){let t=0;const n=Math.round(9*len);for(let i=0;i<n;i++){const k=i/n;t+=.035+k*k*.09+Math.random()*.02;noise(t,.028,2400+Math.random()*2200,6,.32*(1-k*.5));if(Math.random()<.4)tone(t,900+Math.random()*700,.03,.05,'triangle')}return t*1000},
 land(){noise(0,.09,320,.8,.5,'lowpass');tone(0,140,.14,.28,'sine',70);noise(.01,.03,3200,5,.18);return 150},
 ok(){tone(0,523,.22,.12,'triangle');tone(.09,784,.3,.12,'triangle');return 380},
 crit(){[523,659,784,1046].forEach((f,i)=>tone(i*.07,f,.35,.12,'triangle'));noise(0,.5,6000,.5,.04,'highpass');return 560},
 /* v0.24.3 失敗、大失敗、落空加重（主人：不夠強烈）。失敗＝悶響＋兩個互相打架的低音往下沉；大失敗＝低頻重擊＋不和諧和弦一路往下＋第二下重擊 */
 ng(){tone(0,82,.42,.26,'sine',50);noise(0,.16,260,.8,.45,'lowpass');tone(.02,233,.34,.13,'square',165);tone(.02,220,.36,.11,'sawtooth',155);return 480},
 fumble(){tone(0,92,.95,.36,'sine',30);noise(0,.5,170,.7,.6,'lowpass');noise(.01,.07,2600,3,.22);tone(.05,233,.75,.13,'sawtooth',104);tone(.05,247,.75,.12,'sawtooth',110);tone(.05,349,.6,.07,'square',156);tone(.36,64,.65,.26,'sine',36);noise(.36,.25,150,.7,.4,'lowpass');return 1000},
 miss(){for(let i=0;i<6;i++)noise(i*.03,.07,2000-i*270,1.3,.34-i*.03);tone(.02,320,.22,.07,'sine',110);noise(.2,.1,240,.8,.18,'lowpass');return 330},
 whoosh(){noise(0,.22,900,.7,.35);return 220},
 groan(){tone(0,95,1.1,.09,'sawtooth',70);tone(0,141,1.1,.05,'sawtooth',108);noise(0,1,300,3,.06);return 1100},
 hurt(){noise(0,.25,400,1,.35,'lowpass');tone(0,220,.25,.1,'sawtooth',120);return 260},
 craft(){noise(0,.08,2000,2,.2);noise(.15,.08,1600,2,.2);tone(.3,660,.15,.08,'triangle');return 450},
 dry(){noise(0,.02,3000,8,.35);tone(0,1500,.02,.06,'square');return 60},
 eat(){noise(0,.08,1800,2,.15);noise(.18,.08,1500,2,.15);noise(.36,.08,1700,2,.12);return 450},
 gulp(){tone(0,180,.12,.12,'sine',120);tone(.2,170,.12,.1,'sine',110);return 350},
 ext(){noise(0,.8,2500,.5,.4,'highpass');return 800},
 zap(){noise(0,.35,4200,.8,.35,'highpass');tone(0,60,.3,.14,'square',55);tone(.05,1800,.12,.06,'sawtooth',900);return 360},
 level(){tone(0,55,2.2,.16,'sawtooth',48);tone(0,82,2.2,.08,'sine',77);noise(0,2,180,2,.08,'lowpass');return 2200}
};
// v0.76.1：失敗／大失敗／落空優先播放主人定案音檔；同名 SYN 只作載入失敗備援。其他音效的合成備援維持原樣。
const FALL={ng:'ng',fumble:'fumble',miss:'miss',sgpump:'dry',sgshell:'dry',sgshellbr:'dry',sgopen:'dry',sgclose:'dry',revopen:'dry',reveject:'dry',revshell:'dry',revclose:'dry',crossbowshot:'whoosh',piercehit:'hurt',bowdraw:'whoosh',bowimpact:'hurt',heal:'craft',pill:'craft',rummage:'craft',stairs:'land',zipper:'craft',step:'humanstep',drawer:'craft',pickup:'ok',dooropen:'land',doorclose:'land',beretta:'fumble',berettaReload:'dry',revolver:'fumble',m500:'fumble',revolverCock:'dry',casing:'dry',fist:'hurt',claw:'hurt',knife:'hurt',zstep:'infectedstep',headshot:'fumble',mthrow:'whoosh',mimpact:'fumble',death:'fumble',click:'dry',equip:'dry',bite:'hurt',smash:'fumble',splat:'hurt',spit:'whoosh',thud:'land',squish:'hurt',bhit:'dry',shotgun:'fumble',fal:'fumble',falReload:'dry',mp5:'fumble',mp5Reload:'dry',rifle:'fumble',bolt:'dry',dryfire:'dry'};
// 劇情裡受傷的聲音：照文字判斷是什麼弄傷的（電、刀刃玻璃、槍、火、撞擊），都不是就用程式合成的悶哼
function hurtSnd(t){t=String(t||'');if(/電|火花|觸電/.test(t))return 'zap';if(/玻璃|割|刺絲|刀|劃/.test(t))return 'knife';if(/子彈|槍|彈丸/.test(t))return 'bhit';/* v0.13.3 燒燙傷不再用燃燒瓶的爆炸聲，改用一般受傷聲 *//* v0.24.6 只有被感染者攻擊才用抓咬聲（原本「指甲發紫」「抓住鋼索」「咬著牙」也會播成被咬）；夾、墜、扭、拐到算撞擊 */if(/牠|感染者|爪|咬住|咬了|咬在|被咬|齒痕|撲上|撲過來|撲倒你|抓傷|抓破|抓住了你|指甲陷進/.test(t))return 'claw';if(/摔|砸|撞|掉|壓|踢|打|夾|墜|扭|歪/.test(t))return 'thud';return 'hurt'}
// sfx 回傳毫秒長度；await sfxW 會等到聲音播完
function sfx(k,v,max){
  // 隊友會先收到停機演出、再收到新狀態；立即停掉舊節點的循環直到下一次進入。
  if(k==='pumpstop'&&G){PUMP_STOP_VISIT=G.rid+':'+G.node+':'+(G.audioVisit||0);if(AMBIENT&&AMBIENT.id==='pumpmix')stopAmbience()}
  if(!UI.snd||document.hidden)return 0;
  if(k==='bowhit'||k==='bowmiss')return playBowShot(k==='bowhit',v);
  if(SCUE[k]){try{return shotCue(k,v)}catch(e){console.warn('[ZeroCase audio] 音效播放失敗',k,e);return 0}}
  if(['arrowhit','arrowmiss','xbowhit','xbowmiss'].includes(k))return playArrowAudio(k.startsWith('xbow')?'crossbow':'bow',k.endsWith('hit'),false,v);
  try{
    if(/^radio\d{2}$/.test(k)&&Date.now()<RADIO_UNTIL)return 0;
    const gain=sfxLevel(k,v);
    if(gain<=0)return 0;
    // 優先使用 Web Audio 合成音；其 tone/noise 已使用 SFX_SYN_SCALE。
    if(SYN[k]&&!FALL[k])return synthAtVolume(k,v,gain);
    const ms=play(k,gain,max);
    if(ms!=null){if(/^radio\d{2}$/.test(k))RADIO_UNTIL=Date.now()+ms+250;if(k==='genstart')GEN_SFX_UNTIL=Date.now()+ms;return ms;}
    // 網路／解碼失敗時仍有退路；fallback 使用「原事件」音量類別。
    if(FALL[k]&&SYN[FALL[k]]){ZC_ASSET_LOADER.event('fallback',k);const ms=synthAtVolume(FALL[k],v,gain);if(k==='genstart')GEN_SFX_UNTIL=Date.now()+ms;return ms}
  }catch(e){console.warn('[ZeroCase audio] 音效播放失敗',k,e)}
  ZC_ASSET_LOADER.event('quiet',k);return 0;
}
// 同一個同步事件在每台裝置排程兩段音源，命中固定接在拉弓起始後 1.18 秒。
function playBowShot(hit,v=1){
  if(!UI.snd||document.hidden||Number(v)===0)return 0;
  const shot=sfx('bowdraw',v)||sfx('whoosh',v);
  const impact=hit?play('bowimpact',sfxLevel('bowimpact',v),2000,1.18):0;
  return Math.max(shot||0,impact?1180+impact:0);
}
async function bowAttackAudio(hit,mode='bow'){await loadArrowSound();const ms=snd(mode==='crossbow'?(hit?'xbowhit':'xbowmiss'):(hit?'arrowhit':'arrowmiss'),1);await wait(ms||(mode==='bow'?1900:1000))}
/* v0.67.0 組合音效（主人實玩回饋 SPEC_POLISH_AFTER_v0.66.0 第四節）：遠處槍聲用現有的 beretta／mp5／rifle 排成短連射，
   壓低音量、濾掉高頻，像從室外傳進來；glass 接在最後一發後面（far＝遠處的玻璃，一樣壓低）。間隔是畫面亂數（不吃種子），不鎖操作、不碰 BGM。
   這是演出，發數不代表實際攻擊次數。素材沒載入就不播（不換成別的聲音）。 */
const SCUE={
 farshot1:{gun:'beretta',n:[1,1],far:1},
 farshots:{gun:'beretta',n:[2,4],far:1},
 farshots2:{gun:'beretta',n:[2,2],far:1},
 farshotsglass:{gun:'beretta',n:[3,3],far:1,glass:'near'},
 farshots2glass:{gun:'beretta',n:[2,2],far:1,glass:'near'},
 farshots2glassfar:{gun:'beretta',n:[2,2],far:1,glass:'far'},
 streetshots3glassfar:{gun:'beretta',n:[3,3],far:.5,glass:'far'},
 shot1:{gun:'beretta',n:[1,1],far:0},
 shotsglass:{gun:'beretta',n:[3,4],far:0,glass:'near'},
 farmp5:{gun:'mp5',n:[1,1],far:1,len:2.8},
 farrifle:{gun:'rifle',n:[1,1],far:1,len:1.7}
};
const SCUE_FAR={1:{g:.38,lp:1500},.5:{g:.62,lp:2600}};
function cueAt(n,vol,t,lp,len,off){if(document.hidden||!UI.snd)return 0;const a=audio();if(!a||a.state!=='running'||!BUF[n]){ZC_ASSET_LOADER.boost(n);return 0;}ZC_ASSET_LOADER.event('played',n);const s=a.createBufferSource();s.buffer=BUF[n];const g=a.createGain();g.gain.value=vol;
  if(lp){const f=a.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;s.connect(f);f.connect(g)}else s.connect(g);
  g.connect(SFX_MASTER||a.destination);trackSfx(s,g);
  let skip=Math.max(0,off!=null?off:(SFX_OFFSET[n]||0));if(skip&&skip>=BUF[n].duration-.05)skip=0;
  const remain=Math.max(0,BUF[n].duration-skip),dur=Math.min(len||remain,remain),at=a.currentTime+t;
  s.start(at,skip);if(len&&len<remain){const fade=Math.min(.25,Math.max(.08,dur*.2));g.gain.setValueAtTime(vol,at+Math.max(0,dur-fade));g.gain.linearRampToValueAtTime(.0001,at+dur)}s.stop(at+dur+.02);return dur}
function shotCue(k,v=1){const C=SCUE[k];if(!C||!audio()||!BUF[C.gun]){if(C){ZC_ASSET_LOADER.boost(C.gun);ZC_ASSET_LOADER.event('quiet',k)}return 0;}const F=SCUE_FAR[C.far]||{g:1,lp:0};
  const n=C.n[0]+Math.floor(Math.random()*(C.n[1]-C.n[0]+1));
  const farB=C.far===1&&C.gun==='beretta';
  if(!farB){let t=0,last=0;for(let i=0;i<n;i++){cueAt(C.gun,sfxLevel(C.gun,v)*F.g,t,F.lp,C.len||(n>1?.55:0));last=t;t+=.16+Math.random()*.2}let end=last+Math.min(C.len||.55,BUF[C.gun].duration);if(C.glass&&BUF.glassbreak){const gt=last+.14,far=C.glass==='far';const d=cueAt('glassbreak',sfxLevel('glassbreak',v)*(far?.42:1),gt,far?2200:0);end=Math.max(end,gt+d)}return Math.round(end*1000)}
  /* v0.71.2 19b：遠距 beretta（窗戶意外 farshotsglass、故事窗 B1w／B2w 等）。開頭安靜 0.70 秒；第一槍更遠且不加回聲（0.24／1800）；後續槍間隔 0.70 秒，帶 55 ms 輕回聲（0.32／2200，回聲 0.42 倍／1400）；玻璃在最後一槍後 0.35 秒以近處音量接上（跳過 glassbreak 開頭靜音）。farshots2glassfar 的遠處玻璃、far:.5、近處槍、farmp5／farrifle 仍走上面舊路徑。不要把 0.213 寫進 SFX_OFFSET.beretta。 */
  const gunOff=C.gunOff!=null?C.gunOff:.213,gap=C.gap!=null?C.gap:.70,jitter=C.gapJitter!=null?C.gapJitter:0,pre=C.pre!=null?C.pre:.70;
  let t=pre,last=t,end=0;
  for(let i=0;i<n;i++){const first=i===0,g=sfxLevel(C.gun,v)*(first?.24:.32),lp=first?1800:2200;const d=cueAt(C.gun,g,t,lp,C.len||0,gunOff);last=t;end=Math.max(end,t+d);if(!first){const ed=cueAt(C.gun,g*.42,t+.055,1400,C.len||0,gunOff);end=Math.max(end,t+.055+ed)}t+=gap+Math.random()*jitter}
  if(C.glass&&BUF.glassbreak){const far=C.glass==='far';const gt=last+(C.glassDelay!=null?C.glassDelay:(far?.14:.35));const d=far?cueAt('glassbreak',sfxLevel('glassbreak',v)*.42,gt,2200):cueAt('glassbreak',sfxLevel('glassbreak',v),gt,0);end=Math.max(end,gt+d)}
  return Math.round(end*1000)}
async function sfxW(k,v,max,ratio=1){const ms=sfx(k,v,max);if(ms)await wait(ms*ratio*Math.max(.4,UI.spd))}
/* ================= 擲骰（本機演出） ================= */
/* ============ 擲骰 ============ */
const D20SVG=`<svg viewBox="-50 -50 100 100"><polygon class="face" points="0,-46 40,-23 40,23 0,46 -40,23 -40,-23"/><polygon class="edge" points="0,-26 23,14 -23,14"/><path class="edge" d="M0,-46 L0,-26 M40,-23 L23,14 M40,23 L23,14 M0,46 L23,14 M0,46 L-23,14 M-40,23 L-23,14 M-40,-23 L-23,14 M-40,-23 L0,-26 M40,-23 L0,-26"/></svg>`;
const D10SVG=`<svg viewBox="-50 -50 100 100"><polygon class="face" points="0,-46 42,-6 30,26 0,46 -30,26 -42,-6"/><path class="edge" d="M0,-46 L-18,12 L0,46 M0,-46 L18,12 L0,46 M-42,-6 L-18,12 M42,-6 L18,12 M-18,12 L18,12"/></svg>`;
const D6SVG=`<svg viewBox="-50 -50 100 100"><rect class="face" x="-42" y="-42" width="84" height="84" rx="14"/></svg>`;
let skipDice=null;
/* v0.31.2 骰子外形統一用二十面骰的樣子（主人 2026-11-18 02:40：不要方形的），點數範圍照各自的骰子 */
/* v0.24.4 擲骰（主人）：不丟進來、不彈跳，骰子在原地轉。不能略過（v0.24.6）。只在本機演出（隊友那邊各自播）。
   v0.31.2（主人 2026-11-18 02:32）：要看起來是整顆骰子在原地翻滾（不是只有平面打轉）——骰子本體（svg）同時繞三個軸轉，越轉越慢；
   數字保持正的、不跟著轉，一直快速亂跳，到落地音效響起的那一刻才換成骰出來的點數（showDice 停止時才寫入結果）。 */
/* v0.75.0 骰子序列演出（主人 2026-11-30 預覽核可）：全部一起轉，由左到右一顆一顆停；每顆停下當下顯示結果徽章與算式。
   第一顆 0.9 秒後停、之後每 0.45 秒停一顆，最後一顆多拖 0.3 秒；全部停下後停留 1.2 秒再淡出（皆乘遊戲速度）。
   骰子仍不能略過；單顆檢定、先攻、連打、連射、橫掃、敵人連擊全部走這一套。 */
const DICE_FIRST=900,DICE_GAP=450,DICE_LAST=300,DICE_HOLD=1200,DICE_FADE=350;
function dieSeq(dies,spec,T,onStop){
  const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;const now=()=>performance.now();const T0=now();let raf=0,stop=false,tk=0;
  const rs=()=>(Math.random()<.5?1:-1);
  const P=dies.map((d,i)=>({d,parts:[...d.children].filter(c=>c.tagName==='svg'||c.tagName==='SVG'),
    fx:(24+Math.random()*8)*rs(),fy:(20+Math.random()*8)*rs(),p:Math.random()*6,az:(540+Math.random()*360)*rs(),last:0,T:T[i],done:false}));
  const ease=t=>1-Math.pow(1-t,2.2);
  return new Promise(res=>{
    const finish=()=>{for(const [i,q] of P.entries())if(!q.done){q.done=true;for(const c of q.parts)c.style.transform='';onStop(i)}};
    const step=()=>{if(stop)return;const t1=now()-T0;
      for(const [i,q] of P.entries()){if(q.done)continue;
        if(t1>=q.T){q.done=true;for(const c of q.parts)c.style.transform='';onStop(i);continue}
        const t=t1/q.T,k=1-ease(t);
        /* 翻到側面最多 55 度，避免整顆變成一條線看不見；越接近各自的停止時間轉得越慢 */
        const tf=RM?'':`perspective(160px) rotateX(${(55*Math.sin(t*q.fx+q.p)*k).toFixed(1)}deg) rotateY(${(55*Math.cos(t*q.fy+q.p)*k).toFixed(1)}deg) rotateZ(${(q.az*k).toFixed(1)}deg)`;
        for(const c of q.parts)c.style.transform=tf;
        if(t1-q.last>45){q.last=t1;const S=spec.dice[i].sides;q.d.querySelector('b').textContent=S===10?urnd(0,9):urnd(1,S||20)}}
      if(P.every(q=>q.done)){res();return}
      raf=requestAnimationFrame(step)};
    raf=requestAnimationFrame(step);
    skipDice=()=>{stop=true;cancelAnimationFrame(raf);finish();res()};
  });
}
async function showDice(spec){
  await flush();
  const el=$('#dice');const f=FAST?.3:UI.spd;const n=spec.dice.length;
  /* 骰子大小隨顆數縮小，讓連射六顆也放得下 */
  const st=$('#stage'),W=el.clientWidth||800,big=st&&st.classList.contains('short')?66:78;
  const ds=Math.max(36,Math.min(big,Math.floor((W*.86-(n-1)*12-44)/n)));
  el.innerHTML=`<div class="tray"><div class="lb">${spec.label}<small>${spec.sub||''}</small></div><div class="drow">${spec.dice.map(d=>`<div class="dsl"><div class="die d20 ${d.foe?'enemy':''}" style="width:${ds}px;height:${ds}px">${D20SVG}<b style="font-size:${Math.round(ds*.34)}px">?</b></div><div class="dcap">${d.cap||'&nbsp;'}</div><div class="dbadge">${d.t||'&nbsp;'}</div><div class="deq">${d.eq||'&nbsp;'}</div></div>`).join('')}</div><div class="res">${spec.result||''}</div></div>`;
  el.hidden=false;el.classList.remove('out');
  const slots=[...el.querySelectorAll('.dsl')],dies=slots.map(s=>s.querySelector('.die'));
  const T=dies.map((_,i)=>Math.round((DICE_FIRST+i*DICE_GAP+(i===n-1?DICE_LAST:0))*f));
  sfx('rattle',Math.min(2.5,Math.max(.6,T[n-1]/900)));
  await dieSeq(dies,spec,T,i=>{
    const d=dies[i],dd=spec.dice[i],c=dd.cls!=null?dd.cls:(dd.sides>=10?spec.cls:'');
    d.querySelector('b').textContent=dd.val;void d.offsetWidth;d.classList.add('land');if(c)d.classList.add(c);
    /* 單顆骰（檢定、單下攻擊）：算式與成敗寫在下方結果欄（v0.31.2 規則），不在骰下重複；多顆骰才在每顆下面顯示徽章與算式 */
    const bd=slots[i].querySelector('.dbadge'),eq=slots[i].querySelector('.deq');if(n>1){if(dd.t){bd.classList.add('show');if(c)bd.classList.add(c)}if(dd.eq)eq.classList.add('show')}
    sfx('land');if(n>1){if(c==='crit')sfx('crit');else if(c==='fumble')sfx('fumble')}});
  skipDice=null;
  const tr=el.querySelector('.tray');el.querySelector('.res').classList.add('show');
  if(tr&&['crit','fumble','ng'].includes(spec.cls)){void tr.offsetWidth;tr.classList.add('t-'+spec.cls)}
  let ms=0;if(n===1){if(spec.cls==='crit')ms=sfx('crit');else if(spec.cls==='fumble')ms=sfx('fumble');else if(spec.cls==='ok')ms=sfx('ok');else if(spec.cls==='ng')ms=sfx('ng')}
  else if(spec.cls==='ok')ms=sfx('ok');else if(spec.cls==='ng')ms=sfx('ng');
  await wait(Math.max(DICE_HOLD*f,ms||0));
  el.classList.add('out');await wait(FAST?100:DICE_FADE);el.hidden=true;
}
/* v0.24.6 主人：擲骰動畫很短，不用略過，點擊和按鍵都不會跳過（skipDice 只留給測試用） */
/* 會同步給隊友的演出：snd 音效、dice 擲骰、out 文字、card 關卡卡 */
function snd(k,v,max){E('s',[k,v??1,max??0]);return sfx(k,v,max??undefined)}
async function sndW(k,v,max,ratio=1){const ms=snd(k,v,max);if(ms)await wait(ms*ratio*Math.max(.4,UI.spd))}
async function dice(spec){reportEffects();E('d',spec);await showDice(spec)}
// 一顆二十面骰：骰面＋能力值達到難度就成功（等於也算）；擲出 20 必定大成功、擲出 1 必定大失敗
function r2(){const a=rnd(1,20);return {a,s:a}}
let LASTJ=null;
/* v0.31.2 骰子結果的算式（主人 2026-11-18 02:29）：骰出 ＋ 加值 ＝ 總和，後面接結果 */
const sgS=v=>`${v<0?'−':'+'} ${Math.abs(v)}`;
const eqS=(a,m,tot)=>`<span class="eq">${a} ${sgS(m)} = ${tot}</span>`;
function judge(R,tot,dc){if(R.a===20)return 'crit';if(R.a===1)return 'fumble';return tot>=dc?'ok':'ng'}
const JW={crit:'大成功',fumble:'大失敗',ok:'成功',ng:'失敗'};
const pairDice=(R,cap,foe)=>[{sides:20,val:R.a,cap,foe}];
/* v0.75.0 序列演出用：單顆骰的結果徽章與算式（cls 是骰面顏色、t 是徽章字、eq 是「骰出 ＋ 加值 ＝ 總和」） */
const dieOf=(R,m,tot,cls,t,cap,foe)=>({sides:20,val:R.a,cap,foe,cls,t,eq:`${R.a} ${sgS(m)} = ${tot}`});
/* v0.66.0 背景檢定（主人 2026-11-25 ZEROCASE_QTE_COMBAT_PHASE2_FINAL 第 2 節）：o.bg＝'豁免'／'抵抗' 時不跳骰子畫面，
   骰源、能力、加值、自然 1／20、結果都和可見的檢定相同；事件紀錄只寫能力與成敗，不寫骰值、難度。 */
const bgTag=(p,st,kind,j)=>`【${MP()?esc(p.name)+'・':''}${STN[st]}${kind}・<span class="${j==='crit'||j==='ok'?'s':'f'}">${JW[j]}</span>】`;
async function check(p,st,dc,label,extra,o){
  // 緊繃以上，開鎖、修理、縫合這類精細的事 −1
  const fine=fstg(p)>=1&&/鎖|撬|修|縫|拆|接線|機關|包紮/.test(label||'')?1:0;
  if(fine)out(`${nm(p)}因壓力而緊繃，這次精細操作檢定 −1（${esc(label||STN[st])}）。`,'rule',true);
  const talkB=!(G&&G.fight)&&!(o&&o.bg)&&st==='CHA'&&tr(p,'talker')?1:0;
  const R=r2(),m=statMod(p,st)+checkBonus(p,st)+talkB+(extra||0)-fine+woundPenalty(p,woundPartsFor(st,label),st),tot=R.s+m;
  const j=judge(R,tot,dc);const ok=j==='crit'||j==='ok';
  const who=MP()?esc(p.name)+'・':'';
  if(o&&o.bg){reportEffects();out(bgTag(p,st,o.bg,j),'roll',true);LASTJ=j;return {ok,r:R.s,tot,crit:j==='crit',fumble:j==='fumble'}}
  await dice({label,sub:`${who}${STN[st]}檢定　d20 ${sgn(m)}${DF().num?`　難度 ${dc}`:''}`,dice:[dieOf(R,m,tot,j,JW[j],MP()?esc(p.name):'')],result:`${eqS(R.a,m,tot)}<span class="${ok?'s':'f'}">${JW[j]}</span>`,cls:j});
  out(`擲骰｜${MP()?esc(p.name)+' ':''}${STN[st]} d20(<b>${R.a}</b>)${m>=0?'+':'−'}${Math.abs(m)}＝<b>${tot}</b>${DF().num?` 對 ${dc}`:''}　<span class="${ok?'s':'f'}">${JW[j]}</span>`,'roll',true);
  LASTJ=j;
  return {ok,r:R.s,tot,crit:j==='crit',fumble:j==='fumble'};
}
/* v0.31.2 cm：爆擊倍率，只顯示在算式裡（回傳值不含倍率，由呼叫的地方乘） */
async function dmgRoll(groups,plus,label,foe,cm){/* v0.32.0 傷害骰在背景擲（主人 2026-11-18：只顯示命中骰，傷害寫在事件紀錄） */
  const ds=[];for(const [n,s] of groups)for(let i=0;i<n;i++)ds.push(rnd(1,s));
  const tot=Math.max(1,ds.reduce((a,v)=>a+v,0)+(plus||0));
  const sub=groups.map(([n,s])=>`${n}d${s}`).join(' + ')+(plus?` ${plus>0?'+':'−'} ${Math.abs(plus)}`:'');
  out(`擲骰｜${foe?esc(String(label))+'　':''}傷害 ${sub}(<b>${ds.join('、')}</b>)${cm&&cm!==1?`×${cm}`:''}＝<b>${cm&&cm!==1?Math.floor(tot*cm):tot}</b>`,'roll',true);
  return tot;
}
/* ================= 敘事輸出 ================= */
/* 2026-12-09 主人定案（docs/DESIGN.md「打字效果」）：skipType＝全部補完（戰鬥瞬間 QTE 用）；skipOne＝玩家點一下只補完正在打的這一段，下一段照常打。
   「完整」一個字 TYPE_FULL_MS（約一秒 45 字）；「快速」照舊（一個字 8×速度 ms）；「極快」不打字。 */
let typing=Promise.resolve(),skipType=false,skipOne=false,typingNow=0;
const TYPE_FULL_MS=22;
const typeDelay=()=>UI.spd>=1?TYPE_FULL_MS:8*UI.spd;
function out(html,cls,instant){E('o',[html,cls||'',instant?1:0]);L_out(html,cls,instant)}
// v0.40.0 只給某些玩家看的敘述（麥琪的內心話）：連線時只送給那幾位；不進共用紀錄，免得同步時被別人看到
function outMe(ps,html,cls){if(!MP()){if(ps.length){L_out(html,cls);LOG.pop()}return}for(const p of ps){if(p.pid===MYPID){L_out(html,cls);LOG.pop()}else E('pv',{to:p.pid,h:html,c:cls||''})}}
// 純閱讀的準備提示保留在內部紀錄，畫面與重繪共用顯示規則。
function logLineVisible(html,cls){return !(cls==='sys'&&html==='準備好了，再按「繼續往前」。')}
// 地面物品提醒跟隨目前的按鈕名稱；內部LOG保留原文。
function logLineText(html,cls){return cls==='sys'&&html==='地上還有東西。要撿的打開背包撿起來，好了再按「繼續往前」。'?'地上還有東西。要撿的打開背包撿起來，好了再按「繼續行動」。':html}
function L_out(html,cls,instant){
  html=String(html).replace(/\n\n/g,'</p><p class="'+(cls||'')+'">').replace(/\n/g,'<br>');
  LOG.push([html,cls||'']);if(LOG.length>180)LOG.shift();
  const lg=$('#log');if(!lg||!logLineVisible(html,cls))return;
  html=logLineText(html,cls);
  const p=document.createElement('p');if(cls)p.className=cls;lg.appendChild(p);
  if(instant||UI.spd<.5||FAST){p.innerHTML=html;scrollLog();return}
  typing=typing.then(()=>typeInto(p,html));
}
let FAST=0;
function scrollLog(){const l=$('#log');l.scrollTop=l.scrollHeight}
async function typeInto(p,html){
  const tmp=document.createElement('div');tmp.innerHTML=html.replace(/<br>/g,'\n').replace(/<\/p><p[^>]*>/g,'\n\n');const txt=tmp.textContent;
  if(skipType||FAST||txt.length<4){p.innerHTML=html;scrollLog();return}
  p.style.whiteSpace='pre-wrap';typingNow=1;
  for(let i=1;i<=txt.length;i++){if(skipType||skipOne||FAST)break;p.textContent=txt.slice(0,i);scrollLog();await wait(typeDelay())}
  typingNow=0;skipOne=false;p.style.whiteSpace='';p.innerHTML=html;scrollLog();
}
async function flush(){await typing;skipType=false}
function hd(t){if(t&&!/^[\s—─–-]+$/.test(t))out(esc(t),'hd',true)}
// 場景名稱取自正本節點；不新增地名，也不把下一個目的地寫進選項提示。
function sceneHeading(nd){const name=nd.n||(LV[nd.L]||{}).n;if(name)hd(`【${name}】`+(CKIND[nd.kind]?'　｜'+CKIND[nd.kind]:''))}
async function movementBeat(pace){const ms=(pace==='sudden'?350:pace==='slow'?1600:1000)*Math.max(.4,UI.spd)*(FAST?.3:1);E('moveBeat',ms);await wait(ms)}
function toast(t){const e=$('#toast');e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,2400)}
async function card(L){E('c',L);await levelCard(L)}
async function levelCard(L){
  const v=LV[L],c=$('#lvcard');c.className='';c.innerHTML=`<span class="k">${v.en}</span><b>${v.n}</b><em>${v.sub}</em>`;c.hidden=false;c.classList.remove('go');void c.offsetWidth;c.classList.add('go');
  sfx('level');await Promise.race([wait((FAST?900:2400)*Math.max(.5,UI.spd)),new Promise(r=>{c.onclick=r})]);c.hidden=true;
}
