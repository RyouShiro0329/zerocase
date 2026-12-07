/* ================= 基礎 ================= */
const $=s=>document.querySelector(s);
// v0.58.0 種子（主人 2026-11-24，PLAN_CHOICE_CARDS 第三節）：遊戲裡的亂數走 RNG()，一張卡一個子種子（reseed）。
// 測試把 Math.random 換掉時照用測試的；畫面、聲音的亂數用 urnd／upick，不吃種子。
const NATIVE_RND=Math.random;let RSTATE=null;
function RNG(){if(Math.random!==NATIVE_RND||RSTATE==null)return Math.random();RSTATE=(RSTATE+0x6D2B79F5)>>>0;let t=RSTATE;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}
const seedKey=(...a)=>{let h=2166136261;for(const c of a.join('|'))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h};
function reseed(...a){RSTATE=G&&G.sd!=null?seedKey(G.sd,...a):null}
const newSeed=()=>{try{return crypto.getRandomValues(new Uint32Array(1))[0]}catch(e){return Math.floor(Math.random()*4294967296)}};
const rnd=(a,b)=>a+Math.floor(RNG()*(b-a+1));
const pick=a=>a[Math.floor(RNG()*a.length)];
const urnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const upick=a=>a[Math.floor(Math.random()*a.length)];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const COLS=['#c8ad70','#8fb0d4','#8fbf98','#c88a9e','#d49a6a','#a99bd6','#7fc4c0','#c9c27a'];
const MAXP=8;
/* ===== 劇情的音效與結果標記（欄位說明；技術債第 3c-1 步起直接寫在各地點檔的節點、選項、結果裡，這裡不再事後補） =====
   audio：事件本身的聲音（槍響、玻璃碎、無線電、發電機），成功失敗只要事情發生了就響；陣列＝依序播好幾個。寫在節點或隨機事件上＝第一次走進來時響。
   audioFlag：audio 只在這個旗標第一次成立時播（發電機）。audioStop：停掉某個持續的聲音（火災警報）。
   hs：扣血時的受傷聲（thud 鈍擊、hurt 一般、bite、claw、zap）；''＝前面的事件音效已經是這一下，不再疊。沒寫 hs 的扣血結果播一般受傷聲。
   resist:'storyFear'：v0.50.0 明確指定的恐怖事件結果（可用抵抗擋恐懼）。
   只標已經核對過的結果，不掃描顯示文字決定播放。撬販賣機是金屬機殼變形，未取得對應素材前不硬套玻璃聲（三樓販賣機玻璃整片碎掉那一筆例外）。 */
const CREDITS=`音效沿用《零號病例》原專案素材。其中：“Headshot 2” by Dylan Kelk／SilverIllusionist（Freesound，CC BY 4.0）；“GROSS IMPACT” by magnuswaker（Freesound，CC0）；“Monster Bite on Armor WAV” by OGsoundFX（Freesound，CC BY 4.0）；“Acid Breath Attack” by Dylan Kelk／SilverIllusionist（Freesound，CC BY 4.0）；裝備切換音效取自 Ryan Conway “putting coat on and off with zippers”（Freesound，CC BY 4.0）。新增音效（CC0）：glassbreak—RangoAnimations（613879）、firealarm—simonjeffery13（792484）、genstart／genloop—jameswrowles（516759）、dryfire—serøutōnin--deprivəd（674568）、woodknock—RoyalRose（560295）、woodimpact—qubodup（160213）。<a href="docs/audio/LICENSES_AND_ORIGINS.md" target="_blank" rel="noopener">作者、Freesound 原始網址與授權紀錄</a>。第二批 CC0：踩玻璃 LukaCafuka（757830）、管線水聲 HenKonen（797674）、水泵 unfa（221551）、無線電雜訊 harrisonlace（812929）。人聲：VoiceBosch「RADIO SOLDIER」，降一個半音、切段、調整音量；衍生音檔採 <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>，<a href="https://voicebosch.itch.io/radio-soldier-announcer-audio-pack" target="_blank" rel="noopener">作者來源</a>。以上音效作者與本作品無關，也未替本作品背書。穿刺命中音效：“Sword Stab Body Hit” by <a href="https://freesound.org/people/-GeorgeDiamond-/sounds/718259/" target="_blank" rel="noopener">-GeorgeDiamond-（Freesound 718259）</a>，<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>；轉為 MP3，播放時調整音量。弓／弩發射音效：<a href="https://freesound.org/people/Erdie/sounds/65734/" target="_blank" rel="noopener">“bow02.wav” by Erdie</a>，<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>；濾波、等化、縮尾與音量調整。骰子音效為程式即時合成。舊版戰鬥與遭遇配樂改作自 <a href="https://opengameart.org/content/imminent-threat" target="_blank" rel="noopener">Imminent Threat，Matthew Pablo</a>（Music by Matthew Pablo，<a href="https://www.matthewpablo.com" target="_blank" rel="noopener">www.matthewpablo.com</a>）；改作音訊採 <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>。《零號病例》版本曾進行混音、剪接、循環與音量處理。原作者未參與或背書本遊戲。一般戰鬥與激戰配樂：“Hitman” by <a href="https://incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1300013" target="_blank" rel="noopener">Kevin MacLeod（incompetech.com）</a>，<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>；分段、首尾短淡化及轉檔，作者未替本遊戲背書。<br><br>霰彈機械音效：泵動拉機 TotallyPhilip（Freesound 755495，CC0）；管式填彈 AugustSandberg「Pump Action Shotgun Reload」（Freesound 508746，CC0）；單管塞彈 “Load Shotgun 1” by <a href="https://freesound.org/people/DrinkingWindGames/sounds/789642/" target="_blank" rel="noopener">DrinkingWindGames（Freesound 789642）</a>，<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>；單管折開／關膛 sentryx86（Freesound 52202，CC0）。裁切、等化與音量調整。作者未替本作品背書。<br><br>左輪換彈音效：開巢 o_ciz（Freesound 475420，CC0）；退殼為 o_ciz（Freesound 475420）金屬推桿接 Yin_Yang_Jake007「Bullet Shells」（Freesound 406091，CC0）黃銅互撞，不使用落地聲；塞彈 Guy_Personface「Revolver Loading – Remington 1875」（Freesound 795317，CC0）；合上 AugustSandberg「Revolver Reload」（Freesound 508744，CC0）。裁切、等化與音量調整。作者未替本作品背書。<br><br>Model 500 開槍聲：“44 Magnum.wav” by <a href="https://freesound.org/people/dcsimon/sounds/139979/" target="_blank" rel="noopener">dcsimon（Freesound 139979）</a>，<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>；裁切、降噪、自然淡出與音量調整。作者未替本作品背書。<br><br>中文字型：全字庫正楷體（國家發展委員會，2018）；英文字型：Source Serif 4。<a href="fonts/SOURCES.md" target="_blank" rel="noopener">字型來源與授權</a>。`;
const LS={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
let UI=Object.assign({snd:1,bgm:1,spd:1,orient:'auto',diff:'normal',qkey:'wasd'},LS.get('zc5-ui',{}));
// 戰鬥友軍卡為本機偏好，不跟隨帳號的介面設定同步；iPad 桌面版識別也視為行動裝置。
UI.partyCards=LS.get('zc-battle-party',typeof navigator!=='undefined'&&(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent||'')||(navigator.userAgentData&&navigator.userAgentData.platform==='Android')||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))?0:1);
const saveUI=()=>{const {partyCards,...rest}=UI;LS.set('zc5-ui',rest);LS.set('zc-battle-party',partyCards)};
let META=Object.assign({shards:0,unlocked:[],runs:0,clears:0,got:[]},LS.get('zc5-meta',{}));
const saveMeta=()=>LS.set('zc5-meta',META);
// 玩家頭像（不放進 G，另外同步）：pid → 圖片 data URL
const AVS={};const avOk=s=>typeof s==='string'&&s.length<24000&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
const unlocked=id=>META.unlocked.includes(id);
let MYPID=LS.get('zc5-pid',null);if(!MYPID){MYPID='p'+Math.random().toString(36).slice(2,10);LS.set('zc5-pid',MYPID)}
{const a=LS.get('zc8-avatar',null);if(avOk(a))AVS[MYPID]=a}

/* ================= 遊戲狀態 =================
   G 是整局的狀態。單人與房主在本機運算 G；隊友只接收房主送來的 G 與演出事件。 */
