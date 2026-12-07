/* ================= 遊戲畫面 ================= */
function bar(cls,name,v,max,txt,hk){const w=clamp(v/max*100,0,100);return `<div class="stb ${cls}"><span>${name}<b>${txt}</b></span><i${hk?` data-hk="${hk}"`:''}>${hk?`<s style="width:${w}%"></s>`:''}<u style="width:${w}%"></u></i></div>`}
/* v0.24.2 血條下降動畫（敵我都有）：每條血條記住上一次的比例；掉血時主條很快降下去，後面留一段淺色殘影慢慢縮回，外框閃一下紅。
   畫面每次 draw 都會整個重畫，所以動畫狀態記在 HPA（只在本機，不放進 G），重畫後由 hpRun 接著播剩下的部分。 */
/* 主人提供的12格斬擊：本機演出不存入G；每次重畫後在同一張敵人卡接續。 */
const SLASH_TIMING={frames:[100,80,65,50,40,70,30,40,55,65,75,85],total:755,impact:335};
function slashFrame(ms){if(!Number.isFinite(ms)||ms<0)return -1;let end=0;for(let f=0;f<SLASH_TIMING.frames.length;f++){end+=SLASH_TIMING.frames[f];if(ms<end)return f}return -1}
function clearSlashVfx(){document.querySelectorAll('#foes .foe').forEach(el=>{el.classList.remove('zc-slash-react');for(const k of ['x','y','px','tilt'])el.style.removeProperty('--zc-slash-'+k)});document.querySelectorAll('.zc-slash-fx').forEach(e=>e.remove())}
const SLASH_VFX={image:null,ready:null,active:null,stateSeq:0,peer:null};
function loadSlashVfx(){return ZC_ASSET_LOADER.image('fx/slash-12.webp',1).then(im=>{SLASH_VFX.image=im;return im})}
function renderSlashVfx(fx){
  if(SLASH_VFX.active!==fx)return;
  const elapsed=performance.now()-fx.t;
  if(elapsed>=SLASH_TIMING.total||document.hidden||!G||G.rid!==fx.rid||G.fight!==fx.battle){clearSlashVfx();return}
  const card=document.querySelector('#foes .foe[data-id="'+fx.id+'"]');
  if(card){let canvas=card.querySelector('.zc-slash-fx');if(!canvas){canvas=document.createElement('canvas');canvas.className='zc-slash-fx';canvas.setAttribute('aria-hidden','true');card.appendChild(canvas)}
    const w=card.clientWidth,h=card.clientHeight,d=Math.min(window.devicePixelRatio||1,2),cw=Math.round(w*d),ch=Math.round(h*d);
    if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
    const ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
    const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches,f=reduced?5:slashFrame(elapsed),clamp01=v=>Math.max(0,Math.min(1,v)),hit=elapsed-SLASH_TIMING.impact;
    fx.frame=f;
    const sweep=clamp01(elapsed/SLASH_TIMING.impact),after=Math.max(0,elapsed-405)/1000,dx=-5*(1-sweep)+after*7,dy=3*(1-sweep)-after*4,scale=.965+.035*sweep;
    const sprite=(frame,alpha,x=0,y=0,z=1)=>{if(frame<0)return;const dw=Math.min(w*.73,h*2.15)*z,dh=dw*282/432;ctx.globalAlpha=alpha;ctx.drawImage(SLASH_VFX.image,frame%4*432,Math.floor(frame/4)*282,432,282,-2+x,(h-dh)/2+y,dw,dh)};
    // 畫面反應與殘影共用原圖；只作用在本機敵人卡，結束時清除。
    if(!reduced){card.classList.add('zc-slash-react');const recoil=(hit-70)/1000,fall=recoil>=0&&recoil<.28?Math.exp(-recoil*16):0,k=Math.min(3,w*.009),x=k*Math.cos(Math.max(0,recoil)*92)*fall,y=-k*.45*Math.sin(Math.max(0,recoil)*70)*fall;
      card.style.setProperty('--zc-slash-x',x+'px');card.style.setProperty('--zc-slash-y',y+'px');card.style.setProperty('--zc-slash-px',x*1.5+'px');card.style.setProperty('--zc-slash-tilt',x*.18+'deg');
      if(hit>=0&&hit<45){ctx.globalAlpha=.10*(1-hit/45);ctx.fillStyle='#f8dcc1';ctx.fillRect(0,0,w,h)}
      if(elapsed>190&&elapsed<335){sprite(slashFrame(Math.max(0,elapsed-40)),.10,dx-7,dy+4,scale);sprite(slashFrame(Math.max(0,elapsed-20)),.17,dx-3,dy+2,scale)}
    }else{card.classList.remove('zc-slash-react')}
    sprite(f,reduced?Math.min(1,elapsed/120)*(1-elapsed/SLASH_TIMING.total):1,reduced?0:dx,reduced?0:dy,reduced?1:scale);
    if(!reduced&&hit>=0&&hit<180){ctx.globalAlpha=1-hit/180;ctx.strokeStyle='#a68f80';ctx.lineWidth=1;ctx.strokeRect(.5,.5,w-1,h-1)}
  }
  fx.raf=requestAnimationFrame(()=>renderSlashVfx(fx));
}
async function playSlashHit(d,remote=false,seq=0){
  if(!d||!G||!d.state||G.rid!==d.state.rid||G.node!==d.state.node||G.clock!==d.state.clock||!G.fight||remote&&(!Number.isSafeInteger(seq)||seq<=SLASH_VFX.stateSeq))return;
  const battle=G.fight,valid=()=>G&&!G.over&&G.rid===d.state.rid&&G.node===d.state.node&&G.fight&&(remote?G.fight.musicId===battle.musicId:G.fight===battle);
  const impact=()=>{if(valid()){if(remote){if(seq<=SLASH_VFX.stateSeq)return;SLASH_VFX.stateSeq=seq;setG(d.state)}else{push();draw()}}};
  const img=await Promise.race([loadSlashVfx(),wait(400).then(()=>null)]);
  if(!valid())return;
  if(!img||!img.naturalWidth||typeof requestAnimationFrame!=='function'||document.hidden||FAST){sfx('knife',.9,900);impact();return}
  const fx={id:d.id,rid:G.rid,battle,t:performance.now(),raf:0,soundT:0};SLASH_VFX.active=fx;
  try{
    // 原knife素材峰值約335ms；立即排程，對齊第6格與生命條更新。
    if(UI.snd&&!play('knife',sfxLevel('knife',.9),900))sfx('knife',.9,900);
    renderSlashVfx(fx);
    await wait(Math.max(0,SLASH_TIMING.impact-(performance.now()-fx.t)));impact();if(remote&&G&&G.rid===fx.rid)fx.battle=G.fight;
    await wait(Math.max(0,SLASH_TIMING.total-(performance.now()-fx.t)));
  }finally{cancelAnimationFrame(fx.raf);clearTimeout(fx.soundT);if(SLASH_VFX.active===fx){SLASH_VFX.active=null;clearSlashVfx()}}
}
async function slashAttack(f){const d={id:f.id,state:snap()};E('slash',d);await playSlashHit(d)}
/* 素材由入口分級準備。 */
/* v0.44.0 鈍擊12格；同步序號沿用戰鬥演出水位，避免舊事件覆蓋新狀態。 */
const BLUNT_TIMING={frames:[35,30,25,45,55,55,50,50,50,50,50,45],impact:200,total:540};
const BLUNT_SHEET={cw:464,ch:462,hx:269.83,hy:114.17};
const BLUNT_VFX={image:null,ready:null,active:null};
function bluntFrame(ms){if(!Number.isFinite(ms)||ms<0)return -1;let end=0;for(let f=0;f<12;f++){end+=BLUNT_TIMING.frames[f];if(ms<end)return f}return -1}
function loadBluntVfx(){return ZC_ASSET_LOADER.image('fx/blunt-12.webp',1).then(im=>{BLUNT_VFX.image=im;return im})}
function clearBluntVfx(){document.querySelectorAll('#foes .zc-blunt-fx').forEach(e=>e.remove());document.querySelectorAll('#foes .foe').forEach(e=>{e.classList.remove('zc-blunt-react');e.style.removeProperty('--zc-blunt-x');e.style.removeProperty('--zc-blunt-tilt')})}
function renderBluntVfx(fx){
  if(BLUNT_VFX.active!==fx)return;
  const elapsed=performance.now()-fx.t;
  if(elapsed>=BLUNT_TIMING.total||document.hidden||!G||G.rid!==fx.rid||G.fight!==fx.battle){clearBluntVfx();return}
  const card=document.querySelector('#foes .foe[data-id="'+fx.id+'"]');
  if(card){let canvas=card.querySelector('.zc-blunt-fx');if(!canvas){canvas=document.createElement('canvas');canvas.className='zc-blunt-fx';canvas.setAttribute('aria-hidden','true');card.appendChild(canvas)}
    const w=card.clientWidth,h=card.clientHeight,d=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    const ctx=canvas.getContext('2d');if(ctx){ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
      const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches,f=reduced?5:bluntFrame(elapsed),fin=card.querySelector('.fin'),hp=card.querySelector('.fhp .hpb'),hit=elapsed-BLUNT_TIMING.impact;
      let cx=w*.6,cy=h*.35;if(hp){cx=hp.offsetWidth/2;cy=hp.offsetHeight/2;for(let e=hp;e&&e!==card;e=e.offsetParent){cx+=e.offsetLeft;cy+=e.offsetTop}}
      if(fin){ctx.beginPath();ctx.rect(fin.offsetLeft,0,fin.clientWidth,h);ctx.clip()}
      fx.frame=f;
      const S=BLUNT_SHEET,k=Math.min(w*.73,h*2.15)/432,dw=S.cw*k,dh=S.ch*k;
      ctx.globalAlpha=reduced?Math.min(1,elapsed/120)*Math.max(0,1-elapsed/BLUNT_TIMING.total):1;
      if(f>=0)ctx.drawImage(BLUNT_VFX.image,f%4*S.cw,Math.floor(f/4)*S.ch,S.cw,S.ch,cx-S.hx*k,cy-S.hy*k,dw,dh);
      if(!reduced){card.classList.add('zc-blunt-react');const x=hit>=0?Math.sin(hit*.1)*Math.exp(-hit/65)*Math.min(5,w*.025):0;card.style.setProperty('--zc-blunt-x',x+'px')}
    }
  }
  fx.raf=requestAnimationFrame(()=>renderBluntVfx(fx));
}
async function playBluntHit(d,remote=false,seq=0){
  if(!d||!G||!d.state||G.rid!==d.state.rid||G.node!==d.state.node||G.clock!==d.state.clock||!G.fight||remote&&(!Number.isSafeInteger(seq)||seq<=SLASH_VFX.stateSeq))return;
  const battle=G.fight,valid=()=>G&&!G.over&&G.rid===d.state.rid&&G.node===d.state.node&&G.fight&&(remote?G.fight.musicId===battle.musicId:G.fight===battle);
  const impact=()=>{if(!valid())return;if(remote){if(seq<=SLASH_VFX.stateSeq)return;SLASH_VFX.stateSeq=seq;setG(d.state)}else{push();draw()}};
  const img=await Promise.race([loadBluntVfx(),wait(400).then(()=>null)]);
  if(!valid())return;
  if(!img||!img.naturalWidth||typeof requestAnimationFrame!=='function'||document.hidden||FAST){sfx('fist',.9,900);impact();return}
  const fx={id:d.id,rid:G.rid,battle,t:performance.now(),raf:0};BLUNT_VFX.active=fx;
  try{sfx('fist',.9,900);renderBluntVfx(fx);await wait(Math.max(0,BLUNT_TIMING.impact-(performance.now()-fx.t)));impact();if(remote&&G&&G.rid===fx.rid)fx.battle=G.fight;await wait(Math.max(0,BLUNT_TIMING.total-(performance.now()-fx.t)))}
  finally{cancelAnimationFrame(fx.raf);if(BLUNT_VFX.active===fx){BLUNT_VFX.active=null;clearBluntVfx()}}
}
async function bluntAttack(f){const d={id:f.id,state:snap()};E('blunt',d);await playBluntHit(d)}
/* 素材由入口分級準備。 */
/* v0.45.0 一般近戰穿刺：核准12格圖集，向上攻擊血條，後六格碎散；音效沿用原事件。 */
const PIERCE_TIMING={frames:Array(12).fill(60),impact:240,total:720};
const PIERCE_VFX={image:null,ready:null,active:null};
function pierceFrame(ms){return Number.isFinite(ms)&&ms>=0&&ms<PIERCE_TIMING.total?Math.floor(ms/60):-1}
function loadPierceVfx(){return ZC_ASSET_LOADER.image('fx/pierce-12.webp',1).then(im=>{PIERCE_VFX.image=im;return im})}
function clearPierceVfx(){document.querySelectorAll('#foes .zc-pierce-fx').forEach(e=>e.remove())}
function renderPierceVfx(fx){
  if(PIERCE_VFX.active!==fx)return;
  const elapsed=performance.now()-fx.t;
  if(elapsed>=PIERCE_TIMING.total||document.hidden||!G||G.rid!==fx.rid||G.fight!==fx.battle){clearPierceVfx();return}
  const card=document.querySelector('#foes .foe[data-id="'+fx.id+'"]');
  if(card){let canvas=card.querySelector('.zc-pierce-fx');if(!canvas){canvas=document.createElement('canvas');canvas.className='zc-pierce-fx';canvas.setAttribute('aria-hidden','true');card.appendChild(canvas)}
    const w=card.clientWidth,h=card.clientHeight,d=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    const ctx=canvas.getContext('2d');if(ctx){ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
      const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches,f=reduced?5:pierceFrame(elapsed),fin=card.querySelector('.fin'),hp=card.querySelector('.fhp .hpb');
      let cx=w*.6,cy=h*.35;if(hp){cx=hp.offsetWidth*.52;cy=hp.offsetHeight/2;for(let e=hp;e&&e!==card;e=e.offsetParent){cx+=e.offsetLeft;cy+=e.offsetTop}}
      if(fin){ctx.beginPath();ctx.rect(fin.offsetLeft,0,fin.clientWidth,h);ctx.clip()}
      fx.frame=f;
      const dh=Math.min(w*.73,h*2.15)*282/432*2.4,dw=dh*270/520,approach=Math.min(1,elapsed/240),push=reduced?0:(1-approach*approach)*h*.95,tip=f<4?[375,280,205,185][f]/520:180/520;
      ctx.globalAlpha=reduced?Math.max(0,1-elapsed/PIERCE_TIMING.total):1;
      if(f>=0)ctx.drawImage(PIERCE_VFX.image,f%4*270,Math.floor(f/4)*520,270,520,cx-dw/2,cy+push-dh*tip,dw,dh);
    }
  }
  fx.raf=requestAnimationFrame(()=>renderPierceVfx(fx));
}
async function playPierceHit(d,remote=false,seq=0){
  if(!d||!G||!d.state||G.rid!==d.state.rid||G.node!==d.state.node||G.clock!==d.state.clock||!G.fight||remote&&(!Number.isSafeInteger(seq)||seq<=SLASH_VFX.stateSeq))return;
  const battle=G.fight,valid=()=>G&&!G.over&&G.rid===d.state.rid&&G.node===d.state.node&&G.fight&&(remote?G.fight.musicId===battle.musicId:G.fight===battle);
  const impact=()=>{if(!valid())return;if(remote){if(seq<=SLASH_VFX.stateSeq)return;SLASH_VFX.stateSeq=seq;setG(d.state)}else{push();draw()}};
  const img=await Promise.race([loadPierceVfx(),wait(400).then(()=>null)]);if(!valid())return;
  if(!img||!img.naturalWidth||typeof requestAnimationFrame!=='function'||document.hidden||FAST){impact();return}
  const fx={id:d.id,rid:G.rid,battle,t:performance.now(),raf:0};PIERCE_VFX.active=fx;
  try{renderPierceVfx(fx);await wait(Math.max(0,PIERCE_TIMING.impact-(performance.now()-fx.t)));impact();if(remote&&G&&G.rid===fx.rid)fx.battle=G.fight;await wait(Math.max(0,PIERCE_TIMING.total-(performance.now()-fx.t)))}
  finally{cancelAnimationFrame(fx.raf);if(PIERCE_VFX.active===fx){PIERCE_VFX.active=null;clearPierceVfx()}}
}
async function pierceAttack(f){await Promise.race([loadPierceVfx(),wait(400).then(()=>null)]);const d={id:f.id,state:snap()};snd('piercehit',.9,1200);E('pierce',d);await playPierceHit(d)}
/* 素材由入口分級準備。 */
/* v0.46.0 核准弓弩演出；僅本機畫面，不存入遊戲狀態。 */
const ARROW_TIMING={frames:[25,25,25,25,30,25,20,20,20,20,25,30],bow:{launch:1010,impact:1140,end:1300,total:1900,miss:1460},crossbow:{launch:100,impact:230,end:390,total:1000,miss:400}};
const ARROW_VFX={image:null,ready:null,active:null};
function arrowFrame(ms){if(!Number.isFinite(ms)||ms<0)return -1;let end=0;for(let f=0;f<12;f++){end+=ARROW_TIMING.frames[f];if(ms<end)return f}return -1}
function loadArrowVfx(){return ZC_ASSET_LOADER.image('fx/arrow-12.webp',1).then(im=>{ARROW_VFX.image=im;return im})}
function loadArrowSound(){const pending=loading;return Promise.all([ZC_ASSET_LOADER.sound('crossbowshot',1),pending]).then(x=>x[0])}
function clearArrowVfx(){document.querySelectorAll('.zc-arrow-fx').forEach(e=>e.remove());document.querySelectorAll('.zc-arrow-react').forEach(e=>e.classList.remove('zc-arrow-react'))}
function cancelArrowAudio(fx){for(const source of fx.sources||[]){try{source.stop()}catch(e){}}}
function playArrowAudio(mode,hit,follow=false,v=1){
  if(!UI.snd||document.hidden||!Number(v))return 0;
  const bow=mode==='bow',scale=Number(v),battle=G&&G.fight,rid=G&&G.rid,allow=()=>G&&G.rid===rid&&G.fight===battle;
  if(!follow){if(bow)sfx('bowdraw',scale);const dry=play('crossbowshot',sfxLevel('crossbowshot',1.5*scale),1000,bow?1.01:0);if(dry==null){if(bow)ZC_ASSET_LOADER.later(()=>{if(allow())sfx('crossbowshot',1.5*scale,1000)},1010);else sfx('crossbowshot',1.5*scale,1000)}}
  if(hit){const delay=bow&&!follow?.91:0;if(play('bowimpact',sfxLevel('bowimpact',.55*scale),2000,delay)==null){if(delay)ZC_ASSET_LOADER.later(()=>{if(allow())sfx('bowimpact',.55*scale,2000)},910);else sfx('bowimpact',.55*scale,2000)}}
  return follow?1000:hit?ARROW_TIMING[bow?'bow':'crossbow'].total:ARROW_TIMING[bow?'bow':'crossbow'].miss;
}
function renderArrowVfx(fx){
  if(ARROW_VFX.active!==fx)return;const elapsed=performance.now()-fx.t,timing=ARROW_TIMING[fx.follow?'crossbow':fx.mode],end=fx.hit?timing.end:timing.impact;
  if(document.hidden||!G||G.rid!==fx.rid||G.fight!==fx.battle){clearArrowVfx();cancelArrowAudio(fx);return}if(elapsed>=end){clearArrowVfx();return}
  const card=document.querySelector('#foes .foe[data-id="'+fx.id+'"]');
  if(card){card.classList.add('zc-arrow-react');let canvas=card.querySelector('.zc-arrow-fx');if(!canvas){canvas=document.createElement('canvas');canvas.className='zc-arrow-fx';canvas.setAttribute('aria-hidden','true');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:10';card.appendChild(canvas)}
    const w=card.clientWidth,h=card.clientHeight,d=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);const ctx=canvas.getContext('2d');if(ctx){ctx.setTransform(d,0,0,d,0,0);const fin=card.querySelector('.fin'),hp=card.querySelector('.fhp .hpb');if(fin&&hp){let cx=hp.offsetWidth*.52,cy=hp.offsetHeight/2;for(let e=hp;e&&e!==card;e=e.offsetParent){cx+=e.offsetLeft;cy+=e.offsetTop}ctx.beginPath();ctx.rect(fin.offsetLeft,0,fin.clientWidth,h);ctx.clip();const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches,f=elapsed<timing.launch?-1:reduced?(fx.hit&&elapsed>=timing.impact?5:-1):arrowFrame(elapsed-timing.launch),size=Math.min(h*1.55,fin.clientWidth*1.10);fx.frame=f;if(f>=0&&(!fx.follow||f>=5))ctx.drawImage(ARROW_VFX.image,f%4*362,Math.floor(f/4)*362,362,362,cx-size*.5,cy+(f<5?[.70,.52,.35,.16,.025][f]*h:0)-size*(f<5?[279,211,161,111,61][f]/362:.235),size,size)}}
  }
  fx.raf=requestAnimationFrame(()=>renderArrowVfx(fx));
}
async function playArrowShot(d,remote=false,seq=0){
  if(!d||!G||!d.state||G.rid!==d.state.rid||G.node!==d.state.node||G.clock!==d.state.clock||!G.fight||remote&&(!Number.isSafeInteger(seq)||seq<=SLASH_VFX.stateSeq))return;
  const battle=G.fight,valid=()=>G&&!G.over&&G.rid===d.state.rid&&G.node===d.state.node&&G.fight&&(remote?G.fight.musicId===battle.musicId:G.fight===battle),mode=d.mode==='crossbow'?'crossbow':'bow',timing=ARROW_TIMING[d.follow?'crossbow':mode];
  const impact=()=>{if(valid()){if(remote){if(seq<=SLASH_VFX.stateSeq)return;SLASH_VFX.stateSeq=seq;setG(d.state)}else{push();draw()}}};
  const img=await Promise.race([Promise.all([loadArrowVfx(),ZC_ASSET_LOADER.sound('crossbowshot',1)]).then(x=>x[0]),wait(400).then(()=>null)]);if(!valid())return;
  if(FAST){impact();return}
  if(!img||!img.naturalWidth||typeof requestAnimationFrame!=='function'||document.hidden){const ms=playArrowAudio(mode,!!d.hit,!!d.follow);impact();if(!FAST&&!document.hidden)await wait(ms||0);return}
  const fx={id:d.id,mode,hit:!!d.hit,follow:!!d.follow,rid:G.rid,battle,t:performance.now(),raf:0,frame:-1};ARROW_VFX.active=fx;
  try{const before=new Set(ACTIVE_SFX);playArrowAudio(mode,!!d.hit,!!d.follow);fx.sources=[...ACTIVE_SFX].filter(source=>!before.has(source));if(FAST||document.hidden){impact();return}if(img&&img.naturalWidth&&typeof requestAnimationFrame==='function')renderArrowVfx(fx);await wait(Math.max(0,timing.impact-(performance.now()-fx.t)));impact();if(remote&&G&&G.rid===fx.rid)fx.battle=G.fight;const total=d.follow?1000:d.hit?timing.total:timing.miss;await wait(Math.max(0,total-(performance.now()-fx.t)))}
  finally{cancelAnimationFrame(fx.raf);if(ARROW_VFX.active===fx){if(!valid())cancelArrowAudio(fx);ARROW_VFX.active=null;clearArrowVfx()}}
}
async function arrowAttack(f,mode,hit=true,follow=false){const d={arrow:1,id:f.id,mode,hit,follow,state:snap()};E('s',[hit?'bowhit':'bowmiss',1,0,d]);await playArrowShot(d)}
/* 素材由入口分級準備。 */
/* 槍擊演出（v0.48.0，主人核准預覽 v5）：全部槍械共用同一套程式繪製圖集（上半命中層、下半曳光層）。
   每一發都從卡片正下方同一個槍口原點射出，曳光旋轉指向該發的落點；落點在血條附近散布，連射的後續發散得更開。
   霰彈槍改用彈丸扇形圖集。gap＝連射間隔（依實槍射速），impact＝依各槍音檔起爆時間對齊。
   槍聲 snd 一律取自 WEAP（遊戲與演出同一個來源）；after 只放 WEAP 標記的退殼（cs）或拉槍機（cy）。 */
