/* ===== v0.25.0 三陣營第一批：五種新敵人的行動（交錯先攻：都在自己那一格行動） ===== */
// 有別的陣營在場時，照原本的比例改打對方（不打預告招式）
async function hitOrRival(f,mv,t){const T=FT(f);const rv=aliveF().filter(x=>x!==f&&FT(x).fac!==T.fac);
  if(rv.length&&!mv.all&&!mv.tele&&!mv.sweep&&RNG()<rv.length/(rv.length+able().length)){await foeVsFoe(f,mv,pick(rv));await deathCheck();return}
  await strike(f,mv,[t])}
const ldb=()=>wait(Math.round(450*Math.max(.4,UI.spd)));
// 獵食者：第一次輪到牠只撲一下（沒被找到就現身）；之後每回合連續兩動
async function predAct(f){
  const first=!f.acted&&G.fight.round<=1;f.acted=1;
  if(f.hid)await revealLurk(f,()=>{snd('zstep',.8);out(`暗處有東西竄了出來——<b>${f.n}</b>，四肢著地，貼著地面撲過來。`,'bad')});
  if(first){const mv=MOVES.predator[0],t=foeTarget(f,mv);if(t)await hitOrRival(f,mv,t);return}
  const n=f.lost1?1:2;f.lost1=0;
  for(let i=0;i<n;i++){if(!G.fight||G.over||f.dead||f.hp<=0||!able().length)break;if(i)await ldb();
    const mv=pickMove(f),t=foeTarget(f,mv);if(!t)break;setCd(f,mv);
    await hitOrRival(f,mv,t)}}/* v0.66.0 飛撲的敘述改在 qteHit 和 QTE 同時出現 */
// 收割者：有效負面狀態（流血、燃燒、骨折、失衡、被抓住）
const negOk=q=>!!q&&(q.bleed>0||q.burn>0||(q.frac&&!q.pk)||q.unbal||q.held);
async function harvAct(f){const base=!f.lost1;f.lost1=0;
  if(base)await harvOne(f,false);
  if(!G.fight||G.over||f.dead||f.hp<=0)return;
  if(able().some(negOk)){await ldb();out(`${f.n}的長臂一甩，趁著破綻又撲了上來。`,'bad',true);await harvOne(f,true)}}
async function harvOne(f,second){const F=G.fight;
  if(f.charge){const c=f.charge;if(c.r<F.round){f.charge=null;const t=P(c.to);setCd(f,c.m);
      if(!t||t.dead||t.down||t.away||!teamHere(t)){out(`${f.n}的目標不見了，舉起的手臂慢慢垂了下來。`,'sys');push();draw();return}
      if(!(t.bleed>0)){beginBattleBgmOnce();out(`${nm(t)}的傷口已經止住了。${f.n}那一下落了空，硬化的指骨砸進地板。`,'good');f.open=1;out(`${f.n}收不回力道：到牠下次行動前防禦 −2。`,'good',true);push();draw();return}
      await strike(f,c.m,[t]);return}}
  const ok=m=>!(m.sweep&&able().length<2)&&!(m.tele&&f.charge);
  const L=(MOVES.harvester||[]).filter(ok);const mv=pickMove(f,L.length?L:[MOVES.harvester[0]]);
  let pool=able();if(second){const ng=pool.filter(negOk);if(ng.length)pool=ng}
  if(mv.sweep){const ts=[...able()].sort(()=>RNG()-.5).slice(0,mv.tmax||2);setCd(f,mv);await strike(f,mv,ts);return}
  const t=foeTarget(f,mv,pool);if(!t)return;
  if(mv.tele){f.charge={m:mv,to:t.pid,r:F.round};warnTele(f,mv,[t]);return}
  setCd(f,mv);await hitOrRival(f,mv,t)}
// 快槍手：第一次固定快射；雙響、穩槍先預告；打空六發要裝填；貼身時可能用槍柄
async function qdAct(f){const F=G.fight,M=MOVES.quickdraw;
  if(f.charge){const c=f.charge;f.charge=null;const t=P(c.to);if(!t||t.dead||t.down||t.away||!teamHere(t)){out(`${f.n}的目標不見了，槍口轉開。`,'sys');push();draw();return}
    await strike(f,c.m,[t]);return}
  if(f.mag<=0){f.mag=FT(f).mag;await sndW('revopen',1,800,.55);await sndW('reveject',1,2000,.6);for(let i=0;i<FT(f).mag;i++)await sndW('revshell',1,800,.7);await sndW('revclose',1,800,.55);out(`${f.n}甩開彈巢，倒出彈殼，一顆一顆把子彈壓進去。`,'sys');push();draw();return}
  if(f.contact&&RNG()<.6){const t=foeTarget(f,GRIP);if(t){await strike(f,GRIP,[t]);return}}
  let mv;if(!f.shot1){f.shot1=1;mv=M[0]}else{const L=M.filter(m=>!(m.need2&&f.mag<2));mv=pickMove(f,L)}
  const t=foeTarget(f,mv);if(!t)return;
  if(mv.tele){f.cd=f.cd||{};f.cd[mv.n]=F.round+1+mv.cd;f.charge={m:mv,to:t.pid};warnTele(f,mv,[t]);return}
  await hitOrRival(f,mv,t)}
// 縱火客：點燃（預告，鎖定一個陣營）→ 下一次投瓶，最多兩人各自 QTE；貼身時揮打或退開
async function arsAct(f){const mv=MOVES.arsonist[0];
  if(f.charge){const c=f.charge;f.charge=null;beginBattleBgmOnce();snd('mthrow');await wait(450);snd('mimpact',1,1500);
    if(c.rv){const xs=aliveF().filter(x=>x!==f&&FT(x).fac!==FT(f).fac).sort(()=>RNG()-.5).slice(0,mv.tmax);for(const x of xs)await foeVsFoe(f,mv,x);await deathCheck();return}
    const ts=[...able()].sort(()=>RNG()-.5).slice(0,mv.tmax);if(!ts.length)return;await strike(f,mv,ts);return}
  if(f.contact){if(RNG()<.6){const t=foeTarget(f,SWAT);if(t){await strike(f,SWAT,[t]);return}}f.contact=0;out(`${f.n}往後退了好幾步，拉開距離。`,'sys');push();draw();return}
  const rv=aliveF().filter(x=>x!==f&&FT(x).fac!==FT(f).fac);const toRv=rv.length&&RNG()<rv.length/(rv.length+able().length);
  f.charge={m:mv,rv:toRv?1:0};snd('click',.6);
  out(`<b>${f.n}</b>${mv.warn}${toRv?rv.map(x=>x.n).join('、'):'你們'}。<span class="f">他下一次行動就會丟出去。</span>`,'bad');push();draw()}
// 老獵人：瞄準 → 射擊（失去掩體）→ 裝填（沒被貼身就回到掩體）；貼身時獵刀或退回掩體
async function ohAct(f){const mv=MOVES.oldhunter[0];
  if(f.charge){const c=f.charge;f.charge=null;const t=P(c.to);if(!t||t.dead||t.down||t.away||!teamHere(t)){out(`${f.n}的目標不見了，槍口慢慢移開。`,'sys');push();draw();return}
    f.hcov=0;await strike(f,mv,[t]);if(f.hp>0&&!f.dead)out(`${f.n}開槍時整個人露了出來：裝好下一發之前，遠程打他不再吃掩體的好處。`,'good',true);return}
  if(f.mag<=0){f.mag=1;await sndW('bolt',.7,900,.5);if(!f.contact){f.hcov=1;out(`${f.n}拉動槍栓，退回掩體後面裝上下一發。`,'sys')}else out(`${f.n}一邊提防著貼在身邊的人，一邊把下一發壓進槍膛。`,'sys');push();draw();return}
  if(f.contact){if(RNG()<.6){const t=foeTarget(f,HKNIFE);if(t){await strike(f,HKNIFE,[t]);return}}f.contact=0;f.hcov=1;out(`${f.n}往後一退，又縮回了掩體後面。`,'sys');push();draw();return}
  const t=foeTarget(f,mv);if(!t)return;f.charge={m:mv,to:t.pid};warnTele(f,mv,[t])}