let G=null,LOG=[],ROLE='solo';
const MP=()=>G&&G.mode==='mp';
const P=pid=>G.players.find(p=>p.pid===pid);
const me=()=>G&&P(MYPID);
// v0.35.0：逃到安全區的人與留在原區域的人，不參與目前現場的行動。
const evacWaiting=p=>!!(G&&G.fight&&G.fight.escaped&&G.fight.escaped.includes(p.pid));
const teamHere=p=>!!p&&!p.leftBehind&&!evacWaiting(p);
const live=()=>G.players.filter(p=>!p.dead&&!p.away&&teamHere(p));
const able=()=>G.players.filter(p=>!p.dead&&!p.down&&!p.away&&teamHere(p));
// 能自己操作的人（發瘋的人不能投票、不能被選去做檢定）
const ctl=()=>able().filter(p=>!p.mad);
/* v0.31.0 統帥（原魅力）：隊上能行動的人裡最高的統帥；單人時效果加倍（主人 2026-11-17 21:44） */
const leadSt=()=>{const a=ctl();return a.length?Math.max(0,...a.map(p=>statMod(p,'CHA'))):0};
const leadK=()=>G&&G.players.length>1?1:2;
/* v0.31.0 力量格擋：近戰被打中時減傷＝力量÷3（無條件捨去） */
const strBlock=p=>Math.max(0,Math.floor(statMod(p,'STR')/3)+woundPenalty(p,['arm'],'STR'));
const nm=p=>MP()?`<span class="nm" style="color:${p.col}">${esc(p.name)}</span>`:'你';
const tr=(p,t)=>p.traits.includes(t);
const hasNightowl=p=>tr(p,'nightowl')||tr(p,'j_guard');
const hasBlade=p=>tr(p,'blade')||tr(p,'j_cook');
const hasArcher=p=>tr(p,'archer')||tr(p,'j_veteran');
const hasFirstaid=p=>tr(p,'firstaid')||tr(p,'j_nurse');
const hasI=(p,k)=>k==='gun'?p.gear.some(g=>WEAP[g.id].kind==='gun'):k.startsWith('g:')?p.gear.some(g=>g.id===k.slice(2)&&!g.drop):(p.items[k]||0)>0;
const tHas=k=>able().some(p=>hasI(p,k));
const owner=(k,pref)=>pref&&hasI(pref,k)?pref:able().find(p=>hasI(p,k));
const STACK=5;
function cap(p){return 8+Math.max(0,p.st.STR)+(tr(p,'scav')?2:0)}
/* v0.43.3 主人：裝在特殊欄位的那一個不佔背包，也不會出現在背包清單裡被丟掉（要先收起） */
const bagN=(p,k)=>Math.max(0,(p.items[k]||0)-(Array.isArray(p.tl)&&p.tl.includes(k)?1:0));
function used(p){let n=0;for(const k of Object.keys(p.items)){const q=bagN(p,k);if(q>0)n+=Math.ceil(q/STACK)}for(const g of p.gear)if(p.hand.R!==g.u&&p.hand.L!==g.u&&!g.drop)n+=WEAP[g.id].hands===2?2:1;return n}
function roomFor(p,k){const q=bagN(p,k);const free=cap(p)-used(p);return (q%STACK?STACK-q%STACK:0)+Math.max(0,free)*STACK}
// 放進背包；放不下的留在地上，回傳放不下的數量
function addI(p,k,q){q=q||1;const fit=Math.min(q,roomFor(p,k));if(fit>0)p.items[k]=(p.items[k]||0)+fit;const left=q-fit;if(left>0)toGround({k,q:left},`${nm(p)}的背包放不下`);return left}
function addIForce(p,k,q){p.items[k]=(p.items[k]||0)+(q||1)}
function takeI(p,k,q){p.items[k]=Math.max(0,(p.items[k]||0)-(q||1));if(!p.items[k])delete p.items[k]}
function groundName(x){return esc(x.g?WEAP[x.g.id].n:ITEMS[x.k].n)+(x.g?(x.g.dur!=null&&WEAP[x.g.id].dur?`（耐久 ${x.g.dur}／${WEAP[x.g.id].dur}）`:''):` ×${x.q}`)}
function toGround(x,why){if(!G)return;G.ground.push(x);out(`${why||'物品留在原地'}：${groundName(x)}，放在地上（打開背包可以撿）。`,'sys',true)}
function reportGround(){if(G&&G.ground&&G.ground.length)out(`這裡地上有：${G.ground.map(groundName).join('、')}。打開背包可以撿取。`,'sys',true)}
function gearPlace(p,g){return p.hand.R===g.u&&p.hand.L===g.u?'雙手':p.hand.R===g.u?'右手':p.hand.L===g.u?'左手':'背包'}
function handSnapshot(p){return [...new Set([p.hand.R,p.hand.L])].filter(u=>u!=null).map(u=>{const g=gearOf(p,u);return g&&!g.drop?{u,id:g.id,pos:gearPlace(p,g)}:null}).filter(Boolean)}
function reportHands(p,before,skipNew){const after=handSnapshot(p);
  for(const b of before)if(!after.some(x=>x.u===b.u)&&gearOf(p,b.u)&&!gearOf(p,b.u).drop)out(`${nm(p)}收起原本${b.pos}的${esc(WEAP[b.id].n)}，放入背包。`,'sys',true);
  for(const a of after)if(a.u!==skipNew&&!before.some(x=>x.u===a.u&&x.pos===a.pos))out(`${nm(p)}將${esc(WEAP[a.id].n)}拿在${a.pos}。`,'sys',true)}
function dropItem(p,a){
  if(a.u!=null){const g=gearOf(p,a.u);if(!g||g.drop)return false;const pos=gearPlace(p,g);rmGear(p,g.u);toGround({g},`${nm(p)}丟下原本放在${pos}的武器`);return true}
  if(!ITEMS[a.k]||!bagN(p,a.k))return false;takeI(p,a.k);toGround({k:a.k,q:1},`${nm(p)}丟下物品`);return true}
function newGear(id,mag){const w=WEAP[id];const g={u:++G.uid,id};if(w.dur)g.dur=w.dur;if(w.kind==='gun'){g.mag=mag||0;g.jam=0}if(w.cock)g.cocked=1;return g}
function addGear(p,id,mag,ex){const before=handSnapshot(p),g=Object.assign(newGear(id,mag),ex||{});p.gear.push(g);autoEquip(p,g);if(used(p)>cap(p)){rmGear(p,g.u);toGround({g},`${nm(p)}的背包放不下`);reportHands(p,before);return null}reportHands(p,before,g.u);out(`${nm(p)}取得${esc(WEAP[id].n)}，放在${gearPlace(p,g)}。`,'sys',true);return g}
const gearOf=(p,u)=>p.gear.find(g=>g.u===u);
function handW(p,h){const g=p.hand[h]!=null?gearOf(p,p.hand[h]):null;if(!g||g.drop)return {g:null,w:WEAP.fist};const w=WEAP[g.id];
  /* v0.32.0 雙手武器只能雙手拿（主人 2026-11-18），拿掉單手拿 */
  return {g,w}}
function rmGear(p,u){p.gear=p.gear.filter(g=>g.u!==u);if(p.hand.R===u)p.hand.R=null;if(p.hand.L===u)p.hand.L=null}
function equip(p,u,h,one){const g=gearOf(p,u);if(!g)return;const w=WEAP[g.id];
  if(p.hand.R===u)p.hand.R=null;if(p.hand.L===u)p.hand.L=null;
  g.one=0;
  if(w.hands===2){p.hand.R=u;p.hand.L=u;return}
  const o=h==='R'?'L':'R';const other=p.hand[o]!=null?gearOf(p,p.hand[o]):null;
  if(other&&WEAP[other.id].hands===2)p.hand[o]=null;
  p.hand[h]=u}
function autoEquip(p,g){const w=WEAP[g.id];const r=p.hand.R!=null?gearOf(p,p.hand.R):null;
  if(w.hands===2){if(!r)equip(p,g.u,'R');return}
  if(!r)equip(p,g.u,'R');else if(p.hand.L==null&&WEAP[r.id].hands===1)equip(p,g.u,'L')}