const GUN_GEO={cw:464,ch:360,hx:250,hy:160,mx:250,my:316};
function gunCfg(o){const fr=[20,20,...[30,35,40,40,40,35,35,30,30,25].map(x=>Math.round(x*(o.m||1)))],lead=o.impact-50;
  return Object.assign({sheet:o.pellet?'fx/gun-pellet-24.webp':'fx/gun-bullet-24.webp',frames:fr,lead,total:lead+fr.reduce((a,b)=>a+b,0),scale:1,tw:1,bright:0,gap:200,flash:.13,headFlash:.24},o)}
const GUN_VFX_CFG={
  beretta:gunCfg({snd:WEAP.beretta.snd,impact:215,gap:230,shake:4.5,after:['casing',360,.5],spread:[.10,.05,.24,.10]}),
  model10:gunCfg({snd:WEAP.model10.snd,impact:62,gap:170,scale:.82,tw:.85,shake:3.4,flash:.10,headFlash:.2,spread:[.12,.06,.30,.12]}),
  mp5:gunCfg({snd:WEAP.mp5.snd,impact:56,gap:75,scale:.95,tw:.95,shake:3.8,flash:.11,headFlash:.22,after:['casing',150,.4],spread:[.12,.05,.34,.13]}),
  model500:gunCfg({snd:WEAP.model500.snd,impact:64,gap:420,m:1.25,scale:1.45,tw:1.5,bright:.45,shake:9.5,flash:.30,headFlash:.42,spread:[.06,.04,.14,.08]}),
  r870:gunCfg({snd:WEAP.r870.snd,pellet:1,impact:64,gap:500,m:1.2,scale:1.1,shake:7,flash:.22,headFlash:.3,after:[WEAP.r870.cy,WEAP.r870.cyt,.7],spread:[.05,.03,.10,.05]}),
  sbshot:gunCfg({snd:WEAP.sbshot.snd,pellet:1,impact:64,gap:500,m:1.2,scale:1.1,shake:7.5,flash:.22,headFlash:.3,spread:[.05,.03,.10,.05]}),
  fal:gunCfg({snd:WEAP.fal.snd,impact:108,gap:92,m:1.1,scale:1.22,tw:1.25,bright:.3,shake:7,flash:.2,headFlash:.32,after:['casing',260,.5],spread:[.06,.03,.16,.07]}),
  model70:gunCfg({snd:WEAP.model70.snd,impact:62,gap:900,m:1.2,scale:1.32,tw:1.4,bright:.35,shake:8.5,flash:.26,headFlash:.38,after:[WEAP.model70.cy,650,.55],spread:[.03,.02,.06,.04]}),
  r700:gunCfg({snd:WEAP.r700.snd,impact:62,gap:900,m:1.2,scale:1.3,tw:1.4,bright:.35,shake:8.5,flash:.26,headFlash:.38,after:[WEAP.r700.cy,650,.55],spread:[.03,.02,.06,.04]})
};
const GUN_VFX={images:{},ready:{},list:new Set(),active:null,lastOx:null};
function gunFrame(ms,frames){if(!Number.isFinite(ms)||ms<0)return -1;let end=0;for(let f=0;f<frames.length;f++){end+=frames[f];if(ms<end)return f}return -1}
function gunSpreadPick(shot=0,head=false){
  if(head)return {ox:(Math.random()*2-1)*.24,oy:(Math.random()*2-1)*.2};
  let ox=Math.random()*2-1;
  if(shot>0&&GUN_VFX.lastOx!=null&&Math.abs(ox-GUN_VFX.lastOx)<.45)ox=GUN_VFX.lastOx>=0?-Math.max(.35,Math.random()):Math.max(.35,Math.random());
  GUN_VFX.lastOx=ox;return {ox,oy:Math.random()*2-1};
}
function loadGunVfx(id='beretta'){const cfg=GUN_VFX_CFG[id];if(!cfg)return Promise.resolve(null);return ZC_ASSET_LOADER.image(cfg.sheet,1).then(im=>{GUN_VFX.images[cfg.sheet]=im;return im})}