async function foeVsFoe(f,mv,x){const F=G.fight,T=FT(f),X=FT(x);beginBattleBgmOnce();F.cur='f'+f.id;push();draw();
  if(mv.gun&&mv.snd)snd(mv.snd,1,1400);if(mv.shot){snd('shotgun',1,1600)}if(mv.pre)await sndW(mv.pre,.9,1800,.65);
  const R=r2(),m=(mv.h??T.hit)+(mv.qte?0:0),tot=R.s+m,def=fDef(x,mv.gun||mv.rng);const j=judge(R,tot,def);const hit=j==='ok'||j==='crit';
  await dice({label:`${f.n}・${mv.n}　→　${x.n}`,sub:`命中 d20 ${sgn(m)}${DF().num?`　防禦 ${def}`:''}`,dice:pairDice(R,'',1),quick:true,result:`${eqS(R.a,m,tot)}<span class="${hit?'s':'f'}">${j==='crit'?'爆擊':hit?'命中':'落空'}</span>`,cls:hit?'ok':'ng'});
  out(`擲骰｜${f.n}・${mv.n}　→　${x.n}　d20(<b>${R.a}</b>)${m>=0?'+':'−'}${Math.abs(m)}＝<b>${tot}</b>　${j==='crit'?'爆擊':hit?'命中':'落空'}`,'roll',true);
  if(hit){const raw=await foeDmg(f,mv,`${f.n}・${mv.n}　→　${x.n}`,j==='crit'?critX(f,mv):1);let d=Math.max(1,Math.floor(raw*(j==='crit'?critX(f,mv):1)));snd(mv.gun||mv.shot?'bhit':(mv.hs||'claw'),.9,1500);
    const dd=applyDmg(x,d,[mv.dt||(mv.flame?'fire':mv.gun||mv.shot?'ballistic':T.human?'slash':'blunt')],null,true);
    out(`${f.n}${T.human?'轉向':'撲向'}${x.n}。${x.n}生命 −${dd}，剩 ${Math.max(0,x.hp)}。`,'sys');if(x.hp<=0)await kill(x,null,false,1)}
  else{x.mc=(x.mc||0)+1;out(`${f.n}${T.human?'朝':'撲向'}${x.n}，沒有打中。`,'sys',true)}
  F.cur=null;push();draw()}
// 掉落時槍裡剩幾發：索命客看有沒有上膛，其他看彈匣
const lootMag=f=>f.type==='collector'?(f.loaded?1:0):Math.max(0,f.mag||0);
function foeLoot(L){const got=[];
  for(const x of L){const T=FOES[x.t],D=T&&T.loot;if(!D)continue;let q=x.by!=null&&P(x.by);if(!q||q.dead||q.down||!teamHere(q))q=able()[0];if(!q)return;
    if(D.gear){const W=WEAP[D.gear],m=W.kind==='gun'?Math.min(W.mag,Math.max(0,x.mag||0)):0;addGear(q,D.gear,m,T.fac==='acru'?{hot:x.t}:null);got.push(`${MP()?esc(q.name)+'：':''}${W.n}${W.kind==='gun'?`（${m}／${W.mag}）`:''}`)}
    for(const [k,v] of Object.entries(D.items||{})){const n=Array.isArray(v)?rnd(v[0],v[1]):v;if(n>0){addI(q,k,n);got.push(`${MP()?esc(q.name)+'：':''}${ITEMS[k].n}${n>1?' ×'+n:''}`)}}}
  if(got.length){snd('pickup',.8);out(`從他們身上搜到：${got.map(itemTag).join('、')}`,'good')}}
async function kill(f,p,melee,nox){if(f.dead)return;
  for(const q of G.players)if(q.held===f.id+1)releaseHold(q);
  f.dead=1;f.hp=0;f.charge=null;G.kills++;
  if(p)p.kills++;
  if(!nox)teamXP(FT(f).xp||1);
  /* v0.24.3 先把畫面畫出來（血條降到底、卡片變灰），死亡音效照播但不等它播完 */
  await flush();push();draw();snd('death',.9,2600);
  await wait(Math.round(650*Math.max(.4,UI.spd)));
  // v0.25.1 主人：劫匪和滅菌部隊一樣，生命歸零就是倒下（可以搜身），不會逃走
  out(`${f.n}倒了下去，不再動彈。`,'good');
  // v0.25.1 主人取消戰鬥零掉落（PROPOSAL_MAP 第十一節）：人類敵人的武器與零星子彈，戰鬥結束時交給打倒他的人（沒有的話給第一個還站著的人）；A.C.R.U. 不會因為誰倒下而動搖
  if(FT(f).loot&&!f.fled){G.fight.loot=G.fight.loot||[];G.fight.loot.push({t:f.type,mag:lootMag(f),by:p?p.pid:null})}
  // 噴火兵被槍打死：背上的燃料罐爆炸，炸傷其他所有敵人
  if(FT(f).flame&&f.lastDt==='ballistic'&&G.fight){snd('mimpact',1,1500);out(`子彈打穿了${f.n}背上的燃料罐。一團火球在他身上炸開，把旁邊的隊友一起捲了進去。`,'good');
    for(const x of aliveF().filter(x=>FT(x).fac==='acru')){const dd=applyDmg(x,6,['fire'],null,true);out(`${x.n}被爆炸波及。−${dd}，剩 ${Math.max(0,x.hp)}。`,'good',true)}
    for(const x of G.fight.foes)if(x.hp<=0&&!x.dead)await kill(x,p)}
  const sp=FT(f).splash||(affIs(f,'carrier')?6:0);
  if(sp&&melee&&p&&!f.nosplash){addInf(p,sp);out(`牠的身體在${MP()?nm(p)+'的':'你的'}面前爆開，腥臭的液體噴得滿臉都是。感染 +${sp}。`,'dmg')}
  push();draw()}
function bashW(w){return {n:w.n+'（敲擊）',hands:w.hands,dt:['blunt'],st:['STR'],hit:-1,dd:[1,2],ds:'STR',kind:'melee',bash:1,sk:[]}}
// 防守動作：格擋（近戰傷害減半、防禦 +2；長柄再減 1）、掩蔽（遠程防禦 +5、傷害減半，對近戰無效）。盲目的敵人無視防守動作
function stanceOf(t,f,mv){const o={def:0,half:0,cut:0,txt:'',miss:''};const s=t.stance;if(!s||(f&&affIs(f,'blind')))return o;const rng=!!(mv&&mv.rng);
  if(s==='block'&&!rng&&!(mv&&mv.flame)){o.def=2;o.half=1;o.cut=handW(t,'R').w.pole||handW(t,'L').w.pole?1:0;o.txt='格擋住了一大半。';o.miss='架開了這一下。'}
  else if(s==='cover'&&rng){o.def=5;o.half=1;o.txt='掩體擋掉了一大半。';o.miss='縮在掩體後面，打在掩體上。'}
  return o}
// 雙持：左右手各拿一把單手武器
function canDual(p){const R=handW(p,'R'),L=handW(p,'L');return !!(R.g&&L.g&&R.g.u!==L.g.u&&R.w.hands===1&&L.w.hands===1)}
// 這隻手現在實際能用的攻擊方式
function handAtk(p,h){const {g,w}=handW(p,h);
  if(w.kind==='gun'&&g&&!g.mag)return {g,w:bashW(w),base:w,bash:1};
  if(w.kind==='ranged'&&!hasI(p,w.ammo))return {g,w:bashW(w),base:w,bash:1};
  return {g,w,base:w}}
const isBow=w=>w.kind==='ranged'&&(w.ammo==='arrow'||w.ammo==='bolt');
// 角色技能能不能配這把武器
function cskOk(C,A){const w=A.w;if(!C.need)return true;if(C.need==='melee')return w.kind==='melee';if(C.need==='gun')return A.base.kind==='gun'&&!A.bash;if(C.need==='bow')return isBow(w)&&!A.bash;if(C.need==='blade')return !!w.blade;return false}
/* v0.30.1 等級命中：每 2 級 +1（Lv2 +1、Lv4 +2…Lv10 +5），傷害不隨等級 */
const lvHit=p=>Math.floor((p.lv||1)/2);
function hitBonus(p,h,w,sk){
  const S=sk?SKILL[sk]:{};let b=(w.hit||0)+(S.hit||0)+lvHit(p);
  if(p.dual)b-=1;else if(h==='L'&&w.hands===1&&!tr(p,'blade'))b-=2;
  if(G.fight&&G.fight.first)b+=2;
  if(p.combo)b+=2;
  if(p.dazed)b-=3;
  if(p.held)b-=2;
  if(w.heavy&&p.st.STR<=w.heavy)b-=2;
  if(isBow(w)&&tr(p,'archer'))b+=2;
  if(w.kind!=='melee'&&fstg(p)>=1)b-=1;
  b+=woundAttackPenalty(p,w);
  if(w.kind==='gun'){if(p.kind==='liao')b+=2;if(tr(p,'gunner'))b+=1;if(p.brace)b+=2;if(p.aimed)b+=p.aimed}
  return b}