const flagOk=f=>{if(!f)return true;const m=f.match(/^(.*)x(\d+)$/);return m?(G.flags[m[1]]||0)>=+m[2]:!!G.flags[f]};
// 舊版理智上限，只用來換算舊存檔
const msan=p=>10+Math.max(0,p.st.INT)+(tr(p,'calm')?2:0)-(tr(p,'immune')?1:0)+((p.lv||1)-1);
// 角色技能：有沒有這個技能、這場／這區還能不能用
const hasSk=(p,k)=>!!p&&p.skill===k;
const skLeft=(p,k)=>{if(!hasSk(p,k))return false;const C=cskDef(k);if(!C)return false;if(C.per==='fight')return !(p.skUsed&&p.skUsed['c:'+k]);if(C.per==='area')return p.skArea!==k+'@'+G.levels;return true};
function skUse(p,k){const C=cskDef(k);if(!C)return;if(C.per==='fight'){p.skUsed=p.skUsed||{};p.skUsed['c:'+k]=1}else if(C.per==='area')p.skArea=k+'@'+G.levels}
// 防具：頭、身體、手臂、腿四格（右手、左手是武器），減傷加總
const EQS=['head','face','body','arm','leg'];const SLOTN={head:'頭',face:'臉',body:'身體',arm:'手臂',leg:'腿'};
/* v0.27.0 道具欄（主人 2026-11-17）；v0.29.0 改成「特殊欄位」：只放有戰鬥技能的道具（手電筒、滅火器），每人兩格；打火機、照片改成一般道具，背包有就能用。p.tl 存道具的代號，東西還是算在背包裡 */
const TOOLK=['flashlight','extinguisher'];const TOOLN=2;
const toolOn=(p,k)=>!!(p&&p.tl&&p.tl.includes(k)&&hasI(p,k));
const itemReady=(p,k)=>TOOLK.includes(k)?toolOn(p,k):hasI(p,k);
function autoTools(p){if(!Array.isArray(p.tl))p.tl=[];while(p.tl.length<TOOLN)p.tl.push(null);for(let i=0;i<TOOLN;i++)if(p.tl[i]&&!hasI(p,p.tl[i]))p.tl[i]=null;for(const k of TOOLK)if(hasI(p,k)&&!p.tl.includes(k)){const i=p.tl.indexOf(null);if(i<0)break;p.tl[i]=k}}
function armorOf(p){let a=0;for(const s of EQS){const e=p.eq&&p.eq[s];if(e&&ITEMS[e.k])a+=ITEMS[e.k].armor||0}return a+(corneredOn(p)?1:0)}/* v0.74.0 困獸之鬥：麥琪低血量時多擋 1 點，細節在 engine_d_maggie.js */
// 計算、面板與事件共用來源；有效屬性與「僅限檢定」分開，保留原有數值。
function statEffects(p){const a=[],L=G&&LV[G.lv]||{},fx=L.fx||{},dark=!toolOn(p,'flashlight')&&!hasNightowl(p);
  const add=(id,label,why,mods,check)=>a.push({id,label,why,mods,check:!!check});
  if(p.frac&&!p.pk)add('fracture','骨折','骨折尚未固定，且止痛藥未生效',{AGI:-3});
  if(G&&G.lv==='C'&&(N[G.node]||{}).env==='shaft')add('shaft','電梯井','電梯井：懸在纜繩上',{AGI:-2});
  if(G&&G.lv==='E'&&dark)add('ground-dark','黑暗','一樓熄燈，沒有裝手電筒且沒有夜貓子天賦',{PER:-2});
  if(fx.per)add('env-per',L.n,L.n+'：'+(G.lv==='R'?'強風吹拂，聽不清四周':'環境影響'),{PER:fx.per});
  if(fx.dark&&dark)add('env-dark','黑暗',L.n+'：環境黑暗，沒有裝手電筒且沒有夜貓子天賦',{PER:-2});
  if(fx.agi)add('env-agi','地板濕滑',L.n+'：地板濕滑',{AGI:fx.agi});
  {const th={},hu={};if(p.thi<=1)for(const k in STN)th[k]=-2;else if(p.thi<=3){th.PER=-2;th.INT=-2}
   if(p.hun<=0)for(const k of ['STR','CON'])if(!th[k])hu[k]=-2;
   const both=p.hun<=0&&p.thi<=1;if(Object.keys(th).length)add('thirst',both?'飢渴':'口渴',both?(p.thi<=0?'飢餓與口渴都已耗盡':'飢餓已耗盡，也快脫水了')+'（合計只扣一次）':p.thi<=0?'脫水':p.thi<=1?'快脫水了':'很渴',th);
   if(Object.keys(hu).length)add('hunger','飢餓','餓壞了',hu)}
  {const f=p.fat||0;if(f>=4){const v=f>=6?-2:-1;add('fatigue','疲勞',fatStg(p),Object.fromEntries(Object.keys(STN).map(k=>[k,v])),true)}}
  if(G&&G.flags&&G.flags.blackout&&L.indoor&&!(G.flags.citypower||(G.flags.streetpower&&(L.ch||1)===2))&&dark)add('blackout','停電','室內停電，沒有裝手電筒且沒有夜貓子天賦',{PER:-1});
  if(fstg(p)>=2)add('fear-per','壓力','壓力達到焦躁以上',{PER:-2});
  if(fstg(p)>=3)add('fear-cha','壓力','壓力達到崩潰邊緣以上',{CHA:-2});
  if(fx.cha)add('env-cha',L.n,L.n+'：附近還有人可以交涉',{CHA:fx.cha},true);
  return a}
function effectText(e){const mods=Object.entries(e.mods),all=mods.length===Object.keys(STN).length;
  return `${e.why}，${all?'全部屬性 '+sgn(mods[0][1]):mods.map(([s,v])=>STN[s]+' '+sgn(v)).join('、')}${e.check?'（僅限檢定）':e.mods.AGI?'（有效敏捷，同時影響相關攻防、先攻）':''}`}
function statMod(p,st){return (p.st[st]||0)+statEffects(p).filter(e=>!e.check).reduce((n,e)=>n+(e.mods[st]||0),0)}
const EFFECT_LOG=new WeakMap();
function reportEffects(force){if(!G||ROLE==='client')return;const old=force?{}:EFFECT_LOG.get(G)||{},next={};
  for(const p of G.players){if(p.dead||p.away||!teamHere(p))continue;const effects=statEffects(p);next[p.pid]=effects;const prev=old[p.pid]||[];
    for(const e of prev)if(!effects.some(x=>x.id===e.id&&effectText(x)===effectText(e)))out(`${nm(p)}：${e.id==='shaft'?'已離開懸吊纜繩的位置，敏捷 −2 的環境影響已解除':effectText(e)+'的影響已解除'}。`,'good',true);
    for(const e of effects)if(!prev.some(x=>x.id===e.id&&effectText(x)===effectText(e)))out(`${nm(p)}：${effectText(e)}。`,'rule',true)}
  EFFECT_LOG.set(G,next)}
// 檢定專用的額外加值
function checkBonus(p,st){let b=0;if(st==='PER'&&tr(p,'keen'))b+=2;if(st==='AGI'&&tr(p,'athletic'))b++;if(st==='CHA'&&tr(p,'talker'))b++;return b+statEffects(p).filter(e=>e.check).reduce((n,e)=>n+(e.mods[st]||0),0)}
const bestSt=(p,sts)=>sts.reduce((a,b)=>statMod(p,b)>statMod(p,a)?b:a);
const sgn=m=>(m>=0?'+ ':'− ')+Math.abs(m);
const pct=(p,st,dc,mod)=>{const tb=!(G&&G.fight)&&st==='CHA'&&tr(p,'talker')?1:0;const need=dc-(statMod(p,st)+checkBonus(p,st)+tb+(mod||0));return Math.round(clamp((21-need)/20*100,5,95))};
const hitPct=(tot,def)=>Math.round(clamp((21-(def-tot))/20*100,5,95));
/* ================= 建立角色 ================= */
function makePlayer(b,i){
  b=normalizeBuild(b);
  const p={pid:b.pid,name:String(b.name||'無名').slice(0,10),col:COLS[i%COLS.length],kind:'custom',bg:null,traits:[],st:{STR:0,AGI:0,CON:0,PER:0,INT:0,CHA:0},
    hp:0,max:0,fe:0,inf:0,hun:8,thi:8,nT:0,bleed:0,frac:0,pk:0,items:{},gear:[],hand:{R:null,L:null},eq:{head:null,face:null,body:null,arm:null,leg:null},tl:[null,null],usd:0,down:0,dead:0,lost:0,mad:0,bon:{},kills:0,defPen:0,combo:0,counter:0,brace:0,actUsed:0,aimed:0,lv:1,xp:0,pts:0,photoLv:null,jamGuard:0};
  G.players.push(p);
  const pr=PRESETS[b.kind]||GUESTS[b.kind],J=JOBS[b.kind];
  if(pr){p.kind=b.kind;p.name=pr.n;Object.assign(p.st,pr.st);if(pr.bon)for(const [k,v] of Object.entries(pr.bon)){p.st[k]+=v;p.bon[k]=(p.bon[k]||0)+v}if(pr.usd)p.usd=pr.usd;
    for(const [id,h,mag] of pr.gear){const g=newGear(id,mag);p.gear.push(g);equip(p,g.u,h)}
    for(const [k,q] of Object.entries(pr.items||{}))addIForce(p,k,q);
    for(const k of pr.wear||[])p.eq[ITEMS[k].slot||'body']={k,dur:ITEMS[k].dur||0};
    addLoad(p,b,FIXED_LOAD+(b.packs||0))}
  else if(J){p.kind=b.kind;p.name=J.n;Object.assign(p.st,J.st);
    const td=talDef(J.tal);p.traits=[J.tal];for(const [s,v] of Object.entries(td.st)){p.st[s]+=v;p.bon[s]=(p.bon[s]||0)+v}p.skill=J.sk;p.usd=J.usd||0;
    for(const [id,h] of J.gear){const g=newGear(id);p.gear.push(g);equip(p,g.u,h)}
    for(const [k,q] of Object.entries(J.items||{}))addIForce(p,k,q);
    addLoad(p,b,FIXED_LOAD+(b.packs||0))}
  else{
    let left=STAT_PTS;for(const s of Object.keys(STN)){const v=clamp(+(b.st&&b.st[s])||0,0,STAT_MAX);const take=Math.min(v,left);p.st[s]=take;left-=take}
    const tal=TALENT[b.tal]?b.tal:'keen';p.traits=[tal];for(const [s,v] of Object.entries(TALENT[tal].st)){p.st[s]+=v;p.bon[s]=(p.bon[s]||0)+v}
    p.skill=CSKILL[b.sk]?b.sk:'aid';
    addLoad(p,b,LOADOUT_PTS+(b.packs||0));
  }
  autoTools(p);p.max=maxHp(p);p.hp=p.max;p.fe=0;return p}