function gunFxEnd(fx){if(!GUN_VFX.list.has(fx))return;GUN_VFX.list.delete(fx);cancelAnimationFrame(fx.raf);if(fx.cv)fx.cv.remove();
  if(![...GUN_VFX.list].some(o=>o.id===fx.id)){const c=document.querySelector('#foes .foe[data-id="'+fx.id+'"]');if(c){c.classList.remove('zc-gun-react');c.style.removeProperty('--zc-gun-x');c.style.removeProperty('--zc-gun-y')}}
  if(GUN_VFX.active===fx)GUN_VFX.active=[...GUN_VFX.list].pop()||null}
function clearGunVfx(){for(const fx of [...GUN_VFX.list])gunFxEnd(fx);document.querySelectorAll('#foes .zc-gun-fx').forEach(e=>e.remove());document.querySelectorAll('#foes .foe').forEach(e=>{e.classList.remove('zc-gun-react');e.style.removeProperty('--zc-gun-x');e.style.removeProperty('--zc-gun-y')})}
function renderGunVfx(fx){
  if(!GUN_VFX.list.has(fx))return;
  const cfg=fx.cfg,elapsed=performance.now()-fx.t,Q=GUN_GEO;
  if(elapsed>=cfg.total||document.hidden||!G||G.rid!==fx.rid||!G.fight||(!fx.remote&&G.fight!==fx.battle)){gunFxEnd(fx);return}
  const card=document.querySelector('#foes .foe[data-id="'+fx.id+'"]'),img=GUN_VFX.images[cfg.sheet];
  if(card&&img&&img.naturalWidth){let cv=fx.cv;if(!cv||cv.parentNode!==card){if(cv)cv.remove();cv=fx.cv=document.createElement('canvas');cv.className='zc-gun-fx';cv.setAttribute('aria-hidden','true');card.appendChild(cv)}
    const w=card.clientWidth,h=card.clientHeight,d=Math.min(window.devicePixelRatio||1,2),cw=Math.round(w*d),ch=Math.round(h*d);
    if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch}
    const ctx=cv.getContext('2d');
    if(ctx){ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
      const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches,visMs=elapsed-cfg.lead,f=reduced?(visMs>=0?3:-1):gunFrame(visMs,cfg.frames),fin=card.querySelector('.fin'),hp=card.querySelector('.fhp .hpb'),hit=elapsed-cfg.impact;
      let cx=w*.6,cy=h*.35,hpW=w*.45;if(hp){hpW=hp.offsetWidth;cx=hpW/2;cy=hp.offsetHeight/2;for(let e=hp;e&&e!==card;e=e.offsetParent){cx+=e.offsetLeft;cy+=e.offsetTop}}
      const k0=Math.min(w*.73,h*2.15)/432,ox0=cx,oy0=cy+(Q.my-Q.hy)*k0,sp=cfg.spread||[.1,.05,.24,.1],burst=fx.shot>0;
      let tx,ty;if(fx.miss){tx=cx+fx.ox*hpW*.8;ty=cy-h*.22+fx.oy*h*.08}else{tx=cx+fx.ox*hpW*(burst?sp[2]:sp[0]);ty=cy+fx.oy*h*(burst?sp[3]:sp[1])}
      let L0=0,R0=w;if(fin){L0=fin.offsetLeft;R0=L0+fin.clientWidth}
      tx=Math.max(L0+10,Math.min(R0-10,tx));ty=Math.max(4,Math.min(oy0-14,ty));
      ctx.beginPath();ctx.rect(L0,0,R0-L0,h);ctx.clip();
      fx.frame=f;fx.tx=tx;fx.ty=ty;fx.ox0=ox0;fx.oy0=oy0;
      const k=k0*(cfg.scale||1)*(fx.head?1.15:1),row=Math.floor(Math.max(0,f)/4),col=Math.max(0,f)%4;
      ctx.globalAlpha=reduced?Math.min(1,Math.max(0,visMs)/80)*Math.max(0,1-Math.max(0,visMs)/(cfg.total-cfg.lead)):1;
      if(f>=0&&!fx.miss){
        ctx.drawImage(img,col*Q.cw,row*Q.ch,Q.cw,Q.ch,tx-Q.hx*k,ty-Q.hy*k,Q.cw*k,Q.ch*k);
        if(!reduced&&cfg.bright&&(f===2||f===3)){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=cfg.bright*(f===2?1:.6);ctx.drawImage(img,col*Q.cw,row*Q.ch,Q.cw,Q.ch,tx-Q.hx*k,ty-Q.hy*k,Q.cw*k,Q.ch*k);ctx.restore()}
      }
      if(f>=0&&f<=2&&!reduced){const dx=tx-ox0,dy=ty-oy0,len=Math.hypot(dx,dy)*(fx.miss?1.35:1);
        ctx.save();ctx.translate(ox0,oy0);ctx.rotate(Math.atan2(dx,-dy));ctx.scale(k0*(cfg.tw||1),len/(Q.my-Q.hy));
        ctx.drawImage(img,col*Q.cw,(3+row)*Q.ch,Q.cw,Q.ch,-Q.mx,-Q.my,Q.cw,Q.ch);ctx.restore()}
      if(!reduced&&!fx.miss&&hit>=-15&&hit<55){const a=hit<0?(hit+15)/15:1-hit/55;ctx.globalAlpha=(fx.head?cfg.headFlash:cfg.flash)*a;ctx.fillStyle=fx.head?'#fff2cc':'#ffe0b8';ctx.fillRect(0,0,w,h)}
      ctx.globalAlpha=1;
      if(!reduced&&!fx.miss&&hit>=0){card.classList.add('zc-gun-react');const r=hit/1000,fall=r<.20?Math.exp(-r*22):0,amp=Math.min(fx.head?cfg.shake*1.22:cfg.shake,w*.045),sx=amp*Math.cos(r*150)*fall,sy=-amp*.45*Math.sin(r*110)*fall;card.style.setProperty('--zc-gun-x',sx+'px');card.style.setProperty('--zc-gun-y',sy+'px')}
    }
  }
  fx.raf=requestAnimationFrame(()=>renderGunVfx(fx));
}
async function playGunShot(d,remote=false,seq=0){
  if(!d||!G||!d.state||G.rid!==d.state.rid||G.node!==d.state.node||G.clock!==d.state.clock||!G.fight||remote&&(!Number.isSafeInteger(seq)||seq<=SLASH_VFX.stateSeq))return;
  const wid=d.wid||'beretta',cfg=GUN_VFX_CFG[wid];if(!cfg)return;
  const battle=G.fight,valid=()=>G&&!G.over&&G.rid===d.state.rid&&G.node===d.state.node&&G.fight&&(remote?G.fight.musicId===battle.musicId:G.fight===battle);
  const impact=()=>{if(!valid())return;if(remote){if(seq<=SLASH_VFX.stateSeq)return;SLASH_VFX.stateSeq=seq;setG(d.state)}else{push();draw()}};
  const img=await Promise.race([loadGunVfx(wid),wait(400).then(()=>null)]);
  if(!valid())return;
  const shot=d.shot||0,last=!(d.shots>1)||shot>=d.shots-1,gap=Math.max(30,cfg.gap||200);
  const sounds=headAt=>{sfx(cfg.snd,1,1600);if(d.head&&!d.miss)ZC_ASSET_LOADER.later(()=>{if(valid())sfx('headshot',.6,900)},headAt);if(cfg.after)ZC_ASSET_LOADER.later(()=>{if(valid())sfx(cfg.after[0],cfg.after[2]||.5)},cfg.after[1])};
  if(!img||!img.naturalWidth||typeof requestAnimationFrame!=='function'||document.hidden||FAST){
    if(!document.hidden&&!FAST)sounds(0);
    impact();if(!last&&!document.hidden&&!FAST)await wait(gap);return;
  }
  const h0=((d.state.clock||1)*2654435761+(d.id||0)*1597334677+shot*2246822519)>>>0;
  const ox=Number.isFinite(d.ox)?d.ox:((h0%2001)/1000-1),oy=Number.isFinite(d.oy)?d.oy:((((h0>>>11)%2001)/1000)-1);
  const fx={id:d.id,wid,cfg,head:!!d.head,miss:!!d.miss,shot,ox,oy,remote,rid:G.rid,battle,t:performance.now(),raf:0};
  GUN_VFX.list.add(fx);GUN_VFX.active=fx;
  sounds(Math.max(0,cfg.impact-30));
  setTimeout(impact,cfg.impact);
  setTimeout(()=>gunFxEnd(fx),cfg.total+40);
  renderGunVfx(fx);
  await wait(last?cfg.total:gap);
  if(last)gunFxEnd(fx);
}
async function gunAttack(f,w,opts){
  const o=opts||{},wid=o.id||'beretta',shot=o.shot||0,shots=o.shots||1,head=!!o.head,miss=!!o.miss;
  if(shot===0)GUN_VFX.lastOx=null;
  const sp=miss?{ox:(Math.random()<.5?-1:1)*(.6+Math.random()*.35),oy:Math.random()*2-1}:gunSpreadPick(shot,head);
  await Promise.race([loadGunVfx(wid),wait(400).then(()=>null)]);
  const d={id:f.id,wid,head,miss,shot,shots,ox:sp.ox,oy:sp.oy,state:snap()};E('gun',d);await playGunShot(d);
}
/* 素材由入口分級準備。 */