// 傷害＝武器傷害骰＋（該能力÷2）＋技能加成；v0.30.1 起等級不加傷害；dmgOf 回傳固定加值
const ddTxt=(p,w,sk)=>{const [n,s]=(sk&&SKILL[sk]&&SKILL[sk].dd)||w.dd||[1,2],b=dmgOf(p,w,sk);return `${n}d${s}${b?(b>0?'+':'−')+Math.abs(b):''}`};
function rollDmg(p,w,sk){const [n,s]=(sk&&SKILL[sk]&&SKILL[sk].dd)||w.dd||[1,2];const rs=[];for(let i=0;i<n;i++)rs.push(rnd(1,s));const r=rs.reduce((a,b)=>a+b,0);return {r,rs,d:Math.max(1,r+dmgOf(p,w,sk))}}
/* v0.31.2 玩家的傷害也跳骰子（主人 2026-11-18 02:29）：骰出 ＋ 加值（能力÷2 等）＝ 總和，爆擊 ×2；抗性、弱點、護甲另外算，實際扣多少看敵人卡浮字 */
function dmgOf(p,w,sk){const S=sk?SKILL[sk]:{};let d=(w===WEAP.fist&&tr(p,'boxer')?2:0)+(w.ds?Math.floor(Math.max(0,statMod(p,w.ds))/2):0)+(S.dmg||0)-(p.dual?1:0);if(w.blade&&tr(p,'blade'))d+=1;if(isBow(w)&&tr(p,'archer'))d+=1;if(w.kind==='gun'&&p.kind==='liao')d+=1;return d}/* v0.30.0 固定加值不再保底 1（可以是 0 或負數），最後的傷害在 rollDmg 保底 1 */
/* v0.24.3 打倒的那一下用不同的文字（原本會先寫「頭又慢慢轉了回來」再寫倒下）；KBTXT 是打倒人類敵人（劫匪、滅菌部隊）的那一下，用「他」（v0.25.1 起劫匪也是直接死亡，不會逃走） */
const KILLTXT={blunt:['這一下砸碎了牠的頭骨，悶響在四周迴盪。','正中太陽穴，牠的頭猛地歪向一邊，眼睛失去了焦點。','一記重擊轟在牠的下顎上，牠整個人往後仰。'],slash:['刀刃深深劃開牠的脖子，血一下子噴了出來。','砍進肩頸之間，卡在骨頭上。牠的手垂了下來。'],pierce:['刺進胸口，正中要害。','尖端從肋骨的縫隙直直鑽進去，牠全身一僵。'],ballistic:['子彈打進牠的胸口正中央，牠整個人往後一頓。','子彈打穿牠的頸部，血霧噴在後面的牆上。'],fire:['火舌捲上牠的全身，牠發出一聲嘶啞的叫聲。']};
const KBTXT={blunt:['這一下正中他的太陽穴，他的頭猛地一偏，整個人軟了下去。','一記重擊砸在他的後腦，他往前撲倒在地上。'],slash:['刀刃劃開他的脖子，血一下子噴了出來。','砍進他的肩頸之間，他的手垂了下來。'],pierce:['刺進他的胸口，正中要害。','尖端從肋骨的縫隙鑽進去，他全身一僵。'],ballistic:['子彈打進他的胸口正中央，他整個人往後一頓。','子彈打穿他的頸部，他捂著脖子倒了下去。'],fire:['火舌捲上他的全身，他慘叫著倒在地上，很快就沒了聲音。']};
const HITTXT={blunt:['一下砸在牠的顴骨上，骨頭碎裂的聲音清清楚楚。','打中牠的太陽穴，牠的頭歪向一邊，又慢慢轉了回來。','一記重擊轟在牠的下顎上。'],slash:['刀刃劃開牠的脖子側面，血噴得滿手都是。','砍進牠的肩膀，卡在骨頭上，用力才拔出來。'],pierce:['刺進牠的腹部，再用力拔出來。','尖端從肋骨的縫隙鑽了進去。'],ballistic:['子彈打進牠的胸口。牠晃了一下，又繼續往前。','子彈打穿牠的肩膀，血噴在後面的牆上。'],fire:['火舌捲上牠的身體，焦臭味瞬間填滿走廊。']};
// 回傳 true 代表用掉了回合
async function attack(p,h,sk,ti,counter,csk){
  const F=G.fight;const A=handAtk(p,h);let {g,w}=A;const base=A.base;
  if(A.bash)sk=null;
  const C=csk&&CSKILL[csk]&&CSKILL[csk].atk?CSKILL[csk]:null;if(csk&&(!C||!skLeft(p,csk)||!cskOk(C,A)))return false;if(C)sk=null;
  if(base.kind==='gun'&&g.jam&&!A.bash){out('槍還卡著，得先排除卡彈。','sys');return false}
  if(base.kind==='ranged'&&base.cock&&!g.cocked&&!A.bash){out('還沒上弦。','sys');return false}
  const S=sk?SKILL[sk]:null;if(sk&&!w.sk.includes(sk))return false;
  // v0.30.0：多段攻擊選之前先確認彈藥夠全部段數（不會打到一半才說沒子彈）
  {const n0=C&&C.shots||S&&S.shots||1;if(n0>1&&!A.bash){if(base.kind==='gun'&&(g.mag||0)<n0){out(`彈匣裡的子彈不夠開 ${n0} 槍。`,'sys');return false}
    if(base.kind==='ranged'&&(p.items[w.ammo]||0)<n0){out(`身上的${ITEMS[w.ammo]?ITEMS[w.ammo].n:'彈藥'}不夠射 ${n0} 次。`,'sys');return false}}}
  if(S&&S.per==='fight'){p.skUsed=p.skUsed||{};if((p.skUsed[sk]||0)>=(S.uses||1)){out(`${S.n}這場戰鬥已經用完了。`,'sys');return false}p.skUsed[sk]=(p.skUsed[sk]||0)+1}
  const wdt=S&&S.dt||w.dt;
  if(C)skUse(p,csk);
  if(S&&S.prep){woundUse(p,['head']);p.aimed=5;out(`${nm(p)}把呼吸放慢，準星壓在牠的額頭上。下一槍命中 +5。`,'sys');return true}
  if(!p.dual)woundUse(p,['arm','torso'],w.heavy?2:1);
  const shots=C&&C.shots||S&&S.shots||1;const hb=hitBonus(p,h,w,sk)+(C&&C.hit||0);const melee=w.kind==='melee';
  const brace=w.kind==='gun'&&p.brace;if(brace)p.brace=0;
  const aimed=p.aimed;if(w.kind==='gun')p.aimed=0;
  F.first=false;p.combo=0;
  if(S)out(`${nm(p)}：<b>${S.n}</b>`,'act',true);
  if(S&&S.dar)out(`${esc(p.name)}：「……『箱中靈』……拜託你了……」`,'sys',true);
  if(!S&&!C&&!counter&&g&&g.id==='darcase'&&(!p.darSaid||RNG()<.25)){p.darSaid=1;out(`${esc(p.name)}：「……安息吧……無辜的靈魂……」`,'sys',true)}
  if(C)out(`${nm(p)}：<b>${C.n}</b>`,'act',true);
  if(w.kind==='gun'){addAlarm((w.noise||2)+(G.lv==='B'?2:0)+(S&&S.noise||0),p);F.noise=p.pid;for(const x of aliveF())if(FT(x).hear)x.heard=p.pid}
  const st=bestSt(p,w.st);const sm=statMod(p,st);
  const spread=(S&&S.all)||w.kind==='spray';
  let t=F.foes[ti];
  if((t&&!t.dead&&t.hp>0||aliveF().length)&&!(w.kind==='gun'&&!g.mag)&&!(w.kind==='ranged'&&!hasI(p,w.ammo)))beginBattleBgmOnce();
  /* 槍擊（v0.48.0）：槍械連射只擲一次骰面板、合併成一行紀錄；每一發的命中與傷害仍照原規則分開判定（骰值事先依序擲好）。 */
  const gunBurst=w.kind==='gun'&&shots>1&&!spread&&!A.bash&&g&&GUN_VFX_CFG[g.id];let preR=null;
  if(gunBurst){preR=[];for(let i=0;i<shots;i++)preR.push(r2());
    const t0=(!t||t.dead||t.hp<=0)?aliveF()[0]:t;
    if(t0){const def=fDef(t0,true),pm=sm+hb;let pr=!!t0.prone;
      const J=preR.map(R=>{const tot=R.s+pm,j=judge(R,tot,def),hit=j==='crit'||(j!=='fumble'&&(pr||tot>=def));if(hit)pr=false;return {R,tot,j,hit}});
      const jwJ=x=>x.j==='crit'?'爆擊':x.j==='fumble'?'大失敗':x.hit?'命中':'落空',nH=J.filter(x=>x.hit).length,anyC=J.some(x=>x.j==='crit');
      await dice({label:`${counter?'反擊・':''}${w.n}（${shots} 連發）　→　${t0.n}`,sub:`${STN[st]}　d20 ${sgn(pm)}`,
        dice:J.map((x,i)=>({sides:20,val:x.R.a,cap:`第${i+1}發`})),
        result:`<span class="${nH?'s':'f'}">${nH?`命中 ${nH}／${shots}${anyC?'・爆擊':''}`:'落空'}</span>${J.map((x,i)=>`<small class="ln">第${i+1}發　${x.R.a} ${sgS(pm)} = ${x.tot}　${jwJ(x)}</small>`).join('')}`,cls:anyC?'crit':nH?'ok':'ng'});
      out(`擲骰｜${MP()?esc(p.name)+' ':''}${w.n}（${shots} 連發） ${J.map((x,i)=>`第${i+1}發 d20(<b>${x.R.a}</b>)${pm>=0?'+':'−'}${Math.abs(pm)}＝<b>${x.tot}</b> <span class="${x.hit?'s':'f'}">${jwJ(x)}</span>`).join('；')}`,'roll',true)}}
  for(let s=0;s<shots;s++){
    if(!t||t.dead||t.hp<=0)t=aliveF()[0];if(!t)break;
    if(w.kind==='gun'&&!g.mag){snd('dryfire',1,350);out('扳機扣下去，只剩空響。彈匣空了。','sys');break}
    if(w.kind==='ranged'&&!hasI(p,w.ammo))break;
    const targets=spread?aliveF():[t];
    const rgA=w.kind!=='melee';
    // v0.30.0（主人 2026-11-17）：橫掃、噴火器對每個目標各擲一次命中，各自算爆擊、大失敗（脫手最多一次）
    const lines=targets.map(x=>{const R=preR?preR[s]:r2(),tot=R.s+sm+hb,j=judge(R,tot,fDef(x,rgA));return {x,R,tot,crit:j==='crit',fum:j==='fumble',hit:j==='crit'||(j!=='fumble'&&(!!x.prone||tot>=fDef(x,rgA)))}});
    const anyH=lines.some(l=>l.hit),fum=lines.some(l=>l.fum),anyC=lines.some(l=>l.crit),L0=lines[0],nH=lines.filter(l=>l.hit).length;
    const jw=l=>l.crit?'爆擊':l.fum?'大失敗':l.hit?'命中':'落空',multi=lines.length>1;
    for(const l of lines)if(!l.hit)l.x.mc=(l.x.mc||0)+1; // v0.30.0 敵人卡浮字：未命中
    if(!preR){await dice({label:`${counter?'反擊・':''}${w.n}${shots>1?`（${s+1}／${shots}）`:''}　→　${spread?'所有敵人':t.n}`,sub:`${STN[st]}　d20 ${sgn(sm+hb)}`,
      dice:multi?lines.map(l=>({sides:20,val:l.R.a,cap:l.x.n})):pairDice(L0.R,MP()?esc(p.name):''),
      result:multi?`<span class="${anyH?'s':'f'}">${nH?`命中 ${nH}／${lines.length}${anyC?'・爆擊':''}`:fum?'大失敗':'落空'}</span>${lines.map(l=>`<small class="ln">${l.x.n}　${l.R.a} ${sgS(sm+hb)} = ${l.tot}　${jw(l)}</small>`).join('')}`:`${eqS(L0.R.a,sm+hb,L0.tot)}<span class="${anyH?'s':'f'}">${jw(L0)}</span>`,cls:anyC?'crit':(!anyH&&fum)?'fumble':anyH?'ok':'ng'});
    out(`擲骰｜${MP()?esc(p.name)+' ':''}${w.n} ${lines.map(l=>`${multi?l.x.n+' ':''}d20(<b>${l.R.a}</b>)${sm+hb>=0?'+':'−'}${Math.abs(sm+hb)}＝<b>${l.tot}</b>　<span class="${l.hit?'s':'f'}">${jw(l)}</span>`).join('；')}`,'roll',true)}
    const useGunVfx=w.kind==='gun'&&g&&GUN_VFX_CFG[g.id]&&!A.bash;
    if(w.kind==='gun'){g.mag--;if(gasZone()){await explode();if(G.over||!G.fight)return true}
      if(!useGunVfx){const ms=snd(w.snd,1,1600);await wait(Math.min(ms||300,420));if(w.cs)ZC_ASSET_LOADER.later(()=>snd('casing',.5),300);if(w.cy)ZC_ASSET_LOADER.later(()=>snd(w.cy,.55),w.cyt||650)}
      else if(!anyH){await gunAttack(t,w,{id:g.id,miss:1,shot:s,shots});if(G.over||!G.fight)return true}}
    else if(w.kind==='ranged'){takeI(p,w.ammo);if(isBow(w)){if(!anyH)await arrowAttack(t,w.ammo==='bolt'?'crossbow':'bow',false)}else snd('whoosh');if(w.cock)g.cocked=0}
    else if(w.kind==='spray'){g.dur--;snd('mimpact',.6,900)}
    if(fum&&!anyH){
      if(w.kind==='gun'){if(!w.nojam&&!(p.jamGuard>0)&&!(tr(p,'gunner')&&RNG()<.5)){g.jam=1;out('槍響之後，滑套卡在半途。卡彈了。','dmg')}else out('擊錘落下，只聽到一聲空響。是啞彈。','sys')}
      else if(melee&&g&&!w.bash&&RNG()<.3){const far=RNG()<.4;g.drop=far?'far':'feet';if(p.hand.R===g.u)p.hand.R=null;if(p.hand.L===g.u)p.hand.L=null;snd('fumble');
        out(far?`${nm(p)}的${w.n}脫手飛了出去，撞在走廊另一頭。只能等打完再去撿。`:`${nm(p)}的${w.n}從${h==='L'?'左手':'右手'}滑了出去，掉在腳邊。`,'dmg')}
      else{if(!isBow(w))snd('miss');out('揮空了，整個人被自己的力道帶得失去平衡。','sys')}
      if(g&&g.dur!=null&&melee)g.dur-=2;
    }else{
      let anyHit=false;
      for(const L of lines){const x=L.x,crit=L.crit;if(!L.hit){continue}anyHit=true;x.prone=0;
        if(sk==='shove'){snd('fist',.7,900);x.weak=4;out(`一把把${x.n}推開，牠撞上牆，晃了好一下。牠的下一次攻擊 −4。`,'good');continue}
        if(melee&&affIs(x,'spiked')){hurtP(p,1,'骨刺扎進手裡：')}
        const RD=rollDmg(p,w,sk);let d=RD.d+(C&&C.dmg||0)+(brace?2:0);if(crit)d*=2;
        out(`擲骰｜${esc(p.name)}・${w.n}　→　${x.n}　傷害 ${ddTxt(p,w,sk)}(<b>${RD.r}</b>)${C&&C.dmg?'+'+C.dmg:''}${brace?'+2':''}${crit?'×2':''}＝<b>${d}</b>`,'roll',true);
        const headHit=headshotHit(w,aimed,crit,s,spread,x,t);
        if(headHit&&!useGunVfx)snd('headshot',.6,900);
        const lethal=x.hp-applyDmg(x,d,wdt,p,'peek',(S&&sk==='pierce')||w.ap)<=0,humK=FT(x).human;
        const TX=lethal?(humK?KBTXT:KILLTXT):HITTXT;
        out(headHit?`子彈正中${x.n}的額頭。`:pick(TX[wdt[0]]||TX.blunt)+(crit?'抓準了破綻，這一下特別重。':''),'');
        const dd=applyDmg(x,d,wdt,p,false,(S&&sk==='pierce')||w.ap);
        if(isBow(w))await arrowAttack(x,w.ammo==='bolt'?'crossbow':'bow');else if(x.lastDt==='blunt')await bluntAttack(x);else if(useGunVfx)await gunAttack(x,w,{id:g.id,head:headHit,shot:s,shots});else if(melee){if(x.lastDt==='slash')await slashAttack(x);else if(x.lastDt==='pierce')await pierceAttack(x);else snd('knife',.9,900)}
        if(melee&&FT(x).human){x.contact=1;if(x.type==='oldhunter')x.hcov=0;if(x.charge&&['collector','oldhunter','quickdraw','arsonist'].includes(x.type)){x.charge=null;out(x.type==='arsonist'?`${x.n}被貼身打中，點著的瓶子摔在地上燒成一灘，這一瓶廢了。`:`${x.n}被貼身打中，瞄準被打斷了。`,'good',true)}}
        if(sk==='scatter'){const o=aliveF().find(y=>y!==x);if(o){applyDmg(o,Math.ceil(d/2),wdt,p,true);out(`散開的彈丸也打中了${o.n}。`,'good',true);if(o.hp<=0)await kill(o,p)}}
        if(sk==='pierce'&&(w.kind==='gun'||w.kind==='ranged')){const o=aliveF().find(y=>y!==x);if(o){applyDmg(o,d,wdt,p,true,true);out(`貫穿過去，連後面的${o.n}也一起打中。`,'good',true);if(isBow(w))await arrowAttack(o,w.ammo==='bolt'?'crossbow':'bow',true,true);if(o.hp<=0)await kill(o,p)}}
        if(x.hp>0){
          if(sk==='throat'){giveBleed(x,2);out(`${x.n}的喉嚨被劃開，血大量湧出。`,'good',true)}
          else if(sk==='chop'||(wdt.includes('slash')&&RNG()<.3)){giveBleed(x,1);out(`${x.n}的傷口血流不止。`,'good',true)}
          if(['knock','down','hook'].includes(sk)){x.stun=1;out(`${x.n}${sk==='knock'?'被敲得眼神渙散':'被打倒在地'}，一時動不了。`,'good',true)}
          if(csk==='legsweep'){if(FT(x).big)out(`${x.n}太重了，腿掃上去像踢到柱子，動也不動。`,'bad',true);else{x.stun=1;x.prone=1;out(`${x.n}被掃倒在地，一時爬不起來。`,'good',true)}}
          if(csk==='vital'){x.bleed=Math.max(x.bleed,1);out(`箭頭扎進要害，${x.n}的血止不住。`,'good',true)}
          if(!x.legW&&(sk==='down'||sk==='hook'||(crit&&wdt[0]==='blunt'))){x.legW=1;out(`${x.n}的腿被打傷了，站都站不太穩。`,'good',true)}
          if(crit&&wdt[0]==='blunt'&&x.shell>0){x.shell--;out(`這一下把硬化組織敲裂了一層。硬化層剩 ${x.shell}。`,'good',true)}
          if(sk==='keep')x.weak=3;
          if(sk==='crush'){x.defDown=3;out(`${x.n}身上有什麼東西碎了。牠的防禦 −3，到牠下一次行動結束。`,'good',true)}
          if(wdt[0]==='blunt'&&!sk&&RNG()<.15){x.weak=2;out(`${x.n}被打得失去平衡。`,'good',true)}
        }
        if(spread&&melee&&g&&g.dur!=null)g.dur-=1;
        for(const q of G.players)if(q.held===x.id+1&&(q!==p||x.hp<=0)){releaseHold(q);out(`${x.n}被打中，鬆開了${nm(q)}。`,'good',true)}
        if(x.hp<=0)await kill(x,p,melee);if(x.hp<=0&&sk==='dbite')darBite(p);
      }
      if(anyHit){if(sk==='cleave'||sk==='swing')p.defPen=2;if(melee&&p.kind==='maggie')p.combo=1}
      else{if(w.kind!=='gun'&&!isBow(w))snd('miss');out(w.kind==='gun'?'子彈擦過牠的耳邊，打進後面的牆裡。':w.kind==='ranged'?'射偏了，釘在牆上。':'牠偏了一下頭，打了個空。','sys')}
      if(fum&&melee&&g&&!w.bash&&!g.drop&&RNG()<.3){const far=RNG()<.4;g.drop=far?'far':'feet';if(p.hand.R===g.u)p.hand.R=null;if(p.hand.L===g.u)p.hand.L=null;snd('fumble');
        out(far?`掃到一半，${nm(p)}的${w.n}脫手飛了出去，撞在走廊另一頭。只能等打完再去撿。`:`掃到一半，${nm(p)}的${w.n}從手裡滑了出去，掉在腳邊。`,'dmg')}
    }
    if(g&&g.dur!=null&&melee&&!w.bash)g.dur-=1+(S&&S.dur||0);
    if(g&&g.dur!=null&&g.dur<=0){out(`<b>${WEAP[g.id].n}</b>壞了。`,'dmg',true);rmGear(p,g.u);snd('fumble');break}
    if(g&&g.drop)break;
    push();draw();
  }
  if(!p.dual)await woundDeteriorate(p);
  return true;
}
function tactAvail(tid,p){const T=TACT[tid],F=G.fight;if(!F||F.tUsed[tid]||F.site!==tid)return false;
  if(T.lv&&!T.lv.includes(G.lv))return false;if(T.flag&&!G.flags[T.flag])return false;if(T.flagNot&&G.flags[T.flagNot])return false;
  if(T.foes&&!aliveF().some(f=>T.foes.includes(f.type)))return false;if(T.aff&&!aliveF().some(f=>affIs(f,T.aff)))return false;if(T.itemAny&&!T.itemAny.some(k=>hasI(p,k)))return false;return true}