// 帶入物品：倖存者 10 點、劇情角色與訪客 3 點（解鎖的物品點數另外加）
const FIXED_LOAD=3;
function addLoad(p,b,lp){for(const [k,n0] of Object.entries(b.load||{})){const L=LOADOUT[k];if(!L)continue;for(let n=0;n<Math.min(3,n0)&&lp>=L.c;n++){lp-=L.c;if(k.startsWith('g:')){const g=newGear(k.slice(2));p.gear.push(g);autoEquip(p,g)}else addIForce(p,k,L.q)}}}
// 角色的身分（顯示用）
const roleN=p=>PRESETS[p.kind]?PRESETS[p.kind].role:GUESTS[p.kind]?GUESTS[p.kind].role:JOBS[p.kind]?(JOBS[p.kind].role||JOBS[p.kind].n):((p.traits||[]).map(t=>TALENT[t]&&TALENT[t].n).find(Boolean)||'倖存者');
// 生命＝10＋體質×3＋（等級−1）；普通難度另外 +4
function maxHp(p){return 10+Math.max(0,p.st.CON)*3+((p.lv||1)-1)+(tr(p,'tough')?4:0)-(tr(p,'frail')?4:0)+(G?DF().hp:0)}
// 防禦＝10＋敏捷÷2（v0.31.0 起；不含防守動作）
const baseDef=p=>10+Math.trunc(statMod(p,'AGI')/2)-(p.defPen||0)+(tr(p,'boxer')&&!handW(p,'R').g&&!handW(p,'L').g?1:0);
// 能力的「自己配的點數」與「職業等加成」分開記：bon 是加成
const stBase=(p,s)=>(p.st[s]||0)-((p.bon&&p.bon[s])||0);
const lvCost=(p,s)=>Math.floor(Math.max(0,stBase(p,s))/5)+1;
/* ================= 難度 =================
   hit 敵人命中、dmg 敵人傷害倍率、inf 感染倍率、food 飢渴變慢幾拍、hp 生命加成、
   qte 反應時間（毫秒）、haz 每到一個地方發生意外的機率、wake 倒下的人到新區域會不會自己醒、
   num 顯示難度數字與命中率、shard 碎片倍率 */