const HPA={},HPM=260,HPG0=320,HPG1=1000;
const foeHk=f=>'f'+f.id+'|'+f.n+'|'+f.max;
/* v0.30.0 敵人卡浮字（主人 2026-11-17）：紅色傷害、白色未命中。
   傷害改讀實際結算累計值，不受剩餘生命限制；各端仍用戰鬥快照比對，隱藏的獵食者不浮字。 */
const FLT=[],FPV={},FLTD=1150;
let FLT_SCOPE=null;
function fltReset(){for(const k in FPV)delete FPV[k];FLT.length=0;FLT_SCOPE=null}
function fltScan(F){const t=Date.now(),scope=F.musicId||'';
  if(FLT_SCOPE!==scope){fltReset();FLT_SCOPE=scope}
  for(const f of F.foes){const k='f'+f.id,dm=f.fdmgTotal||0,mc=f.mc||0,hid=lurkHid(f),pv=FPV[k];
    if(pv&&!hid){if(dm>pv.dm)FLT.push({id:f.id,txt:'−'+(dm-pv.dm),c:'f-dmg',t});if(!pv.hid&&mc>pv.mc)FLT.push({id:f.id,txt:'未命中',c:'f-miss',t})}
    if(hid)for(let i=FLT.length-1;i>=0;i--)if(FLT[i].id===f.id)FLT.splice(i,1);
    FPV[k]={dm:Math.max(dm,pv?pv.dm:0),mc:Math.max(mc,pv?pv.mc:0),hid}}
  while(FLT.length&&t-FLT[0].t>FLTD)FLT.shift()}
function fltRun(root){if(!root||typeof root.querySelector!=='function'||typeof document.createElement!=='function')return;const t=Date.now(),n={};
  for(const x of FLT){if(t-x.t>FLTD)continue;const el=root.querySelector(`.foe[data-id="${x.id}"]`);if(!el)continue;const i=n[x.id]=(n[x.id]||0)+1;
    const s=document.createElement('span');s.className='flt '+x.c;s.textContent=x.txt;s.style.animationDelay=-(t-x.t)+'ms';if(i>1)s.style.marginTop=((i-1)*16)+'px';el.appendChild(s)}}
function hpNow(s,t){const e=t-s.t,L=(x,y,k)=>x+(y-x)*Math.min(1,Math.max(0,k));const dmg=s.a>s.b;return {e,dmg,u:e>=HPM?s.b:L(s.a,s.b,e/HPM),g:!dmg?s.b:e<HPG0?s.a:e>=HPG1?s.b:L(s.a,s.b,(e-HPG0)/(HPG1-HPG0))}}
function hpSet(k,r){r=clamp(r,0,1);const s=HPA[k],t=Date.now();if(!s){HPA[k]={a:r,b:r,t:0};return}if(Math.abs(r-s.b)<1e-6)return;const c=hpNow(s,t);HPA[k]={a:r<s.b?Math.max(c.g,c.u):c.u,b:r,t}}
function hpRun(root){const t=Date.now(),R=root||document;if(!R||typeof R.querySelectorAll!=='function')return;R.querySelectorAll('[data-hk]').forEach(el=>{const s=HPA[el.dataset.hk];if(!s)return;const c=hpNow(s,t);const u=el.querySelector('u'),g=el.querySelector('s');
  const go=(x,from,to,ms,delay,ease)=>{if(!x)return;x.style.transition='none';x.style.width=(from*100)+'%';if(ms>0){void x.offsetWidth;x.style.transition=`width ${ms}ms ${ease} ${delay}ms`;x.style.width=(to*100)+'%'}else x.style.width=(to*100)+'%'};
  go(u,c.u,s.b,HPM-c.e,0,'ease-out');
  if(g){if(c.dmg&&c.e<HPG1)go(g,c.g,s.b,c.e<HPG0?HPG1-HPG0:HPG1-c.e,c.e<HPG0?HPG0-c.e:0,'ease-in');else go(g,s.b,s.b,0,0,'')}
  el.classList.toggle('hit',c.dmg&&c.e<450);if(c.dmg&&c.e<450)el.style.animationDelay=(-c.e)+'ms'})}
/* v0.24.2 背包的生命、飢餓、口渴、感染、恐懼：用條和階段，不寫數字 */
function hpStg(p){if(p.dead)return '死亡';if(p.down||p.hp<=0)return '倒地';const r=p.hp/p.max;return r>=1?'完好':r>=.7?'輕傷':r>=.4?'受傷':r>=.15?'重傷':'垂危'}
const hunStg=p=>p.hun>=7?'飽足':p.hun>=4?'還好':p.hun>=1?'肚子餓':'餓壞了';
const fatStg=p=>{const f=p.fat||0;return f>=8?'撐不住了':f>=6?'很累':f>=4?'有點累':'精神還好'};
const thiStg=p=>p.thi>=7?'不渴':p.thi>=4?'還好':p.thi>=1?'很渴':'脫水';
const infStg=p=>p.inf<=0?'沒有':p.inf<20?'輕微':p.inf<40?'加重':p.inf<70?'嚴重':'危急';
/* v0.24.3 狀態下拉也改成階段（主人選 A） */
const vbd=(x,t)=>x?`<em class="bad">${t}</em>`:t;
/* v0.33.0 妲爾的箱中靈護盾：戰鬥中才顯示，條＋階段（玩家這邊不寫數字） */
const shdStg=p=>!holdsCase(p)?'離手':p.shd<=0?'已破':p.shd>=p.shdMax?'完整':p.shd>=p.shdMax*.5?'受損':'將破';
const shdBar=(p,sp)=>p.kind==='dar'&&G&&G.fight&&p.shdMax>0?bar('shd','箱中靈',Math.max(0,p.shd||0),p.shdMax,(sp||'')+vbd(!shdOn(p),shdStg(p))):'';
function vitBars(p){const bd=vbd;
  return `<div class="vit">${bar('hp','生命',Math.max(0,p.hp),p.max,bd(p.hp<p.max*.4,hpStg(p)),'p'+p.pid)}${shdBar(p)}${bar('fe fs'+fstg(p),'壓力',fstg(p),4,fstgN(p))}${bar('in','感染',p.inf,100,bd(p.inf>=40,infStg(p)))}${bar('hu','飢餓',p.hun,10,bd(p.hun<=3,hunStg(p)))}${bar('th','口渴',p.thi,10,bd(p.thi<=3,thiStg(p)))}${bar('fg','疲勞',p.fat||0,8,bd((p.fat||0)>=4,fatStg(p)))}</div>`}
// v0.24.9（主人）：標籤和說明一律放在第二行（.cm），不再有時跟在標題後面、有時掉到下一行
const chBtn=(attr,l,s,tag,tc,dis,extra,cls)=>`<button class="ch ${cls||''}" ${attr} ${dis?'disabled':''}><span class="cl">${l}</span>${extra||''}${tag||s?`<span class="cm">${tag?`<span class="tag ${tc}">${tag}</span>`:''}${s?`<span class="cs">${s}</span>`:''}</span>`:''}</button>`;
// 屬性需求統一放在標籤；真實模式保留標籤，只隱藏判定數字。
function checkTag(st,dc){return STN[st]?`需要${STN[st]}${DF().num?' '+dc:''}`:''}
function choiceNote(c){const text=c.s||'';return c.k&&STN[c.k]?text.replace(new RegExp('^'+STN[c.k]+'檢定\\s*[：:，,；;]?\\s*'),'').replace(new RegExp('\\s*[；;，,]\\s*'+STN[c.k]+'檢定\\s*$'),'').trim():text}
const avH=(pid,name,col,cls)=>avOk(AVS[pid])?`<span class="av pic ${cls||''}" title="${esc(name)}"><img src="${AVS[pid]}" alt=""></span>`:`<span class="av ${cls||''}" style="background:${col}" title="${esc(name)}">${esc([...name][0]||'?')}</span>`;
const av=(p,big)=>avH(p.pid,p.name,p.col,big?'big':'');
// v0.12.1 屬性刻度尺（檢驗報告風格）：不畫上限，刻度範圍至少 0～10，數值超過時跟著放大；每 5 一條長刻度（升級花費變貴的地方）
const rulerR=vals=>Math.max(10,Math.ceil((Math.max(0,...vals)+1)/5)*5);
const ruler=(v,bonus,R)=>{const b=bonus||0,pc=x=>Math.min(100,Math.max(0,x/R*100));return `<span class="rl" style="--r:${R}"><i class="f" style="width:${pc(v)}%"></i>${b?`<i class="fb" style="left:${pc(v)}%;width:${pc(b)}%"></i>`:''}<i class="mk" style="left:${pc(v+b)}%"></i></span>`};
// v0.13.1 經驗：牆上的刻痕（主人選方案 J）。每一級 10 道，四直一斜為一組；不寫數字。抖動是固定的，重畫時不會亂跳
const TJ=[[1,-1,0],[0,1,-1],[-1,0,1],[0,-1,1],[1,0,-1],[-1,1,0],[0,0,1],[1,-1,-1],[-1,1,1],[0,1,0]];
function tallyN(p){const lv=p.lv||1,nx=XPT[lv-1];if(!nx)return 10;const pv=lv>1?XPT[lv-2]:0;return clamp(Math.floor((p.xp-pv)/(nx-pv)*10),0,9)}
function tallyMk(p,cls){const n=tallyN(p);let h='';
  for(let i=0;i<10;i++){const g=Math.floor(i/5),k=i%5,x0=g*48+4,j=TJ[i],on=i<n;const a=on?'class="on"':'class="off"';
    h+=k<4?`<line ${a} x1="${x0+k*8+j[0]}" y1="${3+j[1]}" x2="${x0+k*8+j[2]}" y2="${23+j[0]}"/>`:`<line ${a} x1="${x0-4}" y1="${18+j[1]}" x2="${x0+29}" y2="${6+j[2]}"/>`}
  return `<svg class="tly ${cls||''}" viewBox="0 0 98 26" role="img" aria-label="經驗刻痕 ${n}／10">${h}</svg>`}