async function tactic(p,tid,ti){
  const T=TACT[tid],F=G.fight;if(!tactAvail(tid,p))return false;
  if(T.item&&!itemReady(p,T.item)){out(hasI(p,T.item)?`要先把${ITEMS[T.item].n}裝在特殊欄位。`:`需要${ITEMS[T.item].n}。`,'sys');return false}
  let t=F.foes[ti];if(T.one&&(!t||t.dead||!T.foes.includes(t.type)))t=aliveF().find(f=>T.foes.includes(f.type));
  F.tUsed[tid]=1;out(`${nm(p)}：<b>${T.n}</b>`,'act',true);
  if(tid==='extmask')takeI(p,'extinguisher');
  if(T.itemAny){const k=T.itemAny.find(x=>hasI(p,x));if(k)takeI(p,k)}
  const dc=T.dc-(tid==='feed'?99:0);
  const c=tid==='feed'?{ok:true}:await check(p,T.st,dc,T.n);
  if(!c.ok){out(pick(['沒能成功。牠的注意力全轉到了這邊。','差了一點。時機不對。']),'bad');if(tid==='gas'){beginBattleBgmOnce();hurtP(p,4,'火焰回捲過來：')}await deathCheck();return true}
  if(tid==='trip'){beginBattleBgmOnce();t.prone=1;out(`${t.n}被絆倒在地，正掙扎著要爬起來。下一擊一定打得中。`,'good')}
  else if(tid==='door'){beginBattleBgmOnce();t.stun=1;snd('doorclose');out(`門板狠狠夾住${t.n}的手臂，牠卡在門縫裡動彈不得。`,'good')}
  else if(tid==='corner'){beginBattleBgmOnce();t.stun=1;applyDmg(t,3,['blunt'],p,true);out(`${t.n}撲了個空，一頭撞在牆上。`,'good');if(t.hp<=0)await kill(t,p)}
  else if(tid==='distance'){t.nosplash=1;t.away=1;out(`你們拉開距離。就算牠爆開，也噴不到任何人；牠下一次丟過來的囊泡也比較難打中。`,'good')}
  else if(tid==='seam'){beginBattleBgmOnce();t.shell=Math.max(0,(t.shell||0)-2);out(`你找到兩層硬化組織之間的縫，狠狠撬下去。一大片硬殼剝落。硬化層剩 ${t.shell}。`,'good')}
  else if(tid==='extmask'){beginBattleBgmOnce();t.dazzle=Math.max(t.dazzle||0,4);snd('ext');out(`乾粉灌進${t.n}張開的嘴裡，牠嗆得眼睛睜不開。牠的下一次攻擊命中 −4。`,'good')}
  else if(tid==='cart'){for(const f of aliveF())f.weak=5;snd('fumble');out('餐車翻倒，碗盤碎了一地，把走廊擋住了一半。','good')}
  else if(tid==='gas'){beginBattleBgmOnce();G.flags.gasoff=1;await sndW('mimpact',1,1500,.4);out('你把打火機丟向瓦斯外洩的爐台，往後撲倒。火球在牠們中間炸開。','good');for(const f of aliveF()){applyDmg(f,8,['fire'],p,true);f.burn=3}for(const f of G.fight.foes)if(f.hp<=0&&!f.dead)await kill(f,p)}
  else if(tid==='feed'){const h=aliveF().find(f=>affIs(f,'hungry'));if(h)h.weak=5;out(`你把吃的遠遠丟出去。${h?h.n:'飢餓的那隻'}一直回頭去看，心思全在那包東西上。牠的下一次攻擊 −5。`,'good')}
  else if(tid==='shock'){beginBattleBgmOnce();snd('mimpact',.8,1200);out('電閘拉下的瞬間，積水裡爆出一串藍白色的火花。','good');for(const f of aliveF()){applyDmg(f,6,['shock'],p,true);f.stun=1}for(const f of G.fight.foes)if(f.hp<=0&&!f.dead)await kill(f,p)}
  return true}