const DIFF={
 normal:{n:'普通',d:'第一次玩選這個。敵人比較容易躲開，感染和飢餓來得比較慢。',hit:-1,dmg:.8,inf:.7,food:1,hp:4,qte:2100,haz:.08,wake:1,num:1,shard:1},
 hard:{n:'困難',d:'原本的平衡。物資吃緊，每一場戰鬥都要想清楚。',hit:0,dmg:1,inf:1,food:0,hp:0,qte:1550,haz:.12,wake:1,num:1,shard:1.3},
 real:{n:'真實',d:'敵人更狠、感染更快、意外更常發生，反應時間很短。不顯示檢定難度和命中率；倒下的人需要隊友救援；脫隊者離開原區域後勉強歸隊，傷勢仍在。',hit:1,dmg:1.25,inf:1.25,food:0,hp:0,qte:1150,haz:.16,wake:0,num:0,shard:1.7}
};
const DF=()=>DIFF[G&&G.opts&&DIFF[G.opts.diff]?G.opts.diff:'hard'];
function newRun(builds,opts,mode){
  G={v:5,v9:1,dl:DAYS,rules3:1,rules5:1,rid:Math.random().toString(36).slice(2,9),mode,opts:Object.assign({cd:'off',sec:20,diff:'normal'},opts||{}),host:MYPID,
    lv:null,ch:1,bank:{},node:null,ev:null,alarm:0,flags:{},evSeen:[],known:[...START_KNOWN],players:[],phase:'busy',votes:{},rv:{},pc:null,cd:null,
    fight:null,after:null,uid:0,levels:0,kills:0,over:null,busy:1,pendingBurn:0,seq:0,ground:[],know:{},tactUsed:{},used:{},hint:{},hazCd:2,clock:0};
  builds.slice(0,MAXP).forEach((b,i)=>makePlayer(b,i));
  G.t0=T0N;G.sch=makeSched();G.fired={};G.xpDay=1;G.lvSeen=[];G.zal={};G.route=[];G.rs={};
  G.sd=newSeed();G.stp=0;reseed(0,'start');G.dk={on:{},seen:[],cc:{},ret:null};
  LOG=[];
}
/* B 方案：公開素材載入；所有狀態只在本機，不寫進 G、不使用遊戲 RNG。 */
const ZC_ASSET_INDEX=/* __ZC_ASSET_INDEX__ */[]; // tools/build_assets.cjs 產生
const ZC_ASSET_LOADER=(()=>{
  const live=typeof navigator!=='undefined'&&typeof URL==='function',base=live?new URL('./',location.href):null;
  const files=new Map(ZC_ASSET_INDEX.map(x=>[x.url,x])),records=new Map(),queue=[],history=[];
  const low=live&&((navigator.deviceMemory||4)<=2||/2g/.test((navigator.connection||{}).effectiveType||''));
  /* v0.82.0（主人 2026-12-07 定案 T-014）：圖片與音效共用一本解碼預算 80 MB（所有裝置同一個數字），滿了照分層＋最久沒用（LRU）淘汰。
     解碼後小於 shortSound 的音效＝短音效，常駐不淘汰；配樂是串流 <audio>，不算進預算。數字的實測依據見 docs/DESIGN.md「素材記憶體預算」。 */
  const policy={downloads:low?2:3,decodes:1,attempts:3,timeout:12000,foreground:25000,cooldown:30000,budget:80*1048576,shortSound:2*1048576,planTiers:3};// planTiers：預先解碼到第幾層（測試的反向檢查會調小）
  const stats={requests:0,bytes:0,hits:0,retries:0,peakDownloads:0,peakDecodes:0,audioBytes:0,imageBytes:0,peakAudio:0,peakImages:0,peakTotal:0,reserved:0,overBudget:0,preloadSkipped:0,evicted:0,bgHit:0,bgMiss:0,played:0,fallback:0,quiet:0,cancelled:0,bgmStalls:0};
  let active=0,decoding=0,decodeTail=Promise.resolve(),paused=false,registration=null,epoch=0;
  const cacheName='zc-assets-content-v1:'+(base?base.pathname:'local');
  const note=(id,phase,error)=>{history.push({id,phase,error:String(error||''),time:new Date().toISOString()});if(history.length>200)history.shift()};
  const url=p=>{const f=files.get(p);return live&&f?new URL(p+'?zc-h='+f.hash,base).href:p};
  const record=(id,type,paths,p=2,required=false)=>{if(!records.has(id))records.set(id,{id,type,paths,priority:p,required:required||paths.some(p=>files.get(p)?.required),hash:paths.map(x=>files.get(x)?.hash||null),state:'idle',downloaded:false,attempts:0,error:null,lastUse:0,failedAt:0,value:null,promise:null,bytes:0});return records.get(id)};
  const snooze=ms=>new Promise(r=>setTimeout(r,ms));
  function pump(){queue.sort((a,b)=>a.r.priority-b.r.priority||a.n-b.n);while(active<policy.downloads){const i=queue.findIndex(x=>!paused||x.r.priority<=1);if(i<0)break;const task=queue.splice(i,1)[0];active++;stats.peakDownloads=Math.max(stats.peakDownloads,active);task.r.state='fetching';task.fn().then(task.ok,task.no).finally(()=>{active--;pump()})}}
  let order=0;
  const schedule=(r,fn)=>new Promise((ok,no)=>{r.state='queued';queue.push({r,fn,ok,no,n:++order});pump()});
  async function verified(bytes,p){const f=files.get(p);if(!live||!f||!crypto.subtle)return;const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');if(digest!==f.hash)throw Error('素材內容不符：'+p)}
  async function readBytes(p,signal){
    const key=url(p);let cache=null;
    if(live&&typeof caches!=='undefined')try{cache=await caches.open(cacheName);const hit=await cache.match(key);if(hit&&hit.status===200){const bytes=await hit.arrayBuffer();await verified(bytes,p);stats.hits++;return bytes}}catch(e){note(p,'cache-read',e)}
    stats.requests++;const response=await fetch(key,{signal,cache:'no-cache'});if(response.status===206||!response.ok)throw Error('HTTP '+response.status);
    const bytes=await response.arrayBuffer();await verified(bytes,p);if(!bytes.byteLength)throw Error('空白素材');stats.bytes+=bytes.byteLength;
    if(cache&&files.has(p))try{await cache.put(key,new Response(bytes,{status:200,headers:{'Content-Type':response.headers.get('Content-Type')||'application/octet-stream'}}))}catch(e){note(p,'cache-write',e)}
    return bytes;
  }
  const byteTasks=new Map();
  function bytesFor(p,signal){if(byteTasks.has(p))return byteTasks.get(p);const task=readBytes(p,signal).finally(()=>byteTasks.delete(p));byteTasks.set(p,task);return task}
  async function download(r,prepare){let last;
    for(let n=0;n<policy.attempts;n++){
      r.attempts++;const size=Math.max(0,...r.paths.map(p=>files.get(p)?.size||0));r.timeoutMs=size>262144?Math.min(120000,Math.max(policy.timeout,Math.ceil(size/16384)*1000+2000)):policy.timeout;const ctl=live?new AbortController():null,timer=live?setTimeout(()=>ctl.abort(),r.timeoutMs):null;
      try{let error;for(const p of r.paths){try{const bytes=await bytesFor(p,ctl?.signal);r.downloaded=true;r.path=p;return await decode(r,()=>prepare(bytes))}catch(e){error=e}}throw error}
      catch(e){if(e&&e.zcSkip)throw e;last=e;r.error=String(e);note(r.id,'fetching',e);if(n<policy.attempts-1){r.state='retrying';stats.retries++;if(live)await snooze(n?1500:500);r.state='fetching'}}finally{clearTimeout(timer)}
    }throw last;
  }
  function decode(r,fn){const job=decodeTail.then(async()=>{const need=reserve(r);r.state='decoding';decoding++;stats.peakDecodes=Math.max(stats.peakDecodes,decoding);let timer;try{const v=await (live?Promise.race([fn(),new Promise((_,no)=>{timer=setTimeout(()=>no(Error('解碼逾時')),policy.timeout)})]):fn());account(r,v);return v}finally{clearTimeout(timer);decoding--;stats.reserved-=need}});decodeTail=job.catch(()=>{});return job}
  /* 預算（v0.82.0）：解碼前先用素材清單的解碼後大小（decoded）騰出空間。預先解碼（r.preload）騰不出來就不解碼（之後真的要用時再當場解碼）；
     真的要用的（走進場景、播放）照樣解碼，騰不出來記一次 overBudget（測試要求永遠是 0）。 */
  const total=()=>stats.audioBytes+stats.imageBytes+stats.reserved;
  function account(r,value){if(!value||r.bytes||(r.type!=='audio'&&r.type!=='image'))return;
    r.bytes=r.type==='audio'?(value.length||0)*(value.numberOfChannels||1)*4:value.naturalWidth*value.naturalHeight*4;
    const key=r.type==='audio'?'audioBytes':'imageBytes',pk=r.type==='audio'?'peakAudio':'peakImages';stats[key]+=r.bytes;stats[pk]=Math.max(stats[pk],stats[key]);stats.peakTotal=Math.max(stats.peakTotal,stats.audioBytes+stats.imageBytes)}
  const expected=r=>r.type==='audio'||r.type==='image'?(files.get(r.paths[0])?.decoded||0):0;
  function reserve(r){const need=expected(r);if(!need)return 0;
    const urgent=!r.preload||r.urgent;makeRoom(need,urgent?Infinity:(r.tier??9));
    if(total()+need>policy.budget){if(!urgent){stats.preloadSkipped++;const e=Error('預算已滿，先不預先解碼：'+r.id);e.zcSkip=true;throw e}stats.overBudget++;note(r.id,'budget','超過解碼預算')}
    stats.reserved+=need;stats.peakTotal=Math.max(stats.peakTotal,total());return need}
  /* 淘汰順序：不在預載範圍的先丟，再來同地點那層、2 步、1 步；同一層丟最久沒用的。永遠不丟：pinned（正在播、目前背景、核心、常駐短音效）。
     預先解碼只能擠掉比自己更外層的（limitTier）。 */
  function victims(limitTier=Infinity){return [...records.values()].filter(r=>(r.type==='audio'||r.type==='image')&&r.state==='ready'&&r.bytes&&!pinned(r)&&(limitTier===Infinity||(r.tier??9)>limitTier)).sort((a,b)=>(b.tier??9)-(a.tier??9)||a.lastUse-b.lastUse)}
  function drop(r){if(r.type==='audio')delete BUF[r.id.slice(6)];else{if(r.value?.src?.startsWith('blob:'))URL.revokeObjectURL(r.value.src);releaseImage(r.value)}stats[r.type==='audio'?'audioBytes':'imageBytes']-=r.bytes;r.bytes=0;r.value=null;r.state='idle';stats.evicted++}
  function makeRoom(need,limitTier){for(const r of victims(limitTier)){if(total()+need<=policy.budget)break;drop(r)}}
  function pinned(r){if(r.required||r.priority===0)return true;if(r.type==='audio'&&isShort(r.id.slice(6)))return true;if(r.type==='image'&&typeof SCENE_BG_SHOWN!=='undefined'&&(r.id==='image:'+SCENE_BG_SHOWN||r.id==='image:'+SCENE_BG_CUR))return true;if(r.type==='image'&&typeof SLASH_VFX!=='undefined'&&([SLASH_VFX,BLUNT_VFX,PIERCE_VFX,ARROW_VFX].some(f=>f.active&&f.image===r.value)||[...GUN_VFX.list].some(f=>GUN_VFX.images[f.cfg.sheet]===r.value)))return true;
    if(r.type==='audio'&&typeof ACTIVE_SFX!=='undefined'&&[...ACTIVE_SFX].some(s=>s.buffer===r.value))return true;
    return r.type==='image'&&live&&[...document.images].some(im=>im.src===r.value?.src)}
  function collect(){for(const r of victims()){if(total()<=policy.budget)break;drop(r)}}
  function releaseImage(value){if(typeof SLASH_VFX==='undefined')return;for(const fx of [SLASH_VFX,BLUNT_VFX,PIERCE_VFX,ARROW_VFX])if(fx.image===value){fx.image=null;fx.ready=null}for(const k of Object.keys(GUN_VFX.images))if(GUN_VFX.images[k]===value){delete GUN_VFX.images[k];delete GUN_VFX.ready[k]}}
  function ensure(r,prepare,priority=r.priority,force=false){r.lastUse=Date.now();r.priority=Math.min(r.priority,priority);if(priority<3)r.urgent=true;pump();
    if(r.value)return Promise.resolve(r.value);if(r.promise)return r.promise;if(r.failedAt&&!force&&Date.now()-r.failedAt<policy.cooldown)return Promise.resolve(null);
    r.promise=schedule(r,()=>download(r,prepare)).then(value=>{r.value=value;r.state='ready';r.error=null;r.failedAt=0;
      return value;// 解碼後大小在 decode() 裡、還回預留空間之前就記上（account），避免下一個解碼先開始而少算
    }).catch(e=>{if(e&&e.zcSkip){r.state='idle';r.error=null;return null}r.error=String(e);r.failedAt=Date.now();r.state='failed';note(r.id,'prepare',e);if(r.type==='audio')console.warn('[ZeroCase audio] 音效載入失敗',r.id,e);return null}).finally(()=>{r.promise=null;r.urgent=false;r.preload=false});return r.promise;
  }
  const soundPaths=n=>['crossbowshot','ng','fumble','miss'].includes(n)?['sfx/'+n+'.wav']:(n==='genloop'||n.startsWith('rain_')?['ogg','mp3']:['mp3']).map(e=>'sfx/'+n+'.'+e);
  function sound(n,p=files.get(soundPaths(n)[0])?.priority??2,force=false){const a=audio();if(!a)return Promise.resolve(null);const r=record('sound:'+n,'audio',soundPaths(n),p,p<=1&&p1Sounds.includes(n));if(BUF[n]){r.lastUse=Date.now();return Promise.resolve(BUF[n])}
    return ensure(r,bytes=>new Promise((ok,no)=>a.decodeAudioData(bytes.slice(0),ok,no)),p,force).then(v=>{if(v){BUF[n]=v;collect();AUDIO_LOAD_STATUS.failed.delete(n);if(live&&typeof syncAmbience==='function')syncAmbience()}else if(r.state==='failed')AUDIO_LOAD_STATUS.failed.add(n);return v})}
  /* v0.82.0：短音效＝解碼後小於 policy.shortSound（大小取自素材清單的 decoded，tools/measure-decoded.cjs 實測），常駐；其餘是長音效，照預載範圍解碼、可淘汰。 */
  function decodedSize(n){return files.get(soundPaths(n)[0])?.decoded}
  function isShort(n){const d=decodedSize(n);return d!=null&&d<policy.shortSound}
  const shortSounds=()=>[...(typeof SFILES!=='undefined'?SFILES:[]),'crossbowshot'].filter(isShort);
  function image(p,priority=2,force=false){if(typeof Image!=='function')return Promise.resolve(null);const r=record('image:'+p,'image',[p],priority);
    return ensure(r,bytes=>new Promise((ok,no)=>{const im=new Image(),src=URL.createObjectURL(new Blob([bytes]));let timer=setTimeout(()=>{im.src='';URL.revokeObjectURL(src);no(Error('圖像準備逾時'))},policy.timeout);
      im.onload=async()=>{try{if(im.decode)await im.decode();clearTimeout(timer);ok(im)}catch(e){clearTimeout(timer);URL.revokeObjectURL(src);no(e)}};im.onerror=()=>{clearTimeout(timer);URL.revokeObjectURL(src);no(Error('圖像解碼失敗'))};im.src=src}),priority,force).then(v=>{if(v&&live){for(const im of document.querySelectorAll('img[data-zc-retry]'))if(im.dataset.zcRetry===p&&im.dataset.zcScope===zcAssetScope()){im.src=v.src;im.alt=im.dataset.zcAlt||'';im.classList.remove('zc-asset-image');delete im.dataset.zcRetry}collect()}return v})}
  function prefetch(p,priority=3){const r=record('file:'+p,'file',[p],priority);return ensure(r,()=>true,priority)}
  function font(p){if(!live||!document.fonts)return prefetch(p,0);const r=record('font:'+p,'font',[p],0,true);if(r.value)return Promise.resolve(true);if(r.promise)return r.promise;r.state='decoding';
    r.promise=document.fonts.load(p.includes('tw-kai')?'16px "ZC Kai"':'16px "ZC Latin"').then(rows=>{if(!rows.length)throw Error('字型尚未準備完成');r.downloaded=true;r.value=true;r.state='ready';r.error=null;return true}).catch(e=>{r.state='failed';r.failedAt=Date.now();r.error=String(e);note(r.id,'font',e);return false}).finally(()=>{r.promise=null});return r.promise}
  const p1Sounds=['click','step','zstep','dooropen','doorclose','stairs','hurt','thud','glassbreak','woodknock','beretta','mp5','rifle','claw','knife','fist','piercehit','bowdraw','bowimpact','crossbowshot','headshot'];
  const p1=()=>[...files.values()].filter(f=>f.priority<=1&&(f.type==='image'||f.type==='font'));
  function warm(){if(!live)return;for(const f of p1())if(f.priority===0){if(f.type==='font')font(f.url);else prefetch(f.url,0)};for(const n of p1Sounds)if(n!=='hurt')prefetch(soundPaths(n)[0],1)}
  function needed(){return [...p1().map(f=>({id:(f.type==='image'?'image:':'font:')+f.url,run:()=>f.type==='image'?image(f.url,1):font(f.url)})),...(UI.snd?p1Sounds.filter(n=>n!=='hurt').map(n=>({id:'sound:'+n,run:()=>sound(n,0)})):[]),...(UI.bgm?[{id:'music:explore',run:()=>{const a=BGM_MIX.tracks.explore;a.preload='auto';media('explore',a,a.readyState>=2?'canplay':a.zcFailed?'error':'waiting')}}]:[]) ]}
  /* v0.82.0（主人 2026-12-07 T-014）：仍然全部下載，但只解碼核心與常駐短音效；長音效、場景背景改由 prepare() 照預載範圍解碼。以下是 v0.80.0 原註解。
     v0.80.0（主人 2026-12-06：「統一就先載好」）：第一次開啟就把遊戲實際會用到的素材全部下載完再進遊戲。
     核心（原本的開局必載：字型、p0／p1 圖、常用音效、探索配樂）照舊；另外加上：全部音效（音效開著就解碼，低記憶體裝置只下載不解碼）、
     5 張場景背景（下載並解碼）、其餘圖片／特效（只下載進快取，用到時從本機解碼，避免超過 48MB 圖片預算）、戰鬥配樂（只要求瀏覽器預先緩衝，不擋進場）。
     素材清單的 priority／required 不變：這裡只是「進場前要先做完哪些事」。第二次開啟從 Cache API 讀，不再走網路。 */
  const ALT=/^sfx\/(genloop|rain_[a-z_]+)\.mp3$/;// 同一個音效的備用格式（ogg 解不開才用 mp3）：只下載進快取、不解碼
  function fullTasks(){const out=[],covered=new Set();
    const sizeOf=p=>files.get(p)?.size||0;
    const names=[...(typeof SFILES!=='undefined'?SFILES:[]),'crossbowshot'];
    const decodeAudio=!!UI.snd;// v0.82.0：所有裝置同一本預算，常駐短音效（約 22 MB）開場就解碼
    for(const n of names){const p0=soundPaths(n)[0];if(!files.has(p0))continue;soundPaths(n).forEach(x=>{if(!ALT.test(x))covered.add(x)});
      out.push(decodeAudio&&isShort(n)?{id:'sound:'+n,kind:'sound',size:sizeOf(p0),run:()=>sound(n,2)}:{id:'file:'+p0,kind:'file',size:sizeOf(p0),run:()=>prefetch(p0,2)})}// v0.82.0：長音效開場只下載，走到用得到的地方附近才解碼
    for(const f of files.values()){if(covered.has(f.url))continue;
      // v0.82.0（T-014）：場景背景開場只下載進快取，不再全部解碼；走到附近才照預載範圍解碼（prepare）
      if(f.type==='font'){out.push({id:'font:'+f.url,kind:'font',size:f.size,run:()=>font(f.url)});
        out.push({id:'file:'+f.url,kind:'file',size:0,keep:true,run:()=>prefetch(f.url,2)})}// 字型檔也存進素材快取（必要素材，第二次開啟離線可讀）；大小已算在上一筆
      else if(f.type==='image'||f.type==='audio')out.push({id:'file:'+f.url,kind:'file',size:f.size,run:()=>prefetch(f.url,2)})}
    if(UI.bgm&&typeof BGM_MIX!=='undefined')for(const [mode,a] of Object.entries(BGM_MIX.tracks)){if(mode==='explore')continue;
      const stem=mode==='intense'?'sfx/bgm_hitman_intense.':'sfx/bgm_hitman_battle.';const f=[...files.values()].find(x=>x.url.startsWith(stem)&&(a.src||'').split('?')[0].endsWith(x.url))||[...files.values()].find(x=>x.url.startsWith(stem));
      out.push({id:'music:'+mode,kind:'media',soft:true,size:f?f.size:0,run:()=>mediaReady(mode,a)})}
    return out}
  // 配樂是串流的 <audio>：只要求瀏覽器預先緩衝，緩衝到可以順順播完（canplaythrough）就算好；不支援或太慢就交給播放時再緩衝，不擋進場。
  function mediaReady(mode,a){return new Promise(ok=>{if(!a||!a.src){ok(false);return}if(a.readyState>=4){ok(true);return}let done=false;const fin=v=>{if(done)return;done=true;a.removeEventListener('canplaythrough',yes);a.removeEventListener('error',no);ok(v)};const yes=()=>fin(true),no=()=>fin(false);a.addEventListener('canplaythrough',yes);a.addEventListener('error',no);a.preload='auto';try{a.load()}catch(e){}})}
  let skipFull=null;
  function skip(){if(skipFull)skipFull()}
  async function foreground(progress,force=false){
    const core=needed().map(t=>({...t,core:true,size:0})),ids=new Set(core.map(t=>t.id));
    for(const t of core){const f=files.get(t.id.replace(/^(image|font|file):/,'')),sp=t.id.startsWith('sound:')?files.get(soundPaths(t.id.slice(6))[0]):null,mp=t.id==='music:explore'&&typeof BGM_MIX!=='undefined'?[...files.values()].find(x=>x.url.startsWith('sfx/bgm.')&&(BGM_MIX.tracks.explore.src||'').split('?')[0].endsWith(x.url)):null;t.size=(f||sp||mp)?.size||0}
    const coreUrls=new Set(core.flatMap(t=>t.id.startsWith('sound:')?soundPaths(t.id.slice(6)):t.id.startsWith('music:')?[]:[t.id.replace(/^(image|font|file):/,'')]));
    const tasks=[...core,...fullTasks().filter(t=>!ids.has(t.id)&&(t.keep||!coreUrls.has(t.id.replace(/^(image|font|file):/,''))))];
    // 核心素材先載（網路慢時不被其餘素材搶頻寬，跟原本一樣快進得了遊戲）；核心都好了才開始其餘素材
    const begin=t=>{if(t.started)return;t.started=true;Promise.resolve().then(t.run).then(v=>{if(t.state==='pending')t.state=t.id.startsWith('music:')||v?'ready':'failed'},()=>{if(t.state==='pending')t.state='failed'})};
    for(const t of tasks){const r=records.get(t.id);if(force&&(r?.state==='failed'||r?.state==='degraded')){r.failedAt=0;r.state='idle'}t.state='pending';if(t.core)begin(t)}
    const total=tasks.reduce((a,t)=>a+t.size,0);const end=Date.now()+policy.foreground;let skipped=false,softSince=0,coreReady=false;skipFull=()=>{skipped=true};
    // 核心項目沿用原本的判斷（看紀錄狀態：探索配樂沒有 Promise、會被記憶體回收的也算完成過）
    const stateOf=t=>{if(t.core){const r=records.get(t.id);if(r?.state==='ready'||r?.state==='degraded')return 'ready';if(r?.state==='failed')return 'failed';return t.state==='ready'&&!t.id.startsWith('music:')?'ready':t.state==='failed'?'failed':'pending'}return t.state};
    let rows;
    while(true){rows=tasks.map(t=>({t,s:stateOf(t)}));
      const coreRows=rows.filter(x=>x.t.core),hard=rows.filter(x=>!x.t.soft);
      const done=rows.filter(x=>x.s!=='pending').length,bytes=rows.filter(x=>x.s==='ready').reduce((a,x)=>a+x.t.size,0);
      coreReady=coreRows.every(x=>x.s==='ready');if(coreReady)for(const t of tasks)begin(t);const failed=rows.some(x=>x.s==='failed'&&!x.t.soft),coreFailed=coreRows.some(x=>x.s==='failed');
      progress?.({done,total:tasks.length,bytes,totalBytes:total,coreReady,failed,preparing:[...records.values()].some(r=>r.state==='decoding')});
      const hardDone=hard.every(x=>x.s!=='pending');
      if(hardDone&&!softSince)softSince=Date.now();
      if(skipped)break;
      if(hardDone&&(rows.every(x=>x.s!=='pending')||Date.now()-softSince>=3000))break;// 配樂最多多等 3 秒，其餘交給播放時緩衝
      if(coreFailed)break;// 必要素材失敗：照原本立刻停下來讓玩家選重試／繼續
      if(Date.now()>=end)break;// 入口最多等 25 秒（弱網路驗收 AL-02）：核心好了就自動進遊戲、其餘背景繼續下載；核心沒好照原本出現重試
      await snooze(100)}
    skipFull=null;
    const unresolved=rows.filter(x=>x.s!=='ready'&&!x.t.soft).map(x=>records.get(x.t.id)||{id:x.t.id,type:x.t.kind,state:x.s});
    const coreBad=unresolved.filter(r=>ids.has(r.id));
    const safe=coreBad.every(r=>r&&(r.type==='image'||r.type==='media'||r.id.startsWith('sound:')&&FALL[r.id.slice(6)]&&SYN[FALL[r.id.slice(6)]]));
    for(const r of coreBad)if(r.state==='failed'&&safe)r.state='degraded';
    const ok=!unresolved.length&&!skipped;
    // auto：核心都好了、只是其餘素材還沒好（逾時或非必要素材失敗）→ 直接進遊戲，其餘交給 background() 繼續下載／重試
    return {ok,safe,skipped,auto:!ok&&!skipped&&coreReady&&!coreBad.length,failed:unresolved.map(r=>r?.id),bytes:rows.filter(x=>x.s==='ready').reduce((a,x)=>a+x.t.size,0),totalBytes:total};
  }
  function background(){if(!live)return;for(const a of Object.values(BGM_MIX.tracks))a.preload='auto';for(const n of shortSounds())if((files.get(soundPaths(n)[0])?.priority??2)<=2)sound(n);for(const n of SFILES)if(!isShort(n))prefetch(soundPaths(n)[0],3);for(const f of files.values())if(f.type==='font'||f.type==='image'&&f.priority>=2||f.type==='audio'&&f.priority===3)prefetch(f.url,3)}
  let sceneKey='';
  let planKey='';
  function scene(){if(!live||!G||G.over)return;const pk=G.rid+':'+G.node+':'+G.lv;if(pk!==planKey){planKey=pk;prepare(G.node)}if(!UI.snd)return;const key=G.rid+':'+G.node+':'+G.ev+':'+(G.fight?.musicId||'')+':'+G.players.map(p=>JSON.stringify(p.hand)).join('|');if(key===sceneKey)return;sceneKey=key;
    const seen=new Set(),walk=(o,depth=0)=>{if(!o||typeof o!=='object'||seen.has(o)||depth>6)return;seen.add(o);for(const k of Object.keys(o)){const d=Object.getOwnPropertyDescriptor(o,k);if(!d||d.get)continue;const v=d.value;if(['audio','snd','hs','ws','rl','cy','pre'].includes(k))for(const n of [].concat(v))if(typeof n==='string')boost(n);if(v&&typeof v==='object')walk(v,depth+1)}};
    walk(N[G.node]);if(G.ev!=null)walk(evById(G.ev));for(const p of G.players)for(const h of ['R','L']){const {w}=handW(p,h);walk(w)}
  }
  function boost(n){if(SFILES.includes(n)||n==='crossbowshot')sound(n,1);}
  /* v0.82.0（主人 2026-12-07 定案 T-014）：預載範圍全部由資料算，不手寫清單。
     節點之間的連接：節點定義裡（不跑 getter）任何一個字串剛好是 N 的代號就算一條（next、go、結果的 go／after、ret、戰鬥結果…都包含）；
     加上情境探索：XPL[地點].deck 的牌庫，地點裡每個不是牌的節點都連到每一張牌。
     分層：0＝目前節點、1＝1 步、2＝2 步（背景 sceneBgOf、節點寫到的長音效、環境音 ambientAt），3＝同地點其餘背景＋隨機事件寫到的長音效。
     新地點只要加圖和 SCENE_BG 對照、節點照常寫 go／next，就會自動套用。 */
  const SOUND_KEYS=['audio','snd','hs','ws','rl','cy','pre'];
  let graph=null;
  function walkRaw(o,fn,depth=0,seen=new Set()){if(!o||typeof o!=='object'||seen.has(o)||depth>8)return;seen.add(o);for(const k of Object.keys(o)){const d=Object.getOwnPropertyDescriptor(o,k);if(!d||!('value' in d))continue;const v=d.value;fn(k,v);if(v&&typeof v==='object')walkRaw(v,fn,depth+1,seen)}}
  function buildGraph(){const E=new Map(),byL=new Map(),add=(a,b)=>{if(b!==a&&Object.prototype.hasOwnProperty.call(N,b))E.get(a).add(b)};
    for(const id of Object.keys(N)){E.set(id,new Set());const L=N[id].L;if(!byL.has(L))byL.set(L,[]);byL.get(L).push(id)}
    for(const id of Object.keys(N))walkRaw(N[id],(k,v)=>{if(typeof v==='string')add(id,v)});
    if(typeof XPL!=='undefined')for(const [L,X] of Object.entries(XPL)){if(!X||!X.deck)continue;const cards=Object.keys(N).filter(id=>N[id].deck===X.deck);for(const id of byL.get(L)||[])if(!N[id].deck)for(const c of cards)add(id,c)}
    const evSounds=new Set();if(typeof EVPOOL!=='undefined')for(const e of EVPOOL)walkRaw(e,(k,v)=>{if(SOUND_KEYS.includes(k))for(const n of [].concat(v))if(typeof n==='string')evSounds.add(n)});
    return {E,byL,evSounds,cache:new Map()}}
  const isSoundName=n=>typeof SFILES!=='undefined'&&(SFILES.includes(n)||n==='crossbowshot');
  function nodeSounds(id){const out=[];walkRaw(N[id],(k,v)=>{if(SOUND_KEYS.includes(k))for(const n of [].concat(v))if(typeof n==='string'&&isSoundName(n)&&!isShort(n))out.push(n)});
    if(typeof ambientAt==='function')for(const n of ambientAt(id))if(!isShort(n))out.push(n);return out}
  function plan(node){if(!node||typeof N==='undefined'||!N[node])return [];if(!graph)graph=buildGraph();if(graph.cache.has(node))return graph.cache.get(node);
    const out=[],seen=new Set(),push=(kind,key,tier)=>{const id=(kind==='image'?'image:':'sound:')+key;if(!key||seen.has(id))return;seen.add(id);out.push({kind,key,id,tier})};
    const bgOf=id=>typeof sceneBgOf==='function'?sceneBgOf(id):'';
    let ring=[node];const near=new Set(ring);
    for(let tier=0;tier<=2;tier++){for(const id of ring){push('image',bgOf(id),tier);for(const n of nodeSounds(id))push('sound',n,tier)}
      if(tier===2)break;const next=[];for(const a of ring)for(const b of graph.E.get(a)||[])if(!near.has(b)){near.add(b);next.push(b)}ring=next}
    for(const id of graph.byL.get(N[node].L)||[])push('image',bgOf(id),3);
    for(const n of graph.evSounds)if(isSoundName(n)&&!isShort(n))push('sound',n,3);
    if(typeof ambientAt!=='function')graph.cache.set(node,out);// 環境音看天氣與旗標，會變，不快取
    return out}
  /* 走進節點時：照分層順序預先解碼（優先度 3，排在真的要用的後面）；記住每筆的層級給淘汰用。預算滿了由 reserve() 擋下，不硬塞。 */
  let prepareEpoch=0;
  function prepare(node){const items=plan(node).filter(x=>x.tier<=policy.planTiers),ep=++prepareEpoch,ids=new Set(items.map(x=>x.id));
    for(const r of records.values())if(r.tier!=null&&!ids.has(r.id))r.tier=null;
    for(const it of items){const r=it.kind==='image'?record(it.id,'image',[it.key],2):record(it.id,'audio',soundPaths(it.key),2);r.tier=it.tier}
    return (async()=>{for(const it of items){if(ep!==prepareEpoch)return;const r=records.get(it.id);if(r.value)continue;if(it.kind==='sound'&&!UI.snd)continue;
      r.preload=true;await (it.kind==='image'?image(it.key,3):sound(it.key,3))}})()}
  /* 走進有背景的場景那一刻，背景是不是已經解碼好（命中率；開局第一個畫面沒有前一步可以預測，由呼叫端決定要不要算） */
  function bgReady(p){const r=records.get('image:'+p);const hit=!!(r&&r.value);stats[hit?'bgHit':'bgMiss']++;return hit}
  function planReset(){graph=null;planKey=''}
  function event(kind,n){if(kind in stats)stats[kind]++;if(kind==='fallback'){const r=records.get('sound:'+n);if(r?.state==='failed')r.state='degraded'}if(kind==='quiet'||kind==='fallback'||kind==='cancelled')note(n,kind,'當下不補播')}
  const heard=new Set();let receivedState=null;
  function receive(o){if(!o)return;o._zcAsset={epoch,at:Date.now(),hidden:!!document.hidden};const g=o.t==='st'?o.d:o.t==='full'?o.d?.G:null;if(!g||!g.rid)return;const peer=o.peer||'';if(!receivedState||receivedState.rid!==g.rid||receivedState.peer!==peer){receivedState={rid:g.rid,peer,clock:g.clock||0,visit:g.audioVisit||0,node:g.node,fid:g.fight?.musicId||''};heard.clear()}else if((g.clock||0)>=receivedState.clock&&(g.audioVisit||0)>=receivedState.visit)receivedState={rid:g.rid,peer,clock:g.clock||0,visit:g.audioVisit||0,node:g.node,fid:g.fight?.musicId||''}}
  function allowReceived(o){const m=o._zcAsset,scope=o.assetScope;let valid=!document.hidden&&(!m||!m.hidden&&m.epoch===epoch&&Date.now()-m.at<=4000);if(scope){if(G&&G.rid!==scope.rid)valid=false;const known=receivedState;if(known&&known.rid===scope.rid){if(scope.node!==known.node&&(scope.visit||0)<known.visit)valid=false;if(scope.fid&&known.fid&&scope.fid!==known.fid)valid=false}}
    const key=o.peer&&Number.isSafeInteger(o.seq)?o.peer+':'+o.seq:null;if(key&&(heard.has(key)||typeof SLASH_VFX!=='undefined'&&SLASH_VFX.peer===o.peer&&o.seq<=SLASH_VFX.stateSeq))valid=false;if(valid&&key){heard.add(key);if(heard.size>256)heard.delete(heard.values().next().value)}if(!valid)event('cancelled',o.d&&o.d[0]);return valid}
  function later(fn,ms){const token=epoch,rid=G&&G.rid,node=G&&G.node,battle=G&&G.fight,fid=battle&&battle.musicId;return setTimeout(()=>{const same=fid?G&&G.fight&&G.fight.musicId===fid:G&&G.fight===battle;if(token!==epoch||document.hidden||!UI.snd||!G||G.over||G.rid!==rid||G.node!==node||!same){event('cancelled');return}fn()},ms)}
  function cancel(){epoch++}
  function resetFailures(){for(const r of records.values())if(r.state==='failed'||r.state==='degraded'){r.failedAt=0;r.state='idle'}}
  function recoverMedia(force=false){if(!live||!UI.bgm||document.hidden)return;let changed=false;for(const a of Object.values(BGM_MIX.tracks)){if(!a.zcFailed)continue;const remaining=policy.cooldown-(Date.now()-(a.zcFailedAt||0));if(!force&&remaining>0){if(!a.zcRecoveryTimer)a.zcRecoveryTimer=setTimeout(()=>{a.zcRecoveryTimer=null;recoverMedia()},remaining+20);continue}clearTimeout(a.zcRecoveryTimer);a.zcRecoveryTimer=null;a.zcFailed=false;a.zcRetries=0;a.zcFailedAt=Date.now();a.load();changed=true}if(changed)syncBgmState()}
  function retry(){for(const r of records.values())if((r.state==='failed'||r.state==='degraded')&&Date.now()-r.failedAt>=policy.cooldown){r.failedAt=0;r.state='idle'}recoverMedia();loadSounds();loadArrowSound();for(const r of records.values())if(r.type==='image'&&r.state==='idle')image(r.paths[0],r.priority)}
  async function register(){if(!live||!('serviceWorker' in navigator)||!/^https?:$/.test(location.protocol))return;if(!base.pathname.endsWith('/zerocase/')&&new URL(location.href).searchParams.get('asset-cache')!=='1')return;try{registration=await navigator.serviceWorker.register(new URL('sw.js',base),{scope:base.pathname,updateViaCache:'none'});registration.update().catch(e=>note('sw','update',e));registration.addEventListener('updatefound',()=>{const w=registration.installing;w?.addEventListener('statechange',()=>{if(w.state==='installed'&&registration.waiting&&SCR==='menu')toast('素材更新已準備完成，下次開啟遊戲時生效。')})})}catch(e){note('sw','register',e)}}
  async function reset(){if(live&&typeof caches!=='undefined')try{await caches.delete(cacheName)}catch(e){note('cache','reset',e)}for(const r of records.values())if(r.type==='file'){r.value=null;r.state='idle'}for(const f of files.values())if(f.type!=='media')prefetch(f.url,3);resetFailures();retry()}
  function observe(){if(!live||typeof MutationObserver!=='function')return;
    const attach=im=>{const path=im.getAttribute('data-zc-src')||'';if(!files.has(path)||im.dataset.zcAsset===path)return;im.dataset.zcAsset=path;const scope=G&&G.rid+':'+G.node+':'+(G.fight?.musicId||'');im.dataset.zcScope=scope;if(!('zcAlt' in im.dataset))im.dataset.zcAlt=im.alt;im.classList.add('zc-asset-image');
      image(path,1).then(v=>{if(!im.isConnected||im.getAttribute('data-zc-src')!==path||scope!==(G&&G.rid+':'+G.node+':'+(G.fight?.musicId||'')))return;if(v){im.src=v.src;im.alt=im.dataset.zcAlt||'';im.classList.remove('zc-asset-image');if(im.closest('#stg,#enc'))encFit(im.closest('#stg,#enc'))}else{im.alt='圖像暫時無法顯示';im.dataset.zcRetry=path}})};
    new MutationObserver(changes=>{for(const c of changes){if(c.type==='attributes'){if(c.target.tagName==='IMG')attach(c.target)}else for(const n of c.addedNodes)if(n.nodeType===1){if(n.tagName==='IMG')attach(n);n.querySelectorAll?.('img').forEach(attach)}}}).observe(document.querySelector('#stage'),{childList:true,subtree:true,attributes:true,attributeFilter:['data-zc-src']});
    window.addEventListener('online',()=>{retry();for(const im of document.querySelectorAll('img[data-zc-retry]')){delete im.dataset.zcAsset;attach(im)}});
  }
  function media(mode,a,state){const r=record('music:'+mode,'media',[...files.values()].filter(f=>f.type==='media'&&f.url.includes(mode==='explore'?'sfx/bgm.':mode==='intense'?'bgm_hitman_intense.':'bgm_hitman_battle.')).map(f=>f.url),2);r.lastUse=Date.now();r.state=state==='canplay'||state==='playing'?'ready':state==='error'?'degraded':'fetching';r.downloaded=a.readyState>=2;if(state==='error')note(r.id,state,'配樂載入失敗')}
  // mismatch：實際解碼大小和素材清單的 decoded 不一樣的（預算是照 decoded 預先騰空間，差太多要重跑 tools/measure-decoded.cjs）
  function memory(){collect();const mismatch=[...records.values()].filter(r=>r.bytes&&r.bytes!==expected(r)).map(r=>({id:r.id,bytes:r.bytes,expected:expected(r)}));return {...stats,queued:queue.length,active,decoding,mismatch}}
  return {policy,stats,history,records,url,sound,image,prefetch,scene,plan,prepare,planReset,bgReady,isShort,shortSounds,total,foreground,fullTasks,skip,background,boost,event,receive,allowReceived,later,cancel,retry,resetFailures,register,reset,warm,media,recoverMedia,observe,memory,setPaused:v=>{paused=v;pump()}};
})();