const boxes=(v,max,bonus)=>`<span class="boxes">${Array.from({length:max},(_,i)=>`<i class="${i<v?'on':i<v+(bonus||0)?'bn':''}"></i>`).join('')}</span>`;
let PEND=null,FTAB=null,DD=false;
function cdLeft(){if(!G||!G.cd)return 0;return ROLE==='client'?Math.max(0,(G.cd.left||0)-(Date.now()-cdAt)):Math.max(0,G.cd.end-Date.now())}
function handsOf(p){
  const R=handW(p,'R'),L=handW(p,'L');
  if(R.g&&L.g&&R.g.u===L.g.u)return [{h:'R',lab:'雙手',...R}];
  const a=[{h:'R',lab:'右手',...R}];if(L.g||R.g)a.push({h:'L',lab:'左手',...L});return a}
function wLine(p,w,g,h){const st=bestSt(p,w.st);const d=ddTxt(p,w,null);
  return `${w.dt.map(x=>DT[x]).join('＋')}｜命中看${w.st.map(s=>STN[s]).join('或')}${w.hit?`（準度 ${w.hit>0?'+':'−'}${Math.abs(w.hit)}）`:''}｜傷害 ${d}（${w.ds?'看'+STN[w.ds]:'不看能力'}）${w.heavy?`｜力量 ${w.heavy} 以下命中 −2`:''}${g&&g.dur!=null?`｜耐久 ${g.dur}／${WEAP[g.id].dur}${g.id==='knuckles'?`（${durState(g.dur,WEAP[g.id].dur)}）`:''}`:''}${w.kind==='gun'&&g?`｜彈匣 ${g.mag}／${w.mag}`:''}${w.ammo&&w.kind==='ranged'?`｜${ITEMS[w.ammo].n} ${p.items[w.ammo]||0}`:''}${g&&g.hot?'｜<span class="bad">機匣上有他們的編號</span>':''}`}
function handTxt(p){return handsOf(p).map(x=>`${x.lab} <em>${x.w.n}${x.w.kind==='gun'?`　${x.g.mag}／${x.w.mag}`:x.w.kind==='ranged'?`　${ITEMS[x.w.ammo].n.slice(0,2)} ${p.items[x.w.ammo]||0}`:x.g&&x.g.dur!=null?`　${x.g.dur}`:''}${x.g&&x.g.jam?'（卡彈）':''}</em>`).join('　')+(p.gear.some(g=>g.drop)?'　<span class="bad">武器脫手</span>':'')}
function knowTxt(f){const K=G.know[f.type];if(!K||(!K.w.length&&!K.r.length))return '弱點：？';return [K.w.length?'弱：'+K.w.map(x=>DT[x]).join('、'):'',K.r.length?'抗：'+K.r.map(x=>DT[x]).join('、'):''].filter(Boolean).join('　')}
// 敵人卡上的詞綴與狀態標籤（全部列出，有回合數的寫出剩幾回合；不寫出敵人要打誰，玩家看文字敘述判斷）
function foeBadges(f){const b=(t,c)=>`<span class="bd ${c||''}">${t}</span>`;const a=[];
  if(f.aff&&AFF[f.aff])a.push(b(AFF[f.aff].n.replace(/的$/,''),'m'));
  if(f.hid)a.push(b('隱蔽','g'));
  if(f.charge)a.push(b(f.type==='arsonist'?'點燃':f.type==='collector'||(f.charge.m&&f.charge.m.gun)?'瞄準中':'蓄力中','f'));
  if(FOES[f.type].mag&&f.mag<=0)a.push(b(f.type==='quickdraw'?'彈巢空':f.type==='oldhunter'?'未裝填':'彈匣空','g'));
  if(f.hcov)a.push(b('掩體','s'));
  if(FOES[f.type].flame){if(f.near)a.push(b('逼近','f'));if(f.cool)a.push(b('加壓中','g'))}
  if(f.shell>0)a.push(b(`硬化層 ${f.shell}`,'s'));
  if(f.type==='collector'&&!f.loaded)a.push(b('未裝填','g'));
  if(f.burn>0)a.push(b(`燃燒 ${f.burn}`));if(f.stun>0)a.push(b(`暈眩 ${f.stun}`));if(f.prone)a.push(b('倒地'));
  if(f.bleed>0)a.push(b(`流血 ${f.bleed}`));if(f.weak)a.push(b('失衡'));if(f.dazzle>0)a.push(b('致盲'));
  if(f.legW)a.push(b('腿傷'));if(f.wet)a.push(b('濕透','w'));
  if(f.aff==='blind'&&f.lock&&G.fight&&G.fight.noise===f.lock&&P(f.lock))a.push(b('鎖定','f'));
  if(f.shaken)a.push(b('動搖','g'));if(f.away)a.push(b('拉開距離','g'));
  return a}
function myTurn(){const F=G&&G.fight;if(!F||!F.group||F.resolving||!teamHere(me()))return false;return F.group.includes(MYPID)&&!G.busy}
function locationDetailMarkup(Lv){
  const chapter=(CHAPTERS[Lv.ch||1]||CHAPTERS[1]).n;
  return `<span class="lv-place"><span class="lv-chapter">${esc(chapter)}　</span>${esc(Lv.n)}・${esc(Lv.sub)}</span><span class="lv-difficulty">｜${esc(DF().n)}</span>`;
}
function battlePlayerCards(){
  return G.players.map(p=>{
    const pr=PRESETS[p.kind]||GUESTS[p.kind],hp=p.dead?0:Math.max(0,p.hp),shield=Math.max(0,p.shd||0),maxShield=Math.max(shield,p.shdMax||0);
    const status=[p.dead?'死亡':p.leftBehind?'脫隊':evacWaiting(p)?'已撤離':p.down?'瀕死':p.mad?'失控':'',p.away?'離線':''];
    for(const [k,t] of [['bleed','流血'],['frac','骨折'],['held','被抓住'],['unbal','失衡'],['burn','燃燒'],['humus','腐殖'],['dazed','暈眩'],['skip','無法行動']])if(p[k])status.push(t);
    {const es=woundEntries(p);if(es.length)status.push(es.length===1?woundName(es[0][0],es[0][1]):'多處受傷')}
    if(p.stance)status.push(({block:'格擋',cover:'掩蔽'})[p.stance]||'');
    if(p.covering)status.push('掩護隊友');
    const current=G.fight.group&&!G.fight.resolving&&G.fight.group.includes(p.pid)&&!p.dead&&!p.down&&!p.away&&teamHere(p);
    return `<div class="foe battle-player ${current?'battle-current':''} ${p.dead||p.down||p.away||!teamHere(p)?'battle-inactive':''}"><div class="fpic">${pr&&pr.img?`<img data-zc-src="img/${esc(pr.img)}.webp" alt="">`:av(p,1)}</div><div class="fin"><div class="fh"><b>${esc(p.name)}</b></div><div class="fhp"><small>生命</small><div class="hpb" data-hk="p${esc(p.pid)}"><s style="width:${hp/p.max*100}%"></s><u style="width:${hp/p.max*100}%"></u></div><span>${hp}/${p.max}</span></div>${maxShield>0?`<div class="fhp"><small>護盾</small><div class="hpb battle-shield"><u style="width:${shield/maxShield*100}%"></u></div><span>${shield}/${maxShield}</span>${shield<=0?'<small>已破</small>':!shdOn(p)?'<small>離手</small>':''}</div>`:''}${rhyMarkup(p)}<div class="fk"><span>基礎防禦 ${baseDef(p)}</span>${armorOf(p)?`<span>減傷 ${armorOf(p)}</span>`:''}${strBlock(p)?`<span>近戰格擋 ${strBlock(p)}</span>`:''}</div>${status.some(Boolean)?`<div class="fst">${status.filter(Boolean).map(t=>`<span class="bd">${t}</span>`).join('')}</div>`:''}</div></div>`;
  }).join('');
}
/* v0.77.0（主人 2026-12-05 選 A＋C）：場景背景圖對照表（圖 → 場景代號）。圖只在走進對應場景時才載入（不進開局必載清單），沒有對照的場景維持原本暗底。
   301 號房：房間卡 A1、A1w、A1m、A1d、A1z 與開場事件 A2、AO2～AO5；走出房門到三樓走廊（AN）就收掉。只看 G.node，不寫進存檔。 */
const SCENE_BG={
  'img/bg_301.webp':['A1','A1w','A1m','A1d','A1z','A2','AO2','AO3','AO4','AO5'],
  'img/bg_3f_corridor.webp':['AN','A3','A3c','A4','A4d','A4e','A4f','A6d','AU','AUl','AD1','AD2','AD3','AD4','AD5','AD6','AD7','AD8','AE2','AE3','AE4','AE5','AW1','AW2','AW4','AM1','AM3','AM4','AM5','AM6','AT5'],
  'img/bg_3f_barricade.webp':['AT1'],
  'img/bg_3f_exit.webp':['A6','A6b'],
  'img/bg_3f_stairs.webp':['A6e'],
  /* v0.81.0（主人 2026-12-07 定案）：旅館二樓 9 張；BXQ（二樓・繼續翻）維持暗底 */
  'img/bg_2f_corridor_guard.webp':['B1','B2','B1w'],
  'img/bg_2f_corridor_mid.webp':['BXN','BD1','BD2','BD6'],
  'img/bg_2f_security.webp':['B2p'],
  'img/bg_2f_maple.webp':['B2m'],
  'img/bg_2f_cloakroom.webp':['BD3'],
  'img/bg_2f_bridal_door.webp':['BD5'],
  'img/bg_2f_banquet.webp':['B2x','B2w','BD4'],
  'img/bg_2f_bar.webp':['B2b'],
  'img/bg_2f_exit.webp':['B4']
};
let SCENE_BG_CUR='';
function sceneBgOf(node){for(const [p,list] of Object.entries(SCENE_BG))if(list.includes(node))return p;return ''}
/* v0.80.0（主人 2026-12-06 選 A）：換背景要有過渡。SCENE_BG_CUR＝最新的目標（連續切換時永遠以最後一個為準），SCENE_BG_SHOWN＝<img> 目前的圖。
   流程：目前的圖先淡出到暗底（transitionend，0.7 秒保險）→ 完全淡出後才換 src（新圖解碼完才換）→ 淡入；沒有背景的場景一樣先淡出完才清掉。淡出途中絕不換圖、不清圖。
   減少動態（prefers-reduced-motion）：CSS 不做轉場，程式也不等，直接到最後的樣子。 */
let SCENE_BG_SHOWN='',SCENE_BG_RUN=null,SCENE_BG_WAKE=null;
const SCENE_BG_FADE=600;
function sceneBgReduced(){try{return typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}}
/* wake：淡入途中目標又變了可以提早結束（淡入不換圖）；淡出一定要等完才可以換圖 */
function sceneBgFade(el,wake){if(sceneBgReduced())return Promise.resolve();return new Promise(ok=>{let done=false,timer=0;const fin=()=>{if(done)return;done=true;clearTimeout(timer);el.removeEventListener('transitionend',te);if(SCENE_BG_WAKE===fin)SCENE_BG_WAKE=null;ok()};if(wake)SCENE_BG_WAKE=fin;const te=e=>{if(e.target===el&&(!e.propertyName||e.propertyName==='opacity'))fin()};el.addEventListener('transitionend',te);timer=setTimeout(fin,SCENE_BG_FADE+100)})}
function sceneBgSync(){const el=$('#scbg'),im=el&&el.querySelector?el.querySelector('img'):null;if(!im)return;
  const p=G&&!G.over?sceneBgOf(G.node):'';if(p===SCENE_BG_CUR)return;SCENE_BG_CUR=p;if(p)ZC_ASSET_LOADER.bgReady(p);/* v0.82.0 T-014：記命中率（換到這張時是不是已經預先解碼好）；沒解碼好就照原本流程在暗底時解碼、再淡入 */
  if(SCENE_BG_WAKE)SCENE_BG_WAKE();sceneBgKick(el,im)}