// 角色技能（不是攻擊的那些）；回傳 'free' 代表不用掉回合
async function charSkill(p,a,ti){const k=a.id,C=CSKILL[k],F=G.fight;if(!C||!skLeft(p,k)||C.atk||C.auto||k==='brew')return false;
  if(k==='aid'){const t=a.to?P(a.to):p;if(!t||t.dead||t.down||t.away||!teamHere(t))return false;skUse(p,k);const v=4+Math.floor(Math.max(0,statMod(p,'INT'))/2);await sndW('heal',1,1200,.7);t.bleed=0;t.hp=Math.min(t.max,t.hp+v);out(`${nm(p)}：<b>${C.n}</b>　${t===p?'':'替'+nm(t)}壓住傷口、綁緊止血。止血，生命 +${v}。`,'good');return true}
  if(k==='guardian'){const t=P(a.to);if(!t||t===p||t.dead||t.down||!teamHere(t))return false;p.covering=t.pid;p.stance='block';out(`${nm(p)}：<b>${C.n}</b>　擋到${nm(t)}前面。到${MP()?nm(p):'你'}下次行動前，打向${nm(t)}的攻擊都會改打${MP()?nm(p):'你'}。`,'sys');return true}
  if(k==='grit'){if(p.hp>=p.max){out('生命是滿的，不需要。','sys');return false}skUse(p,k);const v=Math.min(4,2+Math.floor(Math.max(0,statMod(p,'CON'))/2));p.hp=Math.min(p.max,p.hp+v);out(`${nm(p)}：<b>${C.n}</b>　咬緊牙關，硬撐著站穩。生命 +${v}。`,'good');return 'free'}
  if(k==='patch'){const g=['R','L'].map(h=>handW(p,h).g).find(g=>g&&g.dur!=null&&g.dur<WEAP[g.id].dur);if(!g){out('手上沒有需要修補的武器。','sys');return false}skUse(p,k);g.dur=Math.min(WEAP[g.id].dur,g.dur+5);out(`${nm(p)}：<b>${C.n}</b>　用膠帶和布條把${WEAP[g.id].n}纏緊。耐久 ${g.dur}／${WEAP[g.id].dur}。`,'sys');return 'free'}
  if(k==='awe'){const f=F.foes[ti];if(!f||f.dead)return false;skUse(p,k);out(`${nm(p)}：<b>${C.n}</b>`,'act',true);
    if(numbF(f)){out(`${nm(p)}對著${f.n}大吼，${pn(f)}的眼神連動都沒動一下。`,'bad');return true}
    const c=await check(p,'CHA',13,'震懾');if(c.ok){f.stun=1;out(`${nm(p)}猛地往前一步大吼。${f.n}愣住了，下一次沒能行動。`,'good')}else out(`${f.n}只停了半秒，又繼續逼近。`,'dmg');return true}
  if(k==='soothe'){const t=P(a.to);if(!t||t.dead||t.down||!teamHere(t))return false;return await soothe(p,t)}
  return false}