/* 同一時間只跑一個過渡；跑完如果目標又變了（最後一刻才切換），再跑一次 */
function sceneBgKick(el,im){if(SCENE_BG_RUN)return;SCENE_BG_RUN=sceneBgRun(el,im).finally(()=>{SCENE_BG_RUN=null;if(SCENE_BG_SHOWN!==SCENE_BG_CUR||!!SCENE_BG_CUR!==el.classList.contains('on'))sceneBgKick(el,im)})}
async function sceneBgRun(el,im){
  for(let guard=0;guard<50;guard++){
    const p=SCENE_BG_CUR,on=el.classList.contains('on');
    if(SCENE_BG_SHOWN===p){if(p&&!on){el.classList.add('on');await sceneBgFade(el,true);continue}if(!p&&on){el.classList.remove('on');await sceneBgFade(el);continue}return}
    if(on){el.classList.remove('on');await sceneBgFade(el);continue}
    /* 到這裡畫面已經是暗底，才可以動 src */
    if(!p){im.removeAttribute('src');SCENE_BG_SHOWN='';continue}
    let v=null;try{v=await ZC_ASSET_LOADER.image(p,1)}catch(e){v=null}
    if(SCENE_BG_CUR!==p)continue;
    if(!v){im.removeAttribute('src');SCENE_BG_SHOWN='';SCENE_BG_CUR='';return}/* 載入失敗維持暗底；下次重繪再試（載入器自己有冷卻） */
    im.src=v.src;try{if(im.decode)await im.decode()}catch(e){}
    SCENE_BG_SHOWN=p;
  }
}
function draw(){
  ZC_ASSET_LOADER.scene();sceneBgSync();
  codexDraw();syncAmbience();syncBgmState();stgDraw();
  if(!G||!$('#app'))return;
  const m=me(),Lv=LV[G.lv]||LV.A;
  $('#lvN').textContent=G.ev!=null?'意外':(N[G.node]||{}).n||'';
  $('#lvS').innerHTML=locationDetailMarkup(Lv);
  $('#skyClock').innerHTML=skyClockMarkup();$('#weather').innerHTML=weatherMarkup();
  $('#mids').innerHTML=`<b class="clk ${isNight()?'nt':''}">${timeTxt()}</b><b class="nz">　警戒 ${G.alarm}／10</b>`;
  if(!G.fight){FTAB=null;PEND=null}
  const F=G.fight,cb=$('#cbar');
  if(F){cb.hidden=false;const pend=PEND&&myTurn();
    for(const f of F.foes)hpSet(foeHk(f),(f.dead?0:Math.max(0,f.hp))/f.max);
    fltScan(F);
    $('#foes').innerHTML=F.foes.map(f=>{const dead=f.dead||f.hp<=0;const st=dead?[]:foeBadges(f);const hp=dead?0:f.hp,hpTxt=f.hp<0?f.hp:hp;
      return `<div class="foe ${pend&&!dead?'pick':''} ${!dead&&F.cur==='f'+f.id?'tg':''} ${dead?'dead':''}" data-id="${f.id}" ${pend&&!dead?`data-tgt="${f.id}"`:''}><div class="fpic">${f.img&&!lurkHid(f)?`<img data-zc-src="${foeImg(f)}" alt="">`:'<i>?</i>'}</div><div class="fin"><div class="fh"><b>${f.n}</b></div><div class="fhp"><div class="hpb" data-hk="${foeHk(f)}"><s style="width:${Math.max(0,hp)/f.max*100}%"></s><u style="width:${Math.max(0,hp)/f.max*100}%"></u></div><span>${lurkHid(f)?'？':`${hpTxt}/${f.max}`}</span></div><div class="fk">${DF().num===0||lurkHid(f)?'':`<em>防禦 ${fDef(f)}${f.hcov?`（遠程 ${fDef(f,1)}）`:''}</em>`}${f.defDown?'護甲破損':''}</div><div class="fk fk2">${(lurkHid(f)?'弱點：？':knowTxt(f)).split('　').map(x=>`<span>${x}</span>`).join('')}</div>${dead?(f.fled?'<div class="fst"><span class="bd">離開</span></div>':''):st.length?`<div class="fst">${st.join('')}</div>`:''}</div></div>`}).join('');
    $('#order').innerHTML=`<span class="rd">${battleState()}</span>`+(F.order.length?`<span class="rd">${F.sneak?'搶先行動':`第 ${F.round} 回合`}</span>`+F.order.map((o,i)=>{if(o.k==='p'){const p=P(o.id);return `<span class="pl ${o.id===MYPID?'me':''} ${(F.group&&!F.resolving?F.group.includes(o.id):i===F.turn)?'now':''} ${p.dead||p.down||p.away||!teamHere(p)?'gone':''}" style="${MP()?`color:${p.col}`:''}">${esc(p.name)}<em>${o.init}</em></span>`}const f=F.foes[o.id];return `<span class="fo ${i===F.turn?'now':''} ${f.dead||f.hp<=0?'gone':''}">${f.n}<em>${o.init}</em></span>`}).join(''):'<span class="rd">擲骰中</span>');
    hpRun($('#foes'));fltRun($('#foes'));
  }else{cb.hidden=true;for(const k in HPA)if(k[0]==='f')delete HPA[k];fltReset()}
  for(const p of G.players)hpSet('p'+p.pid,p.dead?0:Math.max(0,p.hp)/p.max);
  if(F){const party=$('#battle-party');party.hidden=!UI.partyCards;if(UI.partyCards){const left=party.scrollLeft;party.innerHTML=battlePlayerCards();party.scrollLeft=left;hpRun(party)}}
  $('#me').hidden=true;
  {const v=$('#vig'),v2=$('#vig2'),lg=$('#log');const r=m&&!m.dead?Math.max(0,m.hp)/m.max:1,sr=m&&!m.dead?(m.mad?0:fstg(m)>=3?.2:1):1;
   v.style.opacity=r<.3?String(Math.min(1,.35+(.3-r)*2.2)):'0';v.classList.toggle('beat',r<.15);
   v2.style.opacity=sr<.35?String(Math.min(.9,.3+(.35-sr)*1.8)):'0';lg.classList.toggle('jit',sr<.25)}
  $('#tTeam').textContent=(MP()?'隊伍':'狀態')+(DD?' ▴':' ▾');if(DD)drawDD();
  let h='',T='要做什麼？',Pl='行動';const cl=cdLeft();
  if(G.over){
    creditShards();const s=G.over.sh&&G.over.sh[MYPID]||0;
    T=G.over.dead?(G.over.fire?'葬身火海':MP()?'全員倒下':(G.players[0].mad?'你失控了':'你死了')):'結局・'+G.over.n;Pl=G.over.dead?'GAME OVER':'結局';
    h=`<p class="note">擊倒 ${G.kills}　通過 ${G.levels} 個區域　${m?`等級 ${m.lv}`:''}</p>${G.players.map(q=>`<div class="sumc" style="${MP()?`border-color:${q.col}`:''}"><b>${esc(q.name)}</b><em>${runTitle(q)}</em><small>${q.dead?(q.mad?'失控':'死亡'):q.down?'倒地':q.mad?'失控':'活著'}　擊倒 ${q.kills||0}　受傷 ${q.taken||0}　治療 ${q.heal||0}${q.revives?`　救起隊友 ${q.revives}`:''}　等級 ${q.lv}</small></div>`).join('')}<p class="note" style="color:#d9c38f">獲得碎片 ${s}　（目前共 ${META.shards}）</p>`+chBtn('data-menu','回到選單','用碎片解鎖角色與背景','','')+(ROLE==='solo'?chBtn('data-again','再來一局','重新建立角色','',''):'');
  }else if(!m||m.dead){T=m&&m.dead?'你已經死了':'觀戰中';Pl='觀戰';h=`<p class="note">你可以繼續看隊友行動。</p>`}
  else if(m.leftBehind){T='等待歸隊';Pl='脫隊';h='<p class="note">你還留在原區域。隊友正在引開敵人，等他們離開這個區域，你才有機會逃出來會合。傷勢與負面狀態不會因此恢復。</p>'}
  else if(F&&evacWaiting(m)){T='安全區等待';Pl='已撤離';h='<p class="note">你已脫離戰鬥，不會再被敵人攻擊，也無法支援戰場。等待隊友結束戰鬥或撤離後會合；傷勢不會自動恢復。</p>'}
  else if(F){
    const mine=myTurn()&&!m.down;const mp=F.pend&&F.pend[MYPID];
    const waitN=F.group?F.group.filter(x=>!F.pend[x]).map(x=>esc(P(x).name)):[];
    T=mine?(mp?'已決定，等待其他人':'你的回合'):F.group&&!F.resolving?`等待 ${waitN.join('、')} 決定`:F.resolving?'結算中':'敵人行動中';Pl=cl?`${Math.ceil(cl/1000)} 秒`:'戰鬥';
    if(m.mad&&!m.down){T='你失控了';Pl='失控'}
    if(m.mad&&!m.down)h='<p class="note">你失控了，身體不聽使喚，只聽得到自己的笑聲。等隊友用鎮定劑、安撫，或把你制伏再救起來。</p>';
    else if(m.down)h='<p class="note">你倒在地上，動不了。等隊友用 AED 或腎上腺素救你，或撐到下一個區域。</p>';
    else if(!mine)h=`<p class="note">${F.group&&!F.resolving&&!F.group.includes(MYPID)?'你在這一段沒有行動。':''}輪到別人時，可以先打開背包看看。</p>`;
    else if(PEND){T='選擇目標';Pl=PEND.lab;h=targetBtns(m)}
    else h=(mp?`<p class="note">你選了：${actLabel(m,mp)}。${MP()&&waitN.length?`還在等 ${waitN.join('、')}。`:''}想改的話直接重選。</p>`:'')+fightMenu(m);
  }else if((G.phase==='roller'||G.phase==='node')&&m&&m.mad&&!m.dead){T='你失控了';Pl='失控';h='<p class="note">你失控了，身體不聽使喚，只聽得到自己的笑聲。等隊友用鎮定劑、安撫，或把你制伏再救起來。</p>'
  }else if(G.phase==='roller'){
    const c=choices()[G.pc];T=`由誰來？　${c.l}`;Pl=cl?`${Math.ceil(cl/1000)} 秒`:c.k?checkTag(c.k,c.d):'用誰身上的道具';
    const el=rollEl(c);const assist=el.length>1?2:0;const bf=c.bonusFlag&&G.flags[c.bonusFlag]?3:0;
    // v0.24.1 主人：選擲骰的人照這次檢定的屬性由高到低排；v0.29.0 要道具的選項只列身上有的人
    const ord=c.k?[...el].sort((a,b)=>(statMod(b,c.k)+checkBonus(b,c.k))-(statMod(a,c.k)+checkBonus(a,c.k))):el;
    h=ord.map(p=>{const rel=relItems(p,c);const vts=voters().filter(q=>G.rv[q.pid]===p.pid).map(q=>av(q)).join('');
      return chBtn(`data-rv="${p.pid}"`,`${av(p)} ${esc(p.name)}`,rel||'',c.k?STN[c.k]+(DF().num?` ${statMod(p,c.k)+checkBonus(p,c.k)}`:''):'','t-ck',G.busy,`<span class="vts">${vts}</span>`,G.rv[MYPID]===p.pid?'mine':'')}).join('')+
      `<p class="note">${c.k?'被選中的人擲骰，只看他自己的能力。':'只列出身上帶著需要的道具的人，用掉的會是他身上的。'}${reqList(c).length&&c.k?'只列出身上帶著需要的道具的人。':''}再點一次自己選的人可以取消。</p>`+hostCdBtn();
  }else if(G.phase==='node'){
    T='要做什麼？';Pl=cl?`${Math.ceil(cl/1000)} 秒`:MP()?'投票':'行動';
    h=choices().map((c,i)=>({c,i})).sort((a,b)=>(a.c._deepOf??a.c._searchBase??a.i)-(b.c._deepOf??b.c._searchBase??b.i)||(a.c._searchMode==='quick'?-1:0)-(b.c._searchMode==='quick'?-1:0)).map(({c,i})=>{if(!visible(c))return '';const ok=choiceOk(c);const sm=ctl().length?ctl().reduce((a,b)=>c.k&&statMod(b,c.k)+checkBonus(b,c.k)>statMod(a,c.k)+checkBonus(a,c.k)?b:a):m;
      const bf=c.bonusFlag&&G.flags[c.bonusFlag]?3:0;const assist=MP()&&ctl().length>1?2:0;
      const tag=checkTag(c.k,c.d);
      const why=!ok&&c.lock&&c.need&&!flagOk(c.need)?c.lock:!ok&&c.req&&!reqHolders(c).length?reqWhy(c):'';
      // v0.24.0 起：單向路線上不能選的點位不藏起來，變灰但點得下去（播鎖門聲、說明缺什麼）
      // v0.75.11（主人 2026-12-02）：不在 RN 的節點，選項本身有 lock 和 door（上鎖的門、櫃子）也一樣點得下去（A4.0、A4d.0、H1.1、G4.1）
      const zl=!ok&&G.ev==null&&(!!RN[G.node]||!!(c.lock&&c.door));
      const vts=MP()?voters().filter(q=>G.votes[q.pid]===i).map(q=>av(q)).join(''):'';
      const hn=G.hint&&G.hint[MYPID]&&G.hint[MYPID][i];const tl=G.told&&G.told[i];const hs=hn?`<em class="hint">你察覺：${hn}</em>`:tl?`<em class="hint">${esc(P(tl.pid).name)}說：${tl.t}</em>`:'';const why2=!ok&&c.usd&&teamUsd()<c.usd?`需要 $${c.usd}（全隊有 $${teamUsd()}）`:!ok&&c.karma&&!c.reqN&&!c.req?'他們還不夠信任你們。':!ok&&c.fat&&!able().some(q=>(q.fat||0)>=c.fat)?'還不睏':!ok&&c.reqN?'需要'+Object.entries(c.reqN).map(([k,q])=>ITEMS[k].n+' ×'+q).join('、'):'';
      return chBtn(zl?`data-lock="${i}"`:`data-ch="${i}"`,`<span class="choice-prefix">【${choiceKind(c)}】</span>`+c.l,(why||why2||choiceNote(c))+hs,tag,tag?'t-ck':'',zl?G.busy:(!ok||G.busy),vts?`<span class="vts">${vts}</span>`:'',(G.votes[MYPID]===i?'mine':'')+(zl?' locked':'')+(c.blu?' blu':'')+(c.red?' red':''))+(hn&&MP()&&!tl?`<button class="btn tellb" data-tell="${i}">告知隊友</button>`:'')}).join('')+(MP()?`<p class="note">${xpSplit()?'可以分頭做：每人各選一件，同一個地方只能一個人翻；離開、躲起來照多數決。':'多數決，同票隨機。'}再點一次自己投的選項可以取消。</p>`+hostCdBtn():'')+(G.ground.length?`<p class="note">地上有東西，打開背包可以撿。</p>`:'');
  }else if(G.phase==='shop'&&G.shop){const S=G.shop,sh=SHOPS[S.id];if(S.key!==SHOPKEY){SHOPKEY=S.key;SHOPSHUT=false;SHOPSEL=0;SHOPMODE='buy'}if(OVK==='shop')setTimeout(()=>{if(OVK==='shop')panel('shop')},0);const rd=ctl().filter(q=>S.ready[q.pid]).length;T=sh.n;Pl=`$${m.usd||0}`;
    h=chBtn('data-openshop','回到商店','看看商品、買東西、賣東西','','')+chBtn('data-shopdone',S.ready[MYPID]?'已經準備好，等其他人':'買好了，繼續',`${rd}／${ctl().length} 人準備好`,'','',!!S.ready[MYPID]);
    if(OVK==null&&!SHOPSHUT)setTimeout(()=>{if(G&&G.phase==='shop'&&OVK==null)panel('shop')},0)
  }else if(G.phase==='gw'&&G.gw){const W=G.gw,rd=ctl().filter(q=>W.ready[q.pid]).length,hasGround=!!G.ground.length;T=hasGround?'地上還有東西':'準備往前走';Pl=MP()?'等大家':'行動';
    h=chBtn('data-gwgo',W.ready[MYPID]?'已經準備好，等其他人':'繼續行動',MP()?`${rd}／${ctl().length} 人準備好`:'','','',!!W.ready[MYPID]||m.down||m.mad)+(hasGround?`<p class="note">地上有：${G.ground.map(groundName).join('、')}。</p>`:'');
  }else{T='……';Pl='';h=''}
  if(OVK==='shop'&&!(G.phase==='shop'&&G.shop))closeOv();
  if(OVK==='bag'&&!$('#ov').hidden)setTimeout(()=>{if(OVK==='bag'&&!$('#ov').hidden)panel('bag')},0);if(DD)setTimeout(()=>{if(DD)drawDD()},0);$('#chTitle').innerHTML=T;$('#chPill').textContent=Pl;$('#choices').innerHTML=h;/* v0.21.0 朋友回饋：拿掉數字鍵與 Shift 告知隊友，一律點按鈕 */
  $('#chp').classList.toggle('typing',!!G.busy);
}
function hostCdBtn(){return ROLE==='host'&&G.opts.cd==='host'&&!G.cd?chBtn('data-cdgo','開始倒數',`${G.opts.sec} 秒後以目前的票數決定`,'','t-x'):''}
function relItems(p,c){const a=[];if(c.k==='PER'&&toolOn(p,'flashlight'))a.push('手電筒');if(c.k==='PER'&&hasNightowl(p))a.push(tr(p,'j_guard')?'夜巡老手':'夜貓子');for(const k of reqList(c))if(hasI(p,k))a.push(nameOf(k));
  if(c.k==='STR'&&(hasI(p,'g:crowbar')||hasI(p,'g:fireaxe')))a.push(hasI(p,'g:crowbar')?'鐵撬':'消防斧');if(p.frac&&c.k==='AGI')a.push('骨折');return a.join('、')}