async function soothe(p,t){if(!teamHere(p)||!skLeft(p,'soothe')||!t||t.dead||t.down||t===p||!teamHere(t))return false;skUse(p,'soothe');
  const was=t.mad;if(was){t.mad=0;setFear(t,75)}else relax(t,22,true);
  out(`${nm(p)}：<b>冷靜下來</b>　${was?`按住${nm(t)}的肩膀，一直叫他的名字，直到笑聲停下來。${nm(t)}恢復了意識，`:`陪${nm(t)}慢慢把呼吸放緩。`}${nm(t)}現在「${fstgN(t)}」。`,'good');return true}
// 臨時調配：外用酒精、威士忌或燃料做成燃燒瓶（每區域一次）
function brew(p){if(!skLeft(p,'brew')||G.fight)return false;const k=['fuel','alcohol','whiskey'].find(x=>hasI(p,x));if(!k){msgTo(p,'需要外用酒精、威士忌或燃料。');return false}
  skUse(p,'brew');takeI(p,k);addIForce(p,'molotov',1);snd('rummage',.6,1000);out(`${MP()?nm(p):'你'}：<b>臨時調配</b>　把${ITEMS[k].n}灌進瓶子裡、塞上布條。做好一個燃燒瓶。`,'good');return true}
async function fightAct(pid,a){
  if(a.a==='dodge')return; // 拒絕舊客戶端指令，不提交或消耗行動
  const F=G.fight;if(!F||G.over||!F.group||F.resolving||!F.group.includes(pid))return;
  const p=P(pid);if(!p||p.dead||p.down||!teamHere(p))return;
  if(F.sneak&&(F.sneak!==1||pid!==F.sneakBy))return;/* v0.66.0 我方先制：只收執行者的指令 */
  if(a.a==='counter'||a.a==='brace'||(a.a==='csk'&&CSKILL[a.id]&&CSKILL[a.id].free)){await execAct(p,a);push();draw();return}
  F.pend[pid]=a;push();draw();
  if(F.group.every(x=>F.pend[x]||!able().some(q=>q.pid===x)))await resolveGroup();
}
async function resolveGroup(){
  const F=G.fight;if(!F||!F.group)return;if(F.sneak){await sneakRun();return}stopCd();F.resolving=1;
  for(let i=F.gStart;i<F.gEnd;i++){
    if(!G.fight||G.over)return;
    const o=F.order[i];const p=P(o.id);if(!F.group.includes(o.id)||!p||p.dead||p.down||p.away||!teamHere(p))continue;
    F.turn=i;F.cur=o.id;push();draw();
    let used=await execAct(p,F.pend[o.id]||{a:'atk',h:'R'});
    if(!G.fight||G.over)return;
    if(!used)await execAct(p,{a:'atk',h:'R'});
    if(!G.fight||G.over)return;
    if(!liveF().length){F.group=null;await endFight();return}
  }
  F.resolving=0;F.group=null;F.pend={};F.turn=F.gEnd-1;F.cur=null;push();
  await nextTurn();if(G.over)return;await advance();
}
// 執行一個行動；回傳 true 代表用掉了回合
async function execAct(p,a){
  const F=G.fight;if(!F||!p||p.dead||p.down||p.away||!teamHere(p))return false;let used=true;const pid=p.pid;
  if(fstg(p)===3&&/^(atk|csk|tact|use|flee|kick|molotov|reload|revive|soothe|subdue|calm|unjam)$/.test(a.a)&&RNG()<.15){out(`${nm(p)}${pick(['僵在原地，手抖得握不住武器。','腦袋一片空白，整整愣了好幾秒。','盯著眼前的東西，忘了自己要做什麼。'])}<b>（崩潰邊緣：失去這一回合）</b>`,'bad');return true}
  const ti=a.t!=null&&F.foes[a.t]&&!F.foes[a.t].dead&&!F.foes[a.t].hid?a.t:(aliveF()[0]||{}).id;
  if(a.a==='atk'){used=await attack(p,a.h==='L'?'L':'R',a.sk||null,ti,false,a.csk||null)}
  else if(a.a==='csk'){used=await charSkill(p,a,ti);if(used==='free')return false}
  else if(a.a==='tact'){used=await tactic(p,a.id,ti)}
  else if(a.a==='reload'){const {g,w}=handW(p,a.h);if(!g||w.kind!=='gun')return false;const n=Math.min(w.mag-g.mag,p.items[w.ammo]||0,w.load||99);if(!n){out('沒有可以裝的子彈。','sys');used=false}else{g.mag+=n;takeI(p,w.ammo,n);if(w.bo)await sndW(w.bo,1,800,.55);if(w.ej)await sndW(w.ej,1,2000,.6);if(w.rlEach){for(let i=0;i<n;i++)await sndW(w.rl,1,800,.7)}else await sndW(w.rl,1,1600,.6);if(w.bc)await sndW(w.bc,1,800,.55);out(`${nm(p)}裝填了 ${n} 發。`,'sys')}}
  else if(a.a==='unjam'){const {g,w}=handW(p,a.h);if(!g||!g.jam)return false;g.jam=0;await sndW(w.uj||'berettaReload',.7,1200,.5);out(`${nm(p)}${w.uj==='sgpump'?'拉動泵動套筒，把卡住的彈殼退出來。':w.bo?'折開槍管，把卡住的彈殼退出來。':'拉動滑套，把卡住的彈殼退出來。'}`,'sys')}
  else if(a.a==='cock'){const {g,w}=handW(p,a.h);if(!g||!w.cock||g.cocked)return false;g.cocked=1;await sndW('revolverCock',.7,900,.5);out(`${nm(p)}踩住弩身，用力把弦拉上。`,'sys')}
  else if(a.a==='pickup'){const g=gearOf(p,a.u);if(!g||g.drop!=='feet')return false;const before=handSnapshot(p);g.drop=null;autoEquip(p,g);if(p.hand.R!==g.u&&p.hand.L!==g.u)equip(p,g.u,'R');snd('pickup',.6);out(`${nm(p)}彎腰撿起${WEAP[g.id].n}。`,'sys');reportHands(p,before)}
  else if(a.a==='kick'){const t=P(a.to);const g=t&&gearOf(t,a.u);if(!g||g.drop!=='feet')return false;const before=handSnapshot(t);g.drop=null;autoEquip(t,g);if(t.hand.R!==g.u&&t.hand.L!==g.u)equip(t,g.u,'R');out(`${nm(p)}把${WEAP[g.id].n}踢回${nm(t)}的腳邊，${nm(t)}一把抄起來。`,'sys');reportHands(t,before)}
  else if(a.a==='counter'){if(p.kind!=='maggie'||p.actUsed)return false;p.actUsed=1;p.counter=1;out(`${nm(p)}放低重心，盯著牠們的肩膀。下一次被攻擊時，有七成機會閃開並反擊。`,'sys');used=false}
  else if(a.a==='brace'){if(p.kind!=='liao'||p.actUsed)return false;p.actUsed=1;p.brace=1;out(`${nm(p)}把槍架穩，呼吸放慢。下一槍命中 +2、傷害 +2。`,'sys');used=false}
  else if(a.a==='molotov'){if(!hasI(p,'molotov'))return false;if(!hasI(p,'lighter')){out(`${MP()?nm(p)+'身上':'身上'}沒有打火機，點不著燃燒瓶。`,'sys');return false}
    beginBattleBgmOnce();takeI(p,'molotov');snd('mthrow');await wait(450);snd('mimpact',1,1500);
    if(gasZone()){await explode()}
    if(G.fight){out('瓶子在牠們腳邊炸開，火舌一下竄了上來。','good');const d=await dmgRoll([[2,6]],0,'燃燒瓶');for(const f of aliveF()){applyDmg(f,d,['fire'],p,true);f.burn=3}for(const f of G.fight.foes)if(f.hp<=0&&!f.dead)await kill(f,p)}}
  else if(a.a==='ext'){p.tlUsed=p.tlUsed||{};if(!toolOn(p,'extinguisher')||p.tlUsed.ext)return false;p.tlUsed.ext=1;takeI(p,'extinguisher');snd('ext');for(const f of aliveF())f.dazzle=Math.max(f.dazzle||0,2);out(`${MP()?nm(p)+'拔掉插銷':'你拔掉插銷'}，對著前面掃了一圈。乾粉噴成一大片白霧，牠們全都嗆得睜不開眼。所有敵人下一次攻擊命中 −2。`,'good')}
  else if(a.a==='flash'){p.tlUsed=p.tlUsed||{};if(!toolOn(p,'flashlight')||p.tlUsed.flash)return false;const t=F.foes[ti];if(!t)return false;p.tlUsed.flash=1;snd('click',.6);t.dazzle=Math.max(t.dazzle||0,4);out(`${MP()?nm(p):'你'}把手電筒對準${t.n}的眼睛，一按到底。強光打在${pn(t)}臉上，${pn(t)}抬手擋著，什麼也看不清。下一次攻擊命中 −4。`,'good')}
  else if(a.a==='flee'){
    if(F.noflee){out('懸在外牆上，無處可逃。','sys');return false}
    const route=a.csk==='evacroute',rt=a.csk==='retreat';
    if(a.csk&&(!['evacroute','retreat'].includes(a.csk)||!skLeft(p,a.csk)))return false;
    const held=route?G.players.filter(q=>!q.dead&&!q.away&&teamHere(q)&&q.held):(p.held?[p]:[]);
    if(held.length){out(`${held.map(nm).join('、')}被抓住了，現在跑不掉。`,'sys');return false}
    if(a.csk){skUse(p,a.csk);out(`${nm(p)}：<b>${CSKILL[a.csk].n}</b>`,'act',true)}
    const bonus=route?0:(rt?5:0)+(tr(p,'legs')?4:0)+(aliveF().every(f=>affIs(f,'lame')||f.legW)?4:0);
    const c=await check(p,route?'CHA':'AGI',12,route?'撤離路線':'逃跑',bonus);
    if(c.ok){
      woundUse(p,['leg','torso'],2);
      if(route){out(`${nm(p)}指出一條撤離路線，大家趁著空隙一起退了出去，連站不起來的隊友也被帶到安全處。`,'good');await finishEvacuation(p,true)}
      else{evacuatePlayer(p);out(`${nm(p)}甩開了追來的敵人，先退到安全區等待。還沒逃出去的人仍留在戰場。`,'good');
        if(!ctl().length)await finishEvacuation(p,false)}
      return true;
    }
    out(route?'敵人堵住了撤離的空隙，全隊只好留在原地。這場戰鬥已無法再使用你的撤離路線。':'想跑，但敵人擋住了去路。你仍留在戰場，之後的行動可以再試。','dmg')}
  else if(a.a==='free'){if(!p.held)return false;releaseHold(p);out(`${nm(p)}用力一扭，掙脫了。`,'good')}
  else if(a.a==='pat'){if(!(p.burn>0))return false;p.burn=0;snd('whoosh');out(`${nm(p)}在地上打滾，拍熄了身上的火。`,'good')}
  else if(a.a==='guard'||a.a==='block'){p.stance='block';out(`${nm(p)}舉起手上的東西擋在身前，準備硬接下一擊。`,'sys')}
  else if(a.a==='cover'){if(F.nocover){out('這裡沒有可以躲的地方。','sys');return false}p.stance='cover';out(`${nm(p)}縮到掩體後面，只露出半張臉。`,'sys')}
  else if(a.a==='spot'){const h=G.fight.foes.find(f=>f.hid&&f.hp>0&&!f.dead);if(!h)return false;const c=await check(p,'PER',12,'搜尋');
    if(c.ok&&FT(h).lurk){snd('step',.7);await revealLurk(h,()=>out(`${nm(p)}循著那陣窸窣聲看過去：一個四肢著地的東西貼在暗處，正盯著你們。<b>${h.n}</b>現在可以被攻擊了。`,'good'))}
    else if(c.ok){h.hid=0;snd('step',.7);out(`${nm(p)}盯著遠處那點反光，終於看清楚了：對面樓頂的水塔旁邊，有個披著披肩的人影趴在那裡。<b>${h.n}</b>現在可以被攻擊了。`,'good')}
    else out(FT(h).lurk?`${nm(p)}盯著暗處看了很久，只聽得到喘氣聲，看不出是從哪裡來的。`:`${nm(p)}掃過一扇扇窗戶和樓頂，還是找不到那點紅光是從哪裡來的。`,'sys')}
  else if(a.a==='dual'){if(!canDual(p))return false;p.dual=1;out(`${nm(p)}：<b>雙持攻擊</b>`,'act',true);try{await attack(p,'R',null,ti);if(G.fight&&!G.over&&aliveF().length&&canDual(p)){const t2=F.foes[ti]&&!F.foes[ti].dead?ti:(aliveF()[0]||{}).id;await attack(p,'L',null,t2)}}finally{p.dual=0}}
  else if(a.a==='calm'){const t=P(a.to);if(!t||!t.mad||t.dead||t.down||p.calmUsed)return false;p.calmUsed=1;const c=await check(p,'CHA',14,'安撫');if(c.ok){t.mad=0;setFear(t,75);out(`${nm(p)}抓住${nm(t)}的肩膀，一直叫他的名字。笑聲慢慢停了下來。${nm(t)}恢復了意識，但還在「${fstgN(t)}」。`,'good')}else out(`${nm(t)}一把推開${nm(p)}，又開始笑了。`,'dmg')}
  else if(a.a==='subdue'){const t=P(a.to);if(!t||!t.mad||t.dead||t.down)return false;used=await subdue(p,t)}
  else if(a.a==='use'){used=await useItem(p,a.k,a.to,a.part)}
  else if(a.a==='revive'){used=await revive(p,a.to,a.k)}
  else if(a.a==='equip'){if(!doEquip(p,a))return false;await sndW('equip',.8,900,.5)}
  else if(a.a==='tool'){if(!toolSet(p,a))return false;await sndW('equip',.8,900,.5)}
  else return false;
  if(used){p.dazed=0;if(a.a==='dual')woundUse(p,['arm','torso']);else if(['reload','unjam','cock','tact','molotov','ext','free','subdue'].includes(a.a))woundUse(p,['arm','torso'],a.a==='tact'?2:1);else if(a.a==='flee')woundUse(p,['leg','torso'],2);await woundDeteriorate(p)}
  return used;
}
function startTurnCd(){const ms=Math.round((G.opts.sec||20)*1500);G.cd={end:Date.now()+ms,ms};clearTimeout(cdT);cdT=setTimeout(cdExpire,ms)}
function autoTurn(){const F=G.fight;if(!F||!F.group||F.resolving)return;for(const x of F.group)if(!F.pend[x]){F.pend[x]={a:'atk',h:'R'};out(`${nm(P(x))}愣住了，身體自己動了起來。`,'sys',true)}run(resolveGroup)}
// 戰鬥結束：脫手的武器撿回來，背包滿了就留在地上
function recoverDrops(fled,players=G.players.filter(teamHere)){for(const p of players)for(const g of [...p.gear])if(g.drop){
  if(fled&&g.drop==='far'){rmGear(p,g.u);g.drop=null;toGround({g},`${nm(p)}逃跑時來不及撿回，武器留在原地`);continue}
  const before=handSnapshot(p);g.drop=null;autoEquip(p,g);if(used(p)>cap(p)){rmGear(p,g.u);toGround({g},`${nm(p)}撿回武器，但背包放不下`)}else out(`${nm(p)}把${WEAP[g.id].n}撿了回來，放在${gearPlace(p,g)}。`,'sys',true);reportHands(p,before,g.u)}}