/* ---- 戰鬥選單 ---- */
function atkHands(m){return handsOf(m).map(x=>({...x,...handAtk(m,x.h),h:x.h,lab:x.lab}))}
function avgDef(){const fs=aliveF();return fs.length?fs.map(fDef):[12]}
function hitTag(m,w,h,sk){return ''}
const talN=p=>{const t=(p.traits||[]).find(x=>talDef(x));return t?talDef(t).n:'倖存者'};
// 角色技能按鈕（戰鬥中）
function cskBtns(m,hs){const k=m.skill,C=cskDef(k),left=skLeft(m,k);const tag=C.per==='fight'?(left?'每場一次':'已使用'):C.per==='area'?(left?'每區域一次':'已使用'):'不限次數';
  if(['brew','j_synth','search'].includes(k))return `<p class="note">${C.n}：${shT(C)}</p>`;
  if(C.atk){const ok=hs.filter(x=>cskOk(C,x));if(!ok.length)return `<p class="note">${C.n}：${shT(C)}（手上的武器不能用）</p>`;return ok.map(x=>chBtn(`data-fa="atk" data-h="${x.h}" data-csk="${k}"`,`${x.lab}・${C.n}`,`${x.w.n}：${shT(C)}`,tag,'t-x',!left||(x.base.kind==='gun'&&(x.g.jam||(C.shots||1)>x.g.mag))||(x.base.kind==='ranged'&&(C.shots||1)>(m.items[x.base.ammo]||0))||(x.base.cock&&x.g&&!x.g.cocked))).join('')}
  if(k==='retreat'||k==='evacroute')return G.fight.noflee?`<p class="note">${C.n}：懸在外牆上，無處可逃。</p>`:chBtn(`data-fa="flee" data-csk="${k}"`,C.n,shT(C),tag+(left?'・'+checkTag(k==='evacroute'?'CHA':'AGI',12):''),'t-dg',!left||(k==='evacroute'?G.players.some(q=>!q.dead&&!q.away&&teamHere(q)&&q.held):false));
  if(k==='aid')return able().map(t=>chBtn(`data-fa="csk" data-id="aid" data-to="${t.pid}"`,t===m?`${C.n}（自己）`:`${C.n}：${esc(t.name)}`,`生命 ${Math.max(0,t.hp)}／${t.max}${t.bleed?'，流血中':''}`,tag,'t-x',!left)).join('');
  if(k==='guardian'||k==='j_patrol'){const selfBtn=chBtn(`data-fa="csk" data-id="${k}"`,`${C.n}（自己・戒備）`,shT(C),tag,'t-x');const ts=able().filter(t=>t!==m);return selfBtn+ts.map(t=>chBtn(`data-fa="csk" data-id="${k}" data-to="${t.pid}"`,`${C.n}：${esc(t.name)}`,shT(C),tag,'t-x')).join('')}
  if(k==='soothe'||k==='j_triage'){const ts=able().filter(t=>t!==m||!m.mad);return ts.length?ts.map(t=>chBtn(`data-fa="csk" data-id="${k}" data-to="${t.pid}"`,t===m?`${C.n}（自己）`:`${C.n}：${esc(t.name)}`,`${fstgN(t)}${k==='j_triage'&&t.bleed?'・流血中':''}`,tag,'t-x',!left)).join(''):`<p class="note">${C.n}：目前沒有對象可用。</p>`}
  if(k==='grit')return chBtn('data-fa="csk" data-id="grit"',C.n,shT(C),tag,'t-x',!left||(m.hp>=m.max&&!woundEntries(m).length));
  return chBtn(`data-fa="csk" data-id="${k}"`,C.n,shT(C),tag,'t-x',!left)}
function fightMenu(m){
  const hs=atkHands(m);
  if(FTAB==='atk'){return (canDual(m)?chBtn('data-fa="dual"','左右開弓',`左右手各普通攻擊一次（${hs.map(x=>x.w.n).join('、')}）；每下命中 −1、傷害 −1，耐久與子彈照扣；第一下打倒目標時，第二下隨機轉打其他敵人`,'','t-ck'):'')+hs.map(x=>{const blocked=(x.base.kind==='gun'&&x.g&&x.g.jam&&!x.bash)||(x.base.cock&&x.g&&!x.g.cocked&&!x.bash);
      return chBtn(`data-fa="atk" data-h="${x.h}"`,`${x.lab}・${x.w.n}`,wLine(m,x.w,x.bash?null:x.g,x.h)+(blocked?'　（要先處理）':''),hitTag(m,x.w,x.h,null),'t-ck',blocked)}).join('')+`<p class="note">${dtBtn('hw')}　看武器與技能的完整說明</p>`+backBtn()}
  if(FTAB==='skill'){let h='<p class="note">武器技能　'+dtBtn('hw')+'</p>';let any=false;
    for(const x of hs){if(x.bash)continue;for(const sk of x.w.sk){any=true;const S=SKILL[sk];const un=S.uses||1,uc=(m.skUsed&&m.skUsed[sk])||0;const usd=S.per&&uc>=un;const rb=S.rhy?rhyBlock(m,S):'';h+=chBtn(`data-fa="atk" data-h="${x.h}" data-sk="${sk}"`,`${x.lab}・${S.n}`,`${x.w.n}：${shT(S)}`,S.rhy?(rb||'消耗節奏'):S.per?(usd?'已用完':un>1?`剩 ${un-uc} 次`:'每場一次'):S.prep?'':hitTag(m,x.w,x.h,sk),S.per||S.rhy?'t-x':'t-ck',!!rb||usd||(x.base.kind==='gun'&&(x.g.jam||(S.shots||1)>x.g.mag))||(x.base.kind==='ranged'&&(S.shots||1)>(m.items[x.base.ammo]||0)))}}
    if(!any)h+='<p class="note">手上的武器沒有技能。</p>';
    const pr=PRESETS[m.kind];if(pr&&pr.act){const mg=isMaggie(m),cb=mg?(m.counter?'已經擺好架勢':rhyOf(m)<1?'格鬥節奏不足':''):'';h+=(mg?rhyMarkup(m):'')+'<p class="note">角色技能</p>'+chBtn(`data-fa="${pr.act}"`,pr.actn,pr.acts||pr.actd,mg?(cb||'消耗節奏・不用掉回合'):m.actUsed?'已使用':'每場一次','t-x',mg?!!cb:m.actUsed)}
    else if(m.skill&&cskDef(m.skill))h+='<p class="note">角色技能</p>'+cskBtns(m,hs);
    let it='';
    if(hasI(m,'molotov'))it+=chBtn('data-fa="molotov"','丟燃燒瓶',hasI(m,'lighter')?`所有敵人 2d6 火焰，燃燒 2 回合　剩 ${m.items.molotov}`:'丟的人身上要有打火機（可以先跟隊友拿）','','t-dg',!hasI(m,'lighter'));
    const tu=m.tlUsed||{};
    if(hasI(m,'flashlight'))it+=chBtn('data-fa="flash"','強光照射',toolOn(m,'flashlight')?'手電筒對準一名敵人的眼睛：下一次攻擊命中 −4，不會用掉':'手電筒要先裝在特殊欄位',tu.flash?'已使用':'每場一次','t-x',!toolOn(m,'flashlight')||!!tu.flash);
    if(hasI(m,'extinguisher'))it+=chBtn('data-fa="ext"','噴滅火器',toolOn(m,'extinguisher')?`所有敵人下一次攻擊命中 −2　剩 ${m.items.extinguisher} 次`:'滅火器要先裝在特殊欄位',tu.ext?'已使用':'每場一次','t-x',!toolOn(m,'extinguisher')||!!tu.ext);
    for(const t of G.players.filter(p=>p.down&&!p.dead&&teamHere(p)))for(const k of ['aed','adrenaline'])if(hasI(m,k))it+=chBtn(`data-fa="revive" data-to="${t.pid}" data-k="${k}"`,`用${ITEMS[k].n}救${esc(t.name)}`,'會用掉這個回合','','t-x');
    if(it)h+='<p class="note">道具技能</p>'+it;
    return h+backBtn()}
  if(FTAB==='tact'){const ts=Object.keys(TACT).filter(id=>tactAvail(id,m));
    return (ts.length?ts.map(id=>{const T=TACT[id];const miss=T.item&&!itemReady(m,T.item);return chBtn(`data-fa="tact" data-id="${id}"`,T.n,T.d,checkTag(T.st,T.dc),'t-ck',miss)}).join('')+'<p class="note">對策要看現場有什麼可以利用：一場戰鬥最多出現一個，用過就沒了，會用掉回合。</p>':G.fight.tUsed[G.fight.site]?'<p class="note">這裡能利用的東西已經用掉了。</p>':'<p class="note">這裡沒有可以利用的東西。</p>')+backBtn()}
  if(FTAB==='other'){let h='';
    for(const x of handsOf(m)){const {g,w}=x;if(!g)continue;
      if(w.kind==='gun'&&g.jam)h+=chBtn(`data-fa="unjam" data-h="${x.h}"`,`${x.lab}・排除卡彈`,`${w.n}：拉動滑套退出彈殼`,'','t-x');
      if(w.kind==='gun'&&g.mag<w.mag&&(m.items[w.ammo]||0)>0)h+=chBtn(`data-fa="reload" data-h="${x.h}"`,`${x.lab}・裝填`,`${ITEMS[w.ammo].n}　剩 ${m.items[w.ammo]}${w.load?`　一次裝 ${w.load} 發`:''}`,'','t-x');
      if(w.cock&&!g.cocked)h+=chBtn(`data-fa="cock" data-h="${x.h}"`,`${x.lab}・上弦`,w.n,'','t-x')}
    for(const g of m.gear.filter(g=>g.drop==='feet'))h+=chBtn(`data-fa="pickup" data-u="${g.u}"`,`撿起${WEAP[g.id].n}`,'掉在腳邊，花一回合撿回來','','t-x');
    for(const t of G.players.filter(p=>p!==m&&!p.dead&&teamHere(p)))for(const g of t.gear.filter(g=>g.drop==='feet'))h+=chBtn(`data-fa="kick" data-to="${t.pid}" data-u="${g.u}"`,`把${WEAP[g.id].n}踢回給${esc(t.name)}`,'花一回合','','t-x');
    if(G.fight.foes.some(f=>f.hid&&f.hp>0&&!f.dead))h+=chBtn('data-fa="spot"','搜尋','找出一名躲起來的敵人，找到之後才能攻擊他；用掉這個回合',checkTag('PER',12),'t-ck');
    if(m.burn>0)h+=chBtn('data-fa="pat"','拍熄身上的火',`還會燒 ${m.burn} 次，每次生命 −2；用掉這個回合`,'','t-dg');
    if(m.held)h+=chBtn('data-fa="free"','掙脫',`被${(G.fight.foes[m.held-1]||{}).n||'感染者'}抓住了（防禦 −2、不能逃跑）：花掉這個回合就能掙脫`,'','t-dg');
    h+='<p class="note">防守（維持到你下次行動）</p>'+chBtn('data-fa="block"','格擋',`近戰防禦 +2、傷害減半，反應失敗仍有效${handsOf(m).some(x=>x.w.pole)?'，長柄再減 1':''}；力量抵抗 +2`,'','t-x')+chBtn('data-fa="cover"','掩蔽',G.fight.nocover?'這裡沒有可以躲的地方':'遠程防禦 +5、傷害減半，含囊泡反應失敗；近戰、火焰無效','','t-x',G.fight.nocover);
    for(const t of able().filter(q=>q!==m&&q.mad)){h+=chBtn(`data-fa="calm" data-to="${t.pid}"`,`安撫${esc(t.name)}`,'成功就讓他恢復意識。每場戰鬥只能試一次',checkTag('CHA',14)+(m.calmUsed?'・已使用':''),'t-ck',m.calmUsed);h+=chBtn(`data-fa="subdue" data-to="${t.pid}"`,`制伏${esc(t.name)}`,'用手上的武器打他；打倒之後救起來就會清醒，但仍在崩潰邊緣','','t-dg')}
    if(!G.fight.noflee){const hd=!!m.held;h+=chBtn('data-fa="flee"','逃跑',hd?'你被抓住了，現在跑不掉':'只判定自己；成功先到安全區等待，失敗消耗行動。不限次數',checkTag('AGI',12),'t-dg',hd)}
    else h+='<p class="note">懸在外牆上，無處可逃。</p>';
    return h+backBtn()}
  const nt=Object.keys(TACT).filter(id=>tactAvail(id,m)).length;
  const hasOther=m.held||G.fight.foes.some(f=>f.hid&&f.hp>0&&!f.dead)||handsOf(m).some(x=>x.g&&((x.w.kind==='gun'&&(x.g.jam||(x.g.mag<x.w.mag&&m.items[x.w.ammo])))||(x.w.cock&&!x.g.cocked)))||m.gear.some(g=>g.drop==='feet');
  return `<div class="fmenu">${chBtn('data-ftab="atk"','普通攻擊',hs.map(x=>`${x.lab} ${x.w.n}`).join('／'),'','')}${chBtn('data-ftab="skill"','技能','武器、角色、道具技能','','')}${chBtn('data-ftab="tact"','對策',nt?`這裡有 ${nt} 種可以利用`:'看看環境和道具','','',false)}${chBtn('data-open="bag"','物品','用藥、換武器、穿裝備','','')}${chBtn('data-ftab="other"','行動',m.burn>0?'身上著火：拍熄、防守…':m.held?'被抓住了：掙脫、防守…':G.fight.foes.some(f=>f.hid&&f.hp>0&&!f.dead)?'搜尋、防守、協助隊友…':able().some(q=>q.mad)?'有隊友失控了：安撫、制伏…':hasOther?'裝填、撿武器、防守、逃跑…':'格擋、掩蔽、逃跑','','',false,'',m.held||able().some(q=>q.mad)?'mine':'')}</div>`}
function actLabel(m,a){if(a.a==='csk')return (cskDef(a.id)?cskDef(a.id).n:a.id)+(a.to&&P(a.to)?' → '+esc(P(a.to).name):'');if(a.a==='flee'&&a.csk)return cskDef(a.csk)?cskDef(a.csk).n:'逃跑';if(a.a==='atk'){const x=handsOf(m).find(y=>y.h===(a.h||'R'));return (x?x.lab+'・':'')+(a.csk&&cskDef(a.csk)?cskDef(a.csk).n:a.sk?SKILL[a.sk].n:'普通攻擊')+(a.t!=null&&G.fight.foes[a.t]?' → '+G.fight.foes[a.t].n:'')}if(a.a==='tact')return TACT[a.id].n;return {reload:'裝填',unjam:'排除卡彈',cock:'上弦',pickup:'撿起武器',kick:'踢回武器',molotov:'丟燃燒瓶',ext:'噴滅火器',flash:'強光照射',flee:'逃跑',free:'掙脫',use:'使用物品',revive:'救隊友',equip:'換武器',guard:'格擋',block:'格擋',cover:'掩蔽',dual:'左右開弓',calm:'安撫隊友',subdue:'制伏隊友'}[a.a]||a.a}
const backBtn=()=>chBtn('data-ftab=""','返回','回到上一層','','');
function targetBtns(m){const a=PEND.a;let w=null,sk=a.sk;if(a.a==='atk'){const x=atkHands(m).find(y=>y.h===(a.h||'R'));w=x.w}
  return aliveF().map(f=>{let tag='';if(w&&DF().num){const st=bestSt(m,w.st);tag=`命中 ${f.prone?100:hitPct(statMod(m,st)+hitBonus(m,a.h||'R',w,sk),fDef(f,w.kind!=='melee'))}%`}
    return chBtn(`data-tgt="${f.id}"`,f.n,`生命 ${f.hp}/${f.max}　${DF().num===0?'':`防禦 ${fDef(f,w&&w.kind!=='melee')}　`}${knowTxt(f)}`,'','')}).join('')+chBtn('data-cancel','返回','重新選擇行動','','')}
function needTarget(a){if(a.a==='atk'){const sk=a.sk;if(sk&&SKILL[sk].all)return false;const x=atkHands(me()).find(y=>y.h===(a.h||'R'));if(x&&x.w.kind==='spray')return false;if(sk&&SKILL[sk].prep)return false}
  if(a.a==='csk')return a.id==='awe'&&aliveF().length>1;
  if(a.a==='tact'){const T=TACT[a.id];if(!T.one)return false;return aliveF().filter(f=>T.foes.includes(f.type)).length>1}
  return (a.a==='atk'||a.a==='flash'||a.a==='dual')&&aliveF().length>1}