// v0.35.0：只處理已撤離者的裝備；不讓安全區的人繼續掩護、受擊或取得戰鬥經驗。
function evacuatePlayer(p){const F=G.fight;if(!F||evacWaiting(p)||p.dead||p.leftBehind)return;
  recoverDrops(true,[p]);F.escaped=F.escaped||[];F.escaped.push(p.pid);p.evacWounds=1;if(p.down)p.evacCarry=1;
  p.stance=null;p.covering=0;p.aimed=0;p.shd=0;
  for(const q of G.players)if(q.covering===p.pid)q.covering=0;
  if(!p.down)loseSan(p,1,true);
}
async function finishEvacuation(actor,route){const F=G.fight;if(!F)return;
  stopCd();
  if(route){for(const p of G.players)if(!p.dead&&!p.leftBehind)evacuatePlayer(p)}
  else for(const p of G.players)if(!p.dead&&!evacWaiting(p)&&!p.leftBehind&&(p.down||p.mad)){
    p.leftBehind=G.lv;p.evacWounds=1;p.held=0;p.covering=0;p.stance=null;
    out(`${nm(p)}還留在原處。撤離的人引開了敵人；等隊伍離開這個區域，才有機會逃出來會合。`,'bad',true);
  }
  if(G.winR&&G.winR.r&&G.winR.r.questDone)finishCodexQuest(G,G.winR.r.questDone,'已中止');
  G.fight=null;restoreExploreBgm();G.winR=null;PEND=null;FTAB=null;snd('doorclose');const stgId=G.over?null:stgOpen('end','explore',{t:'撤離的人在安全處會合。'});
  // v0.55.0：最後一波（或還在路上的那一波）時逃走，警戒清成 0
  {const big=G.alarmFt===2||(F.reinf&&!F.reinf.in);G.alarmFt=0;if(big){alarmClear();out('你們甩掉了循聲而來的東西。這一帶暫時安靜下來。警戒 0／10','rule',true)}else addAlarm(1,actor)}out('撤離的人在安全處會合。傷勢與負面狀態仍在，需要自行修整。','sys',true);
  if(stgId){push();draw();await stgWait(stgId);stgClose(stgId)}
  const go=G.after;G.after=null;
  if(!go){G.phase='node';startCd();autoSave();push();draw();return}
  G.phase='busy';if(await groundWait(go))return;if(await alarmCheck(go))return;await enterNode(go);
}
function rejoinStranded(nextLv){for(const p of G.players){
  if(!p.leftBehind||p.leftBehind===nextLv||p.dead)continue;
  p.leftBehind=null;p.down=0;p.evacCarry=0;p.hp=1;p.evacWounds=1;
  out(`${nm(p)}趁敵人被引開，勉強逃了出來，在離開原區域後追上隊伍。身上的傷讓他幾乎站不住；負面狀態沒有解除，需要自行治療。`,'bad',true);
}}
async function endFight(){
  const F=G.fight;
  recoverDrops(false);
  for(const p of G.players){if(p.leftBehind)continue;p.aimed=0;p.held=0;if(!p.evacWounds){p.humus=0;p.burn=0}p.shd=0;if(p.jamGuard>0)p.jamGuard--}
  if(F&&F.foes.some(f=>f.hid&&f.hp>0&&!f.dead&&!FT(f).lurk))out('遠處那點紅光熄掉了。狙擊手換了位置，沒有再開槍。','sys');
  if(F&&F.foes.some(f=>f.hid&&f.hp>0&&!f.dead&&FT(f).lurk))out('暗處那陣窸窣聲遠去了。不管那是什麼，牠沒有追上來。','sys');
  G.fight=null;restoreExploreBgm();stopCd();const stgId=G.over?null:stgOpen('end','explore',{t:'四周安靜下來，只剩粗重的喘氣聲。'});out('四周安靜下來，只剩粗重的喘氣聲。','sys');if(F&&F.escaped&&F.escaped.length)out('先撤離的人確認四周安全，與打完戰鬥的隊友會合。傷勢沒有因此恢復。','sys',true);
  // 被警戒引來的那一場打完：這附近暫時沒有東西了，警戒歸零（不再連續引怪）
  // v0.24.0：被警戒引來的那一場打完。小波：警戒不降，這次升到 6 不再引第二波；強敵：警戒回到 3，這一帶標成已驚動
  // v0.55.0：最後一波打完，警戒清成 0
  if(G.alarmFt){const k=G.alarmFt;G.alarmFt=0;if(k===2){alarmClear();out('循聲而來的東西都解決了。這一帶暫時安靜下來。警戒 0／10','rule',true)}else out('找上門的東西解決了。可是聲音還在，附近的東西還在聽。','rule',true)}
  const raidLate=!!(F&&F.reinf&&!F.reinf.in);
  G.phase='busy';push();draw();
  if(stgId){await stgWait(stgId);stgClose(stgId)}/* v0.65.0 演完才給戰利品、開放後續選項 */
  if(F&&F.loot&&F.loot.length&&!G.over)foeLoot(F.loot);
  if(G.winR){const w=G.winR;G.winR=null;if(!G.over&&able().length){if(w.t)out(w.t,'good');await outcome(w,able()[0]);push();draw()}}
  const go=G.after;G.after=null;
  // 預告過的最後一波還沒趕到戰鬥就打完了：牠們照樣找上門
  if(raidLate&&!G.over&&await alarmCheck(go,!go))return;
  if(!go){G.phase='node';startCd();autoSave();return}
  if(await groundWait(go))return;
  if(await alarmCheck(go))return;
  await enterNode(go);
}
