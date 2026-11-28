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
  return `${w.dt.map(x=>DT[x]).join('＋')}｜命中看${w.st.map(s=>STN[s]).join('或')}${w.hit?`（準度 ${w.hit>0?'+':'−'}${Math.abs(w.hit)}）`:''}｜傷害 ${d}（${w.ds?'看'+STN[w.ds]:'不看能力'}）${w.heavy?`｜力量 ${w.heavy} 以下命中 −2`:''}${g&&g.dur!=null?`｜耐久 ${g.dur}／${WEAP[g.id].dur}`:''}${w.kind==='gun'&&g?`｜彈匣 ${g.mag}／${w.mag}`:''}${w.ammo&&w.kind==='ranged'?`｜${ITEMS[w.ammo].n} ${p.items[w.ammo]||0}`:''}${g&&g.hot?'｜<span class="bad">機匣上有他們的編號</span>':''}`}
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
    return `<div class="foe battle-player ${current?'battle-current':''} ${p.dead||p.down||p.away||!teamHere(p)?'battle-inactive':''}"><div class="fpic">${pr&&pr.img?`<img data-zc-src="img/${esc(pr.img)}.webp" alt="">`:av(p,1)}</div><div class="fin"><div class="fh"><b>${esc(p.name)}</b></div><div class="fhp"><small>生命</small><div class="hpb" data-hk="p${esc(p.pid)}"><s style="width:${hp/p.max*100}%"></s><u style="width:${hp/p.max*100}%"></u></div><span>${hp}/${p.max}</span></div>${maxShield>0?`<div class="fhp"><small>護盾</small><div class="hpb battle-shield"><u style="width:${shield/maxShield*100}%"></u></div><span>${shield}/${maxShield}</span>${shield<=0?'<small>已破</small>':!shdOn(p)?'<small>離手</small>':''}</div>`:''}<div class="fk"><span>基礎防禦 ${baseDef(p)}</span>${armorOf(p)?`<span>減傷 ${armorOf(p)}</span>`:''}${strBlock(p)?`<span>近戰格擋 ${strBlock(p)}</span>`:''}</div>${status.some(Boolean)?`<div class="fst">${status.filter(Boolean).map(t=>`<span class="bd">${t}</span>`).join('')}</div>`:''}</div></div>`;
  }).join('');
}
function draw(){
  ZC_ASSET_LOADER.scene();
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
    $('#foes').innerHTML=F.foes.map(f=>{const dead=f.dead||f.hp<=0;const st=dead?[]:foeBadges(f);const hp=dead?0:f.hp;
      return `<div class="foe ${pend&&!dead?'pick':''} ${!dead&&F.cur==='f'+f.id?'tg':''} ${dead?'dead':''}" data-id="${f.id}" ${pend&&!dead?`data-tgt="${f.id}"`:''}><div class="fpic">${f.img&&!lurkHid(f)?`<img data-zc-src="${foeImg(f)}" alt="">`:'<i>?</i>'}</div><div class="fin"><div class="fh"><b>${f.n}</b></div><div class="fhp"><div class="hpb" data-hk="${foeHk(f)}"><s style="width:${Math.max(0,hp)/f.max*100}%"></s><u style="width:${Math.max(0,hp)/f.max*100}%"></u></div><span>${lurkHid(f)?'？':`${hp}/${f.max}`}</span></div><div class="fk">${DF().num===0||lurkHid(f)?'':`<em>防禦 ${fDef(f)}${f.hcov?`（遠程 ${fDef(f,1)}）`:''}</em>`}${f.defDown?'護甲破損':''}</div><div class="fk fk2">${(lurkHid(f)?'弱點：？':knowTxt(f)).split('　').map(x=>`<span>${x}</span>`).join('')}</div>${dead?(f.fled?'<div class="fst"><span class="bd">離開</span></div>':''):st.length?`<div class="fst">${st.join('')}</div>`:''}</div></div>`}).join('');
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
    else h=(G.fight.sneak?'<p class="note">搶先行動：第 1 回合之前多做一次，什麼行動都可以。</p>':'')/* v0.66.0 */+(mp?`<p class="note">你選了：${actLabel(m,mp)}。${MP()&&waitN.length?`還在等 ${waitN.join('、')}。`:''}想改的話直接重選。</p>`:'')+fightMenu(m);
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
      // v0.24.0：區域裡不能選的點位不藏起來，變灰但點得下去（播鎖門聲、說明缺什麼）
      const zl=!ok&&(!!ZN[G.node]||!!RN[G.node])&&G.ev==null;const zs=zNote(c);
      const vts=MP()?voters().filter(q=>G.votes[q.pid]===i).map(q=>av(q)).join(''):'';
      const hn=G.hint&&G.hint[MYPID]&&G.hint[MYPID][i];const tl=G.told&&G.told[i];const hs=hn?`<em class="hint">你察覺：${hn}</em>`:tl?`<em class="hint">${esc(P(tl.pid).name)}說：${tl.t}</em>`:'';const why2=!ok&&c.usd&&teamUsd()<c.usd?`需要 $${c.usd}（全隊有 $${teamUsd()}）`:!ok&&c.karma&&!c.reqN&&!c.req?'他們還不夠信任你們。':!ok&&c.fat&&!able().some(q=>(q.fat||0)>=c.fat)?'還不睏':!ok&&c.reqN?'需要'+Object.entries(c.reqN).map(([k,q])=>ITEMS[k].n+' ×'+q).join('、'):'';
      return chBtn(zl?`data-lock="${i}"`:`data-ch="${i}"`,`<span class="choice-prefix">【${choiceKind(c)}】</span>`+c.l,(zs&&zs!==why?`<b class="zst">${zs}</b>`:'')+(why||why2||choiceNote(c))+hs,tag,tag?'t-ck':'',zl?G.busy:(!ok||G.busy),vts?`<span class="vts">${vts}</span>`:'',(G.votes[MYPID]===i?'mine':'')+(zl?' locked':'')+(c.blu?' blu':''))+(hn&&MP()&&!tl?`<button class="btn tellb" data-tell="${i}">告知隊友</button>`:'')}).join('')+(MP()?`<p class="note">${xpSplit()?'可以分頭做：每人各選一件，同一個地方只能一個人翻；離開、躲起來照多數決。':'多數決，同票隨機。'}再點一次自己投的選項可以取消。</p>`+hostCdBtn():'')+(G.ground.length?`<p class="note">地上有東西，打開背包可以撿。</p>`:'');
  }else if(G.phase==='shop'&&G.shop){const S=G.shop,sh=SHOPS[S.id];if(S.key!==SHOPKEY){SHOPKEY=S.key;SHOPSHUT=false;SHOPSEL=0;SHOPMODE='buy'}if(OVK==='shop')setTimeout(()=>{if(OVK==='shop')panel('shop')},0);const rd=ctl().filter(q=>S.ready[q.pid]).length;T=sh.n;Pl=`$${m.usd||0}`;
    h=chBtn('data-openshop','回到商店','看看商品、買東西、賣東西','','')+chBtn('data-shopdone',S.ready[MYPID]?'已經準備好，等其他人':'買好了，繼續',`${rd}／${ctl().length} 人準備好`,'','',!!S.ready[MYPID]);
    if(OVK==null&&!SHOPSHUT)setTimeout(()=>{if(G&&G.phase==='shop'&&OVK==null)panel('shop')},0)
  }else if(G.phase==='gw'&&G.gw){const W=G.gw,rd=ctl().filter(q=>W.ready[q.pid]).length;T='地上還有東西';Pl=MP()?'等大家':'行動';
    h=chBtn('data-open="bag"','打開背包','撿地上的東西','','',false)+chBtn('data-gwgo',W.ready[MYPID]?'已經準備好，等其他人':'繼續往前',MP()?`${rd}／${ctl().length} 人準備好`:'','','',!!W.ready[MYPID]||m.down||m.mad)+`<p class="note">地上有：${G.ground.map(groundName).join('、')}。</p>`;
  }else{T='……';Pl='';h=''}
  if(OVK==='shop'&&!(G.phase==='shop'&&G.shop))closeOv();
  if(OVK==='bag'&&!$('#ov').hidden)setTimeout(()=>{if(OVK==='bag'&&!$('#ov').hidden)panel('bag')},0);if(DD)setTimeout(()=>{if(DD)drawDD()},0);$('#chTitle').innerHTML=T;$('#chPill').textContent=Pl;$('#choices').innerHTML=h;/* v0.21.0 朋友回饋：拿掉數字鍵與 Shift 告知隊友，一律點按鈕 */
  $('#chp').classList.toggle('typing',!!G.busy);
}
function hostCdBtn(){return ROLE==='host'&&G.opts.cd==='host'&&!G.cd?chBtn('data-cdgo','開始倒數',`${G.opts.sec} 秒後以目前的票數決定`,'','t-x'):''}
function relItems(p,c){const a=[];if(c.k==='PER'&&toolOn(p,'flashlight'))a.push('手電筒');if(c.k==='PER'&&tr(p,'nightowl'))a.push('夜貓子');for(const k of reqList(c))if(hasI(p,k))a.push(nameOf(k));
  if(c.k==='STR'&&(hasI(p,'g:crowbar')||hasI(p,'g:fireaxe')))a.push(hasI(p,'g:crowbar')?'鐵撬':'消防斧');if(p.frac&&c.k==='AGI')a.push('骨折');return a.join('、')}
/* ---- 戰鬥選單 ---- */
function atkHands(m){return handsOf(m).map(x=>({...x,...handAtk(m,x.h),h:x.h,lab:x.lab}))}
function avgDef(){const fs=aliveF();return fs.length?fs.map(fDef):[12]}
function hitTag(m,w,h,sk){return ''}
const talN=p=>{const t=(p.traits||[]).find(x=>TALENT[x]);return t?TALENT[t].n:'倖存者'};
// 角色技能按鈕（戰鬥中）
function cskBtns(m,hs){const k=m.skill,C=CSKILL[k],left=skLeft(m,k);const tag=C.per==='fight'?(left?'每場一次':'已使用'):C.per==='area'?(left?'每區域一次':'已使用'):'不限次數';
  if(C.auto||k==='brew')return `<p class="note">${C.n}：${C.d}</p>`;
  if(C.atk){const ok=hs.filter(x=>cskOk(C,x));if(!ok.length)return `<p class="note">${C.n}：${C.d}（手上的武器不能用）</p>`;return ok.map(x=>chBtn(`data-fa="atk" data-h="${x.h}" data-csk="${k}"`,`${x.lab}・${C.n}`,`${x.w.n}：${C.d}`,tag,'t-x',!left||(x.base.kind==='gun'&&(x.g.jam||(C.shots||1)>x.g.mag))||(x.base.kind==='ranged'&&(C.shots||1)>(m.items[x.base.ammo]||0))||(x.base.cock&&x.g&&!x.g.cocked))).join('')}
  if(k==='retreat'||k==='evacroute')return G.fight.noflee?`<p class="note">${C.n}：懸在外牆上，無處可逃。</p>`:chBtn(`data-fa="flee" data-csk="${k}"`,C.n,C.d,tag+(left?'・'+checkTag(k==='evacroute'?'CHA':'AGI',12):''),'t-dg',!left||(k==='evacroute'?G.players.some(q=>!q.dead&&!q.away&&teamHere(q)&&q.held):!!m.held));
  if(k==='aid')return able().map(t=>chBtn(`data-fa="csk" data-id="aid" data-to="${t.pid}"`,t===m?`${C.n}（自己）`:`${C.n}：${esc(t.name)}`,`生命 ${Math.max(0,t.hp)}／${t.max}${t.bleed?'，流血中':''}`,tag,'t-x',!left)).join('');
  if(k==='guardian'){const ts=able().filter(t=>t!==m);return ts.length?ts.map(t=>chBtn(`data-fa="csk" data-id="guardian" data-to="${t.pid}"`,`${C.n}：${esc(t.name)}`,C.d,tag,'t-x')).join(''):`<p class="note">${C.n}：身邊沒有可以掩護的隊友。</p>`}
  if(k==='soothe'){const ts=able().filter(t=>t!==m);return ts.length?ts.map(t=>chBtn(`data-fa="csk" data-id="soothe" data-to="${t.pid}"`,`${C.n}：${esc(t.name)}`,`${fstgN(t)}`,tag,'t-x',!left)).join(''):`<p class="note">${C.n}：身邊沒有隊友。</p>`}
  return chBtn(`data-fa="csk" data-id="${k}"`,C.n,C.d,tag,'t-x',!left)}
function fightMenu(m){
  const hs=atkHands(m);
  if(FTAB==='atk'){return (canDual(m)?chBtn('data-fa="dual"','雙持攻擊',`左右手各普通攻擊一次（${hs.map(x=>x.w.n).join('、')}）；每下命中 −1、傷害 −1，耐久與子彈照扣`,'','t-ck'):'')+hs.map(x=>{const blocked=(x.base.kind==='gun'&&x.g&&x.g.jam&&!x.bash)||(x.base.cock&&x.g&&!x.g.cocked&&!x.bash);
      return chBtn(`data-fa="atk" data-h="${x.h}"`,`${x.lab}・${x.w.n}`,wLine(m,x.w,x.bash?null:x.g,x.h)+(blocked?'　（要先處理）':''),hitTag(m,x.w,x.h,null),'t-ck',blocked)}).join('')+backBtn()}
  if(FTAB==='skill'){let h='<p class="note">武器技能</p>';let any=false;
    for(const x of hs){if(x.bash)continue;for(const sk of x.w.sk){any=true;const S=SKILL[sk];const un=S.uses||1,uc=(m.skUsed&&m.skUsed[sk])||0;const usd=S.per&&uc>=un;h+=chBtn(`data-fa="atk" data-h="${x.h}" data-sk="${sk}"`,`${x.lab}・${S.n}`,`${x.w.n}：${S.d}`,S.per?(usd?'已用完':un>1?`剩 ${un-uc} 次`:'每場一次'):S.prep?'':hitTag(m,x.w,x.h,sk),S.per?'t-x':'t-ck',usd||(x.base.kind==='gun'&&(x.g.jam||(S.shots||1)>x.g.mag))||(x.base.kind==='ranged'&&(S.shots||1)>(m.items[x.base.ammo]||0)))}}
    if(!any)h+='<p class="note">手上的武器沒有技能。</p>';
    const pr=PRESETS[m.kind];if(pr&&pr.act){h+='<p class="note">角色技能</p>'+chBtn(`data-fa="${pr.act}"`,pr.actn,pr.actd,m.actUsed?'已使用':'每場一次','t-x',m.actUsed)}
    else if(m.skill&&CSKILL[m.skill])h+='<p class="note">角色技能</p>'+cskBtns(m,hs);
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
function actLabel(m,a){if(a.a==='csk')return CSKILL[a.id].n+(a.to&&P(a.to)?' → '+esc(P(a.to).name):'');if(a.a==='flee'&&a.csk)return CSKILL[a.csk]?CSKILL[a.csk].n:'逃跑';if(a.a==='atk'){const x=handsOf(m).find(y=>y.h===(a.h||'R'));return (x?x.lab+'・':'')+(a.csk?CSKILL[a.csk].n:a.sk?SKILL[a.sk].n:'普通攻擊')+(a.t!=null&&G.fight.foes[a.t]?' → '+G.fight.foes[a.t].n:'')}if(a.a==='tact')return TACT[a.id].n;return {reload:'裝填',unjam:'排除卡彈',cock:'上弦',pickup:'撿起武器',kick:'踢回武器',molotov:'丟燃燒瓶',ext:'噴滅火器',flash:'強光照射',flee:'逃跑',free:'掙脫',use:'使用物品',revive:'救隊友',equip:'換武器',guard:'格擋',block:'格擋',cover:'掩蔽',dual:'雙持攻擊',calm:'安撫隊友',subdue:'制伏隊友'}[a.a]||a.a}
const backBtn=()=>chBtn('data-ftab=""','返回','回到上一層','','');
function targetBtns(m){const a=PEND.a;let w=null,sk=a.sk;if(a.a==='atk'){const x=atkHands(m).find(y=>y.h===(a.h||'R'));w=x.w}
  return aliveF().map(f=>{let tag='';if(w&&DF().num){const st=bestSt(m,w.st);tag=`命中 ${f.prone?100:hitPct(statMod(m,st)+hitBonus(m,a.h||'R',w,sk),fDef(f,w.kind!=='melee'))}%`}
    return chBtn(`data-tgt="${f.id}"`,f.n,`生命 ${f.hp}/${f.max}　${DF().num===0?'':`防禦 ${fDef(f,w&&w.kind!=='melee')}　`}${knowTxt(f)}`,'','')}).join('')+chBtn('data-cancel','返回','重新選擇行動','','')}
function needTarget(a){if(a.a==='atk'){const sk=a.sk;if(sk&&SKILL[sk].all)return false;const x=atkHands(me()).find(y=>y.h===(a.h||'R'));if(x&&x.w.kind==='spray')return false;if(sk&&SKILL[sk].prep)return false}
  if(a.a==='csk')return a.id==='awe'&&aliveF().length>1;
  if(a.a==='tact'){const T=TACT[a.id];if(!T.one)return false;return aliveF().filter(f=>T.foes.includes(f.type)).length>1}
  return (a.a==='atk'||a.a==='flash'||a.a==='dual')&&aliveF().length>1}
/* ---- 小隊下拉 ---- */
// v0.21.0 朋友回饋：隊伍欄看得到隊友的屬性（方便分工配點）、目前選了什麼、告知了什麼
function statWhy(p){const a=statEffects(p);return a.length?`<p class="note">目前影響（條件解除後恢復）：${a.map(effectText).map(esc).join('；')}</p>`:''}
// v0.21.0 朋友回饋：這一局做出來過的配方列在合成旁邊（只限這一局，新的一局清空，不跨局）
function knownTxt(){const ks=(G.known||[]).map(id=>RECIPES.find(r=>r.id===id)).filter(r=>r&&!r.special);return ks.length?`<div class="note" style="margin-top:8px"><b>這一局做過的</b><br>${ks.map(r=>esc(recipeText(r))).join('<br>')}</div>`:''}
function teamExtra(p){const effects=statEffects(p);const at=Object.keys(STN).map(s=>{const v=statMod(p,s),b=p.st[s]||0;const why=effects.filter(e=>!e.check&&e.mods[s]).map(e=>esc(e.label)+' '+sgn(e.mods[s])).join('、');return `<span>${STN[s]} ${b}${v!==b?`<em class="bad">→${v}</em><small>（${why}）</small>`:''}</span>`}).join('');
  let ch='';if(G.fight&&G.fight.pend&&G.fight.pend[p.pid]){try{ch=actLabel(p,G.fight.pend[p.pid])}catch(e){ch='已選好'}}
  else if(G.votes&&G.votes[p.pid]!=null){const b=document.querySelector(`#choices [data-ch="${G.votes[p.pid]}"] .cl`);ch=b?b.textContent:'已投票'}
  const tl=Object.values(G.told||{}).filter(x=>x.pid===p.pid).map(x=>x.t);
  return `<div class="chips"><span>現金 $${p.usd||0}</span></div><div class="chips tat">${at}${p.pts?`<span style="color:var(--gold)">可加點 ${p.pts}</span>`:''}</div>${ch?`<div class="chips"><span>選了：${esc(ch)}</span></div>`:''}${tl.length?`<div class="chips"><span>告知：「${esc(tl[tl.length-1])}」</span></div>`:''}${woundPanel(p)}`}
function drawDD(){const d=$('#tdd');if(!G){d.hidden=true;return}
  d.innerHTML=[...G.players].sort((a,b)=>(b.pid===MYPID)-(a.pid===MYPID)).map(p=>`<div class="tcard ${p.down?'dn':''} ${p.dead?'dd':''}">${av(p,1)}<div><div class="nm2"><b>${esc(p.name)}</b>${tallyMk(p,'sm')}<small>Lv${p.lv}　${roleN(p)}${MP()&&p.pid===MYPID?'（你）':''}　${p.dead?'死亡':p.leftBehind?'脫隊・等待離開區域':evacWaiting(p)?'已撤離・安全區等待':p.down?'瀕死':p.mad?'<span class="bad">失控</span>':''}</small></div>
   <div class="b2">${bar('hp','生命',Math.max(0,p.hp),p.max,' '+vbd(p.hp<p.max*.4,hpStg(p)),'p'+p.pid)}${shdBar(p,' ')}${bar('fe fs'+fstg(p),'壓力',fstg(p),4,` ${fstgN(p)}`)}${bar('in','感染',p.inf,100,' '+vbd(p.inf>=40,infStg(p)))}${bar('hu','飢餓',p.hun,10,' '+vbd(p.hun<=3,hunStg(p)))}${bar('th','口渴',p.thi,10,' '+vbd(p.thi<=3,thiStg(p)))}${bar('fg','疲勞',p.fat||0,8,' '+vbd((p.fat||0)>=4,fatStg(p)))}</div>
   <div class="chips"><span>${handTxt(p)}</span>${p.bleed?`<span class="bad">${p.bleed>1?'重度流血':'流血'}</span>`:''}${p.unbal?'<span class="bad">失衡</span>':''}${p.frac?'<span class="bad">骨折</span>':''}${p.humus?`<span class="bad">腐殖 ${p.humus}</span>`:''}${p.burn?`<span class="bad">燃燒 ${p.burn}</span>`:''}${p.held?'<span class="bad">被抓住</span>':''}${G.alarm&&p.pid===MYPID?`<span>警戒 ${G.alarm}／10</span>`:''}${p.pts&&p.pid===MYPID?`<span style="color:var(--gold)">可加點 ${p.pts}</span>`:''}</div>${teamExtra(p)}</div></div>`).join('');d.hidden=false;hpRun(d)}
/* ---- 面板 ---- */
function renderLog(){const l=$('#log');if(!l)return;l.innerHTML=LOG.filter(([h,c])=>c!=='hd'||h&&!/^[\s—─–-]+$/.test(h)).map(([h,c])=>`<p class="${c}">${h}</p>`).join('');scrollLog()}
function openOv(h){const box=$('#ov .box');const st=box?box.scrollTop:0;const lists=[...document.querySelectorAll('#ov .scr2, #ov .codex-body')].map(e=>e.scrollTop);
  $('#ov').innerHTML=`<div class="box wide">${h}</div>`;$('#ov').hidden=false;hpRun($('#ov'));
  if(OVK===OVK_LAST){const nb=$('#ov .box');if(nb)nb.scrollTop=st;[...document.querySelectorAll('#ov .scr2, #ov .codex-body')].forEach((e,i)=>{if(lists[i]!=null)e.scrollTop=lists[i]})}OVK_LAST=OVK}
function closeOv(){$('#ov').hidden=true;OVK=null;OVK_LAST=null}
let SEL=null,SLOTS=[],CMSG='',OVK=null,OVK_LAST=null,FIXK=null,SHOPSEL=0,SHOPMODE='buy',SHOPSHUT=false,SHOPKEY=null;
function craftMsg(t,ok){CMSG=t;if(ok)SLOTS=[];if(OVK==='craft')panel('craft');else if(OVK==='bag'){toast(t);panel('bag')}}
// 左欄：角色資料
function sheet(m){
  const pr=PRESETS[m.kind]||GUESTS[m.kind];const nx=XPT[m.lv-1];
  const ab=[];if(pr){ab.push(`<b>${pr.p}</b>　${pr.pd}`,`<b>${pr.actn}</b>　${pr.actd}`)}for(const t of m.traits)if(TALENT[t])ab.push(`<b>天賦・${TALENT[t].n}</b>　${TALENT[t].d}`);
  if(m.skill&&CSKILL[m.skill]){const C=CSKILL[m.skill];const left=skLeft(m,m.skill);ab.push(`<b>技能・${C.n}</b>　${C.d}${C.per!=='free'?`　<small>${{fight:'每場一次',area:'每區域一次'}[C.per]}${left?'':'（已使用）'}</small>`:''}`);
    const can=teamHere(m)&&G.phase!=='fight'&&!G.busy&&!m.down&&!m.dead;if(!G.fight&&m.skill==='brew')ab.push(ibt('data-brew','臨時調配：做一個燃燒瓶',!left,can));if(!G.fight&&m.skill==='soothe')ab.push(able().filter(q=>q!==m).map(q=>ibt(`data-soothe="${q.pid}"`,'讓'+esc(q.name)+'冷靜下來',!left,can)).join(''))}
  if(m.kind==='dar'&&!G.fight){const can=G.phase==='node'&&!G.busy&&!m.down&&!m.dead&&G.ev==null;const cd=(m.darCd||0)>(G.clock||0);ab.push(ibt('data-bridge',cd?'靈界的橋樑：「祂」還沒有回應':'靈界的橋樑：請「祂」指路',cd||(G.dar&&G.dar.node===G.node),can))}
  if(pr&&pr.xd)ab.push(`<small>${pr.xd}</small>`);
  return `<div class="sheet"><div class="hd">${av(m,1)}<div><b>${esc(m.name)}</b><div class="ab">${roleN(m)}</div></div></div>
  ${vitBars(m)}
  <div class="kv"><span>等級</span><b class="lvt">${m.lv}　${tallyMk(m)}${m.pts?`　<b style="color:var(--gold)">可分配 ${m.pts} 點</b>`:''}</b>
  <span>防禦</span><b>${baseDef(m)}（10＋敏捷÷2）</b>${strBlock(m)?`<span>格擋</span><b>近戰減傷 ${strBlock(m)}</b>`:''}<span>減傷</span><b>${armorOf(m)}</b>${lvHit(m)?`<span>等級加成</span><b>命中 +${lvHit(m)}</b>`:''}<span>美金</span><b>$${m.usd||0}</b></div>
  <div>${(()=>{const R=rulerR(Object.keys(STN).map(s=>m.st[s]));return Object.keys(STN).map(s=>{const b=statMod(m,s)-m.st[s],bo=(m.bon&&m.bon[s])||0,c=lvCost(m,s);return `<div class="attr"><span>${STN[s]}</span>${ruler(stBase(m,s),bo,R)}<span>${bo?`${stBase(m,s)}＋${bo}＝${m.st[s]}`:m.st[s]}${b?(b>0?' +':' ')+b+'＝'+statMod(m,s):''}</span>${m.pts?`<button class="btn" data-lvl="${s}" ${m.pts<c||stBase(m,s)>=stCap(m,s)?'disabled':''}>＋${c>1?c:''}</button>`:'<span></span>'}</div>`}).join('')})()}${statWhy(m)}${m.pts?'<p class="note">每 +1：0～4 花 1 點、5～9 花 2 點、10～14 花 3 點，依此類推。</p>':''}</div>
  <div class="ab">${ab.join('<br>')}</div></div>`}
const ibt=(attr,l,dis,can)=>`<button class="btn" ${attr} ${dis||!can?'disabled':''}>${l}</button>`;
// 中欄：裝備欄（右手、左手、頭、身體、手臂、腿），一條一條列
function eqCol(m,inF,can){
  const hs=handsOf(m);const R=handW(m,'R'),L=handW(m,'L');const both=R.g&&L.g&&R.g.u===L.g.u;
  const wrow=(lab,x,h)=>{const g=x.g;return `<div class="erow ${g?'on':''}"><span class="sl">${lab}</span>${itemIco(g&&g.id)}<div class="in"><b>${g?x.w.n:'空手'}</b><small>${g?wLine(m,x.w,g,h):'拳頭　'+ddTxt(m,WEAP.fist,null)}</small></div>${g&&!g.drop?`<div class="eacts">${ibt(`data-uneq="${g.u}"`,'收起',0,can)}${!inF?ibt(`data-dropg="${g.u}"`,'放到地上',0,can):''}</div>`:''}</div>`};
  let h=`<div class="cat">裝備</div>`;
  if(both)h+=wrow('雙手',R,'R');else{h+=wrow('右手',R,'R');h+=wrow('左手',L,'L')}
  for(const s of EQS){const e=m.eq&&m.eq[s];const it=e&&ITEMS[e.k];
    h+=`<div class="erow ${e?'on':''}"><span class="sl">${SLOTN[s]}</span>${itemIco(e&&e.k)}<div class="in"><b>${it?it.n:'—'}</b><small>${it?(e.k==='gasmask'?mfTxt(m)+`｜背包濾罐 ${m.items.filter||0}`:`減傷 ${it.armor}${it.dur?`｜耐久 ${e.dur}／${it.dur}`:''}`):'沒有穿東西'}</small></div>${e&&!inF?ibt(`data-unwear="${s}"`,'脫下',0,can):''}</div>`}
  if(canDual(m))h+='<p class="note">左右手都拿著單手武器：戰鬥中可以雙持攻擊。</p>';
  return h}
// v0.27.0 裝備頁右欄：道具欄兩格（v0.29.0 改名特殊欄位）＋能裝的道具＋還沒穿的防具、沒拿在手上的武器
function toolCol(m,inF,can){if(!Array.isArray(m.tl))m.tl=[null,null];
  let h=`<div class="cat">特殊欄位（${TOOLN} 格）</div><p class="note">${inF?'戰鬥中換道具會用掉這一回合。':'只放有戰鬥技能的道具：手電筒、滅火器要裝在這裡才用得上。打火機、照片放在背包就能用。'}</p>`;
  for(let i=0;i<TOOLN;i++){const k=m.tl[i]&&hasI(m,m.tl[i])?m.tl[i]:null;const it=k&&ITEMS[k];
    h+=`<div class="erow ${k?'on':''}"><span class="sl">特殊 ${i+1}</span>${itemIco(k)}<div class="in"><b>${it?it.n+(m.items[k]>1?`　×${m.items[k]}`:''):'—'}</b><small>${it?it.d:'空著'}</small></div>${k?ibt(`data-tooloff="${i}"`,'收起',0,can):''}</div>`}
  const cand=TOOLK.filter(k=>hasI(m,k)&&!toolOn(m,k));
  if(cand.length){h+='<div class="cat">背包裡能裝的道具</div>';const free=m.tl.findIndex(x=>!x||!hasI(m,x));
    for(const k of cand)h+=`<div class="irow">${itemIco(k)}<div class="in"><b>${ITEMS[k].n}${m.items[k]>1?`　×${m.items[k]}`:''}</b><small>${ITEMS[k].d}</small></div><div class="iops">${free>=0?ibt(`data-tool="${k}" data-s="${free}"`,'裝上',0,can):Array.from({length:TOOLN},(_,i)=>ibt(`data-tool="${k}" data-s="${i}"`,`換掉特殊 ${i+1}`,0,can)).join('')}</div></div>`}
  const wears=Object.keys(m.items).filter(k=>m.items[k]>0&&ITEMS[k]&&ITEMS[k].t==='wear');
  if(wears.length){h+='<div class="cat">背包裡的防具</div>';for(const k of wears)h+=`<div class="irow">${itemIco(k)}<div class="in"><b>${ITEMS[k].n}</b><small>${ITEMS[k].d}</small></div><div class="iops">${ibt(`data-use="${k}"`,'穿上',0,can)}</div></div>`}
  const spare=m.gear.filter(g=>!g.drop&&m.hand.R!==g.u&&m.hand.L!==g.u);
  if(spare.length){h+='<div class="cat">背包裡的武器</div>';for(const g of spare){const w=WEAP[g.id];let a='';
    if(w.hands===2)a=ibt(`data-eq="${g.u}" data-h="R"`,'雙手拿',0,can);else a=ibt(`data-eq="${g.u}" data-h="R"`,'右手',0,can)+ibt(`data-eq="${g.u}" data-h="L"`,'左手',0,can);
    h+=`<div class="irow">${itemIco(g.id)}<div class="in"><b>${w.n}</b><small>${wLine(m,w,g,'R')}</small></div><div class="iops">${a}</div></div>`}}
  return h}
// 右欄：背包清單。v0.29.0（主人 2026-11-17）：一樣東西一條，使用、給誰、替誰用、放到地上都排在那一條的尾端；
// 「給誰…」「替誰用…」「拿起…」點了才在下面列出人或手（SEL＋SELM），點那一條本身只會展開完整說明
let SELM=null;
function usdRow(m,inF,can){const giveTo=G.players.filter(p=>p!==m&&!p.dead&&teamHere(p));
  return `<div class="usdrow"><b>$${m.usd||0}</b><span>美金</span>${!inF&&(m.usd||0)>0?giveTo.map(t=>ibt(`data-giveusd="${Math.min(10,m.usd)}" data-to="${t.pid}"`,`給${esc(t.name)} $${Math.min(10,m.usd)}`,0,can)).join(''):''}</div>`}
function selBtn(key,mode,lab,can){const on=SEL===key&&SELM===mode;return `<button class="btn ${on?'on':''}" data-selm="${key}|${mode}" ${can?'':'disabled'}>${lab}${on?'▴':'…'}</button>`}
function itemIconUrl(k){return 'img/item/'+k+'.webp'}
function hasItemIcon(k){return !!(k&&k!=='fist'&&ZC_ASSET_INDEX.some(x=>x.url===itemIconUrl(k)))}
function itemIco(k){if(!hasItemIcon(k))return '';const p=itemIconUrl(k);return `<img class="iico" alt="" src="${ZC_ASSET_LOADER.url(p)}" data-zc-src="${p}">`}
function lnRow(key,info,ops,drop,sel,ico){return `<div class="irow ln ${sel?'sel':''}" data-sel="${key}">${ico||''}<div class="in">${info}</div><div class="iops">${ops}${drop?(ops?'<span class="opsep"></span>':'')+drop:''}</div></div>`}
function itemCol(m,inF,can){
  const mates=G.players.filter(p=>p!==m&&!p.dead&&!p.down&&!p.away&&teamHere(p));const giveTo=G.players.filter(p=>p!==m&&!p.dead&&teamHere(p));const downs=G.players.filter(p=>p.down&&!p.dead&&teamHere(p));
  let h='';
  const spare=m.gear.filter(g=>m.hand.R!==g.u&&m.hand.L!==g.u||g.drop);
  if(spare.length)h+='<div class="cat">武器</div>';
  for(const g of spare){const w=WEAP[g.id];const key='g'+g.u;const sel=SEL===key;
    let ops='';if(!g.drop){ops+=selBtn(key,'eq','拿起',can);if(!inF&&giveTo.length)ops+=selBtn(key,'give','給誰',can)}
    h+=lnRow(key,`<b>${w.n}</b>${g.drop?`<em class="dropn">${g.drop==='far'?'飛遠了（戰後撿回）':'掉在腳邊'}</em>`:''}<small>${wLine(m,w,g,'R')}　技能：${w.sk.map(s=>SKILL[s].n+(SKILL[s].per?(SKILL[s].uses>1?`（每場 ${SKILL[s].uses} 次）`:'（每場一次）'):'')).join('、')||'無'}</small>`,ops,!inF&&!g.drop?ibt(`data-dropg="${g.u}"`,'放到地上',0,can):'',sel,itemIco(g.id));
    if(sel&&SELM==='eq'&&!g.drop){let a='';if(w.hands===2){a+=ibt(`data-eq="${g.u}" data-h="R"`,'雙手拿',0,can);}else a+=ibt(`data-eq="${g.u}" data-h="R"`,'拿在右手',0,can)+ibt(`data-eq="${g.u}" data-h="L"`,'拿在左手',0,can);h+=`<div class="acts">${a}</div>`}
    if(sel&&SELM==='give'&&!inF)h+=`<div class="acts">${giveTo.map(t=>ibt(`data-giveg="${g.u}" data-to="${t.pid}"`,'給'+esc(t.name),0,can)).join('')}</div>`}
  for(const c of Object.keys(CATN)){const ks=Object.keys(m.items).filter(k=>bagN(m,k)>0&&ITEMS[k]&&ITEMS[k].t===c);if(!ks.length)continue;h+=`<div class="cat">${CATN[c]}</div>`;
    for(const k of ks){const it=ITEMS[k];const sel=SEL===k;const usable=['med','food','wear','misc'].includes(it.t)&&!it.revive;const forOther=usable&&it.t!=='wear'&&it.t!=='misc';
      let ops=usable?ibt(`data-use="${k}"`,it.t==='wear'?'穿上':it.t==='food'?(it.verb?'用':'吃／喝'):'使用',0,can):'';
      if(forOther&&mates.length)ops+=selBtn(k,'useon',it.t==='food'?'替誰吃':'替誰用',can);
      if(it.revive&&downs.length)ops+=selBtn(k,'rev','救誰',can);
      if(it.fixFor&&!inF)ops+=`<button class="btn ${FIXK===k?'on':''}" data-fix="${k}" ${can?'':'disabled'}>修理${FIXK===k?'▴':'…'}</button>`;
      if(!inF&&giveTo.length)ops+=selBtn(k,'give','給誰',can);
      h+=lnRow(k,`<b>${it.n}<i>×${bagN(m,k)}</i></b><small>${it.d}</small>`,ops,!inF?ibt(`data-drop="${k}"`,'放到地上',0,can):'',sel,itemIco(k));
      if(sel&&SELM==='useon')h+=`<div class="acts">${mates.map(t=>ibt(`data-useon="${k}" data-to="${t.pid}"`,'替'+esc(t.name)+(it.t==='food'?'吃':'使用'),0,can)).join('')}</div>`;
      if(sel&&SELM==='rev')h+=`<div class="acts">${downs.map(t=>ibt(`data-rev="${k}" data-to="${t.pid}"`,'救'+esc(t.name),0,can)).join('')}</div>`;
      if(sel&&SELM==='give'&&!inF)h+=`<div class="acts">${giveTo.map(t=>ibt(`data-give="${k}" data-to="${t.pid}"`,'給'+esc(t.name),0,can)).join('')}</div>`;
      if(FIXK===k&&!inF)h+=`<div class="acts"><small>要修哪一把？</small>${m.gear.filter(g=>fixOk(it,WEAP[g.id],g)).map(g=>ibt(`data-fixu="${g.u}" data-k="${k}"`,WEAP[g.id].n,0,can)).join('')||'<small>沒有能修的武器。</small>'}</div>`}}
  if(!spare.length&&!Object.keys(m.items).some(k=>m.items[k]>0))h+='<p class="note">背包是空的。</p>';
  return h}
function panel(k){
  OVK=k;const X='<button class="btn" data-close>關閉</button>';const m=G&&me();
  const tabs=k==='craft'?`<div class="tabs"><button class="btn" data-open="bag">← 回背包</button></div>`:'';
  if((k==='bag'||k==='craft'||k==='gear')&&!m){toast('觀戰中沒有背包。');OVK=null;return}
  const inF=!!(G&&G.fight),can=G&&m&&teamHere(m)&&!G.busy&&!m.dead&&(!inF||myTurn())&&!m.down;
  if(['map','tasks','memo'].includes(k)){
    if(!G){OVK=null;return}if(ROLE!=='client')syncCodex();markCodexRead(k);
    const title={map:'地圖',tasks:'任務',memo:'備忘錄'}[k];
    openOv(`<div class="boxhead"><b>${title}</b>${X}</div><div class="codex-body">${codexMarkup(k)}</div>`);CODEX_PANEL_KEY=codexPanelKey(k);$('#ov .box').classList.add('codex-box');codexButtons();return;
  }
  if(k==='bag'){
    const gr=G.ground.length?G.ground.map((x,i)=>`<div class="irow">${itemIco(x.g?x.g.id:x.k)}<div class="in"><b>${groundName(x)}</b></div><button class="btn" data-pick="${i}" ${can&&!inF?'':'disabled'}>撿起</button></div>`).join(''):'<p class="note">目前地上沒有物品。</p>';
    const space=`<p class="slots">背包 <b>${used(m)}／${cap(m)}</b> 格　<small>同種 5 個疊 1 格；拿在手上、穿著的不佔格</small></p><p class="note">${inF?'戰鬥中不能丟棄或撿取地面物品；使用物品、換武器會用掉回合。':used(m)>=cap(m)?'背包已滿；可先放下物品。相同物品未滿 5 個仍可堆疊。':'點一條可以看完整說明；放下的物品可從地面區撿回。'}</p>`;
    openOv(`<div class="boxhead"><b>背包</b><span class="hbtns"><button class="btn" data-open="gear">裝備</button>${inF?'':'<button class="btn" data-open="craft">合成</button>'}${X}</span></div><div class="bagwrap bagv"><div class="scr2">${sheet(m)}</div><div class="bagstore"><div class="bagcap">${space}${usdRow(m,inF,can)}</div><div class="scr2 bagitems">${itemCol(m,inF,can)}</div><section class="groundarea"><div class="cat">地面物品（${G.ground.length}）</div><div class="scr2 grounditems">${gr}</div></section></div></div>`);
  }else if(k==='gear'){
    // v0.27.0 裝備頁：武器、防具、道具欄都在這裡（主人 2026-11-17）
    openOv(`<div class="boxhead"><b>裝備</b><span class="hbtns"><button class="btn" data-open="bag">背包</button>${inF?'':'<button class="btn" data-open="craft">合成</button>'}${X}</span></div><div class="bagwrap"><div class="scr2">${eqCol(m,inF,can)}</div><div class="scr2">${toolCol(m,inF,can)}</div></div>`);
  }else if(k==='craft'){
    if(inF){toast('戰鬥中不能合成。');OVK=null;return}
    const slotName=s=>s.u!=null?(gearOf(m,s.u)?WEAP[gearOf(m,s.u).id].n:'?'):ITEMS[s.k].n;
    const slots=Array.from({length:CRAFT_SLOTS},(_,i)=>{const s=SLOTS[i];return s?`<button class="cslot has" data-unslot="${i}"><b>${slotName(s)}</b><small>點一下拿出來</small></button>`:`<div class="cslot"><small>空格</small></div>`}).join('');
    const pool=[...m.gear.filter(g=>!g.drop).map(g=>({u:g.u,n:WEAP[g.id].n,c:1,dur:g.dur!=null&&WEAP[g.id].dur?`耐久 ${g.dur}／${WEAP[g.id].dur}`:'武器'})),...Object.keys(m.items).filter(x=>m.items[x]>0).map(x=>({k:x,n:ITEMS[x].n,c:m.items[x]-SLOTS.filter(s=>s.k===x).length}))];
    openOv(`<div class="boxhead"><b>合成</b>${X}</div>${tabs}<div class="bagwrap"><div class="scr2"><div class="grid">${pool.map(x=>x.u!=null?`<button class="it" data-craftg="${x.u}" ${SLOTS.some(s=>s.u===x.u)?'disabled':''}><b>${x.n}</b><em>${x.dur}</em></button>`:`<button class="it" data-crafti="${x.k}" ${x.c<=0?'disabled':''}><b>${x.n}</b><em>×${x.c}</em></button>`).join('')}</div></div><div class="scr2"><div class="cgrid">${slots}</div><div class="cmsg">${CMSG||'把東西放進格子裡，用常識想想看能湊出什麼。最多三樣。工具（打火機、鐵鎚、小刀、鉗子）也要放進格子，但不會被消耗。'}</div><div class="seg"><button class="btn" data-craft ${SLOTS.length&&can?'':'disabled'}>合成</button><button class="btn" data-clear ${SLOTS.length?'':'disabled'}>清空</button></div>${knownTxt()}</div></div>`);
  }else if(k==='shop'){
    if(!G.shop){OVK=null;closeOv();return}const S=G.shop,sh=SHOPS[S.id];const rd=ctl().filter(q=>S.ready[q.pid]).length;const ok=G&&!G.busy&&m&&!m.dead&&!m.down&&!m.mad;
    let left='';
    if(SHOPMODE==='buy'){left=`<div class="sgrid">${S.items.map((x,i)=>{const it=ITEMS[x.k];const pr=buyPrice(m,x),cant=x.q<=0||(m.usd||0)<pr;return `<div class="scard ${SHOPSEL===i?'on':''}" data-shopsel="${i}"><div class="st"><b>${it.n}</b><small>${CATN[it.t]||''}｜${x.q>0?'剩 '+x.q+' 個':'賣完了'}</small></div><small class="sd">${it.d}</small><div class="sp"><b class="${(m.usd||0)<pr?'no':''}">$${pr}</b>${ibt(`data-buy="${i}"`,x.q<=0?'賣完了':(m.usd||0)<pr?'買不了':'購買',cant,ok)}</div></div>`}).join('')}</div>`}
    else{const ks=Object.keys(m.items).filter(k=>m.items[k]>0&&(itemSellPrice(k,S.id)||HOTITEM(k)));
      // v0.26.0 武器：收武器的商人列出全部；不收的只列燙手貨（可以「問問看」）
      const gs=m.gear.filter(g=>!g.drop&&(sh.guns?(g.hot&&!sh.hot)||gearSellPrice(g,S.id)>0:g.hot));
      const grow=g=>{const w=WEAP[g.id],v=gearSellPrice(g,S.id);return `<div class="irow"><div class="in"><b>${w.n}${w.kind==='gun'?`　${g.mag}／${w.mag}`:''}</b><small>${g.hot?'<span class="bad">機匣上有他們的編號</span>　':''}${w.d||''}</small></div>${ibt(`data-sellg="${g.u}"`,v?`賣 $${v}`:'問問看',0,ok)}</div>`};
      const irow=k=>{const v=itemSellPrice(k,S.id);return `<div class="irow"><div class="in"><b>${ITEMS[k].n}　×${m.items[k]}</b><small>${ITEMS[k].d}</small></div>${ibt(`data-sell="${k}"`,v?`賣 $${v}`:'問問看',0,ok)}</div>`};
      left=(gs.length||ks.length)?gs.map(grow).join('')+ks.map(irow).join(''):'<p class="note">沒有這裡收的東西。</p>'}
    const x=S.items[SHOPSEL]||S.items[0];const it=x&&ITEMS[x.k];
    const det=SHOPMODE==='buy'&&it?`<b class="dn">${it.n}</b><small>${CATN[it.t]||''}｜$${buyPrice(m,x)}｜${x.q>0?'剩 '+x.q+' 個':'賣完了'}</small>${m.items[x.k]?`<p class="note">你的背包裡已經有 ${m.items[x.k]} 個。</p>`:''}<p>${it.d}</p>`+ibt(`data-buy="${S.items.indexOf(x)}"`,x.q<=0?'賣完了':`買下（$${buyPrice(m,x)}）`,x.q<=0||(m.usd||0)<buyPrice(m,x),ok):`<p class="note">賣東西給這裡：價錢是平常的五分之一；${sh.hot?'這裡什麼都收':'只收這裡也在賣的那類東西'}${sh.guns?'；武器照它的狀況和槍裡剩的子彈算':'；這裡不收武器'}。</p>`;
    openOv(`<div class="boxhead"><b>${sh.n}</b><span class="hbtns"><span class="smoney">$${m.usd||0}　背包 ${used(m)}／${cap(m)} 格</span><button class="btn" data-shopshut>先收起來</button></span></div><p class="note sintro">${sh.d}</p><div class="shopwrap"><div class="scr2">${left}</div><div class="scr2 sdet">${det}</div></div>
      <div class="sfoot">${ibt('data-shopdone',S.ready[MYPID]?`等其他人（${rd}／${ctl().length}）`:`買好了，繼續（${rd}／${ctl().length} 人準備好）`,!!S.ready[MYPID],ok)}<button class="btn" data-open="bag">打開背包</button><button class="btn ${SHOPMODE==='sell'?'on':''}" data-shopmode>${SHOPMODE==='sell'?'回到商品':'賣東西給這裡'}</button></div>`);
  }else if(k==='settings'){
    const seg=(key,opts)=>`<div class="seg">${opts.map(([v,l])=>`<button class="btn ${UI[key]===v?'on':''}" data-ui="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
    const hostOpt=ROLE==='host'&&G&&!G.over?`<p class="note">倒數（房主）</p><div class="seg">${[['off','關閉'],['host','房主按下才倒數'],['force','強制倒數']].map(([v,l])=>`<button class="btn ${G.opts.cd===v?'on':''}" data-gcd="${v}">${l}</button>`).join('')}</div><div class="seg">${[15,20,30].map(v=>`<button class="btn ${G.opts.sec===v?'on':''}" data-gsec="${v}">${v} 秒</button>`).join('')}</div>`:'';
    openOv(`<div class="boxhead"><b>設定</b>${X}</div>${hostOpt}<p class="note">音效</p>${seg('snd',[[1,'開'],[0,'關']])}<p class="note">背景音樂</p>${seg('bgm',[[1,'開'],[0,'關']])}<p class="note">戰鬥友軍角色卡（包含自己）</p>${seg('partyCards',[[1,'開'],[0,'關']])}<p class="note">僅影響這台裝置的畫面，不影響隊友。</p><p class="note">擲骰與文字速度</p>${seg('spd',[[1,'完整'],[.55,'快速'],[.3,'極快']])}${qteTouch()?'':`<p class="note">突發反應（QTE）用的按鍵</p>${seg('qkey',[['wasd','WASD'],['arrow','方向鍵']])}`}<div class="seg"><button class="btn" data-full>全螢幕</button><button class="btn" data-open="credits">製作與授權</button>${SCR==='menu'?'<button class="btn" data-zc-asset-reset>重新下載遊戲素材</button>':''}${!G&&acctOn()?'<button class="btn" data-acctopen>帳號</button>':''}${G?`<button class="btn" data-quit>${ROLE==='solo'?'回到選單（沒存檔的進度會消失）':'離開房間'}</button>`:''}</div><p class="note">兌換碼（輸入朋友給的代碼，直接解鎖他的訪客角色）</p><div class="seg rcrow"><input class="inp" id="rcode" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="例如 XXX-XXXX-XXXX"><button class="btn" data-redeem>兌換</button></div>`);
  }else if(k==='credits'){
    openOv(`<div class="boxhead"><b>製作與授權</b><span class="hbtns"><button class="btn" data-open="settings">← 回設定</button>${X}</span></div><p class="note">${CREDITS}</p>`);
  }
}
// v0.58.0 自動存檔（主人 2026-11-24）：每張卡做完、停在下一張卡等玩家選的那一刻存，只有一格；沒有手動存檔。
// 存的同時換到這張卡的「還沒選」亂數（reseed idle），讀檔回來同一張卡、同一個選項就是同一個結果。
const saveKey=()=>ROLE==='host'?'zc7-mpsave':'zc7-save';
function autoSave(){if(!G||G.over||ROLE==='client')return;G.stp=(G.stp||0)+1;reseed(G.stp,'idle');
  syncCodex();const d={v:7,t:Date.now(),G:JSON.parse(JSON.stringify(G)),LOG:LOG.slice(-80)};if(d.G.cd)d.G.cd=null;LS.set(saveKey(),d)}
// 全員死亡、結局跑完：刪掉這一格（帳號同步那邊 LS.del 會跟著刪雲端的）
function dropSave(){if(ROLE==='client')return;LS.del(saveKey())}
// v0.16.0 休息、過夜要先確認（只在自己的畫面，不影響別人投票）
function longAsk(i){const c=G&&choices()[i];if(!c||!visible(c)||!choiceOk(c))return false;const r=(c.ok&&c.ok.r)||{};const sl=c.t==='sleep'||!!r.sleep,np=!!r.nap;if(!sl&&!np&&!r.rest)return false;
  const low=live().some(p=>p.hun<=3||p.thi<=3);sfx('click',.4);
  $('#cfm').innerHTML=`<div class="cf"><b>${sl?'要睡一覺嗎？':np?'要小睡一下嗎？':'要停下來休息嗎？'}</b><p>${sl||np?`會睡 ${sl?8:4} 小時。這段時間城市裡發生的事，你們都不會知道。`:'休息要很久。外面的時間照樣在走。'}${low?'<br><span class="f">有人肚子餓或口渴，最好先吃點東西、喝點水。</span>':''}</p><div class="cfb"><button class="btn" data-cfno>先不要</button><button class="btn on" data-cfok="${i}">${sl||np?'睡吧':'休息'}</button></div></div>`;
  $('#cfm').hidden=false;return true}
document.addEventListener('click',e=>{
  if(!e.target.closest('button')){const r=e.target.closest('[data-sel]');if(r){SEL=SEL===r.dataset.sel&&!SELM?null:r.dataset.sel;SELM=null;FIXK=null;sfx('click',.4);panel('bag');return}}
  if(!e.target.closest('button')){const sc=e.target.closest('[data-shopsel]');if(sc){SHOPSEL=+sc.dataset.shopsel;panel('shop');return}}
  const b=e.target.closest('button,[data-tgt]');if(!b){if(DD&&!e.target.closest('#tdd')){DD=false;$('#tdd').hidden=true}return}const d=b.dataset;
  if(b.closest('#scr'))return onScr(b,d);
  if(b.hasAttribute('data-dd')){DD=!DD;if(DD)drawDD();else $('#tdd').hidden=true;sfx('click',.5);return}
  if(d.cfok!=null){$('#cfm').hidden=true;act({a:'vote',i:+d.cfok,s:G&&G.stp});return}
  if(b.hasAttribute('data-cfno')){$('#cfm').hidden=true;sfx('click',.4);return}
  if(d.tell!=null)act({a:'tell',i:+d.tell});
  else if(d.lock!=null)zLockClick(+d.lock);
  else if(d.ch!=null){if(G&&G.votes&&G.votes[MYPID]===+d.ch)act({a:'vote',i:+d.ch,s:G.stp});else if(!longAsk(+d.ch))act({a:'vote',i:+d.ch,s:G&&G.stp})}
  else if(d.rv)act({a:'rv',t:d.rv});
  else if(b.hasAttribute('data-cdgo'))act({a:'cdgo'});
  else if(d.ftab!=null){FTAB=d.ftab||null;sfx('click',.4);draw()}
  else if(d.fa){const a={a:d.fa,h:d.h,sk:d.sk,csk:d.csk,to:d.to,k:d.k,id:d.id,u:d.u!=null?+d.u:undefined};if(needTarget(a)){PEND={a,lab:b.querySelector('.cl').textContent};draw();return}FTAB=null;act(a)}
  else if(d.tgt!=null&&PEND){const a=PEND.a;a.t=+d.tgt;PEND=null;FTAB=null;draw();act(a)}
  else if(b.hasAttribute('data-cancel')){PEND=null;draw()}
  else if(d.open){sfx(d.open==='bag'?'zipper':'click',.6);SEL=null;FIXK=null;panel(d.open)}
  else if(b.hasAttribute('data-close')){closeOv();SEL=null;FIXK=null;if(G&&G.phase==='shop'&&!SHOPSHUT)panel('shop')}
  else if(d.shopsel!=null&&!b.matches('button')){SHOPSEL=+d.shopsel;panel('shop')}
  else if(d.buy!=null){act({a:'buy',i:+d.buy});later2()}
  else if(d.sell){act({a:'sell',k:d.sell});later2()}
  else if(d.sellg){act({a:'sellg',u:+d.sellg});later2()}
  else if(b.hasAttribute('data-shopdone')){act({a:'shopdone'});later2()}
  else if(b.hasAttribute('data-gwgo')){act({a:'gwgo'})}
  else if(b.hasAttribute('data-shopmode')){SHOPMODE=SHOPMODE==='sell'?'buy':'sell';panel('shop')}
  else if(b.hasAttribute('data-shopshut')){SHOPSHUT=true;closeOv();draw()}
  else if(b.hasAttribute('data-openshop')){SHOPSHUT=false;panel('shop')}
  else if(d.craftg!=null){if(SLOTS.length<CRAFT_SLOTS){SLOTS.push({u:+d.craftg});CMSG='';sfx('click',.5)}panel('craft')}
  else if(d.crafti){if(SLOTS.length<CRAFT_SLOTS){SLOTS.push({k:d.crafti});CMSG='';sfx('click',.5)}panel('craft')}
  else if(d.unslot!=null){SLOTS.splice(+d.unslot,1);CMSG='';panel('craft')}
  else if(b.hasAttribute('data-clear')){SLOTS=[];CMSG='';panel('craft')}
  else if(b.hasAttribute('data-craft')){CMSG='……';act({a:'craft',slots:SLOTS.slice()});panel('craft')}
  else if(d.lvl){act({a:'lvl',st:d.lvl});later()}
  else if(b.hasAttribute('data-brew')){act({a:'brew'});later()}
  else if(b.hasAttribute('data-redeem')){const i=$('#rcode');redeem(i&&i.value).then(ok=>{if(ok&&i)i.value='';if(ok&&SCR==='roster'&&!G)showRoster(RCAT)})}
  else if(b.hasAttribute('data-bridge')){act({a:'bridge'});closeOv()}
  else if(d.soothe){act({a:'soothe',to:d.soothe});later()}
  else if(d.wounduse){const inF=!!G.fight;act({a:'use',k:d.wounduse,to:d.to,part:d.part});closeOv();if(!inF)later()}
  else if(d.use){if(woundPick(d.use))return;const inF=!!G.fight;act({a:'use',k:d.use});if(inF)closeOv();else later()}
  else if(d.selm){const [k,mm]=d.selm.split('|');if(SEL===k&&SELM===mm){SEL=null;SELM=null}else{SEL=k;SELM=mm}FIXK=null;sfx('click',.4);panel('bag')}
  else if(d.useon){if(woundPick(d.useon,d.to))return;const inF=!!G.fight;act({a:'use',k:d.useon,to:d.to});if(inF)closeOv();else later()}
  else if(d.giveusd){act({a:'giveusd',n:+d.giveusd,to:d.to});later()}
  else if(d.rev){closeOv();act({a:'revive',k:d.rev,to:d.to})}
  else if(d.fix){FIXK=FIXK===d.fix?null:d.fix;SELM=null;panel('bag')}
  else if(d.fixu!=null){act({a:'repair',k:d.k,u:+d.fixu});FIXK=null;later()}
  else if(d.eq!=null){const inF=!!G.fight;act({a:'equip',u:+d.eq,h:d.h,one:d.one?1:0});SEL=null;if(inF)closeOv();else later()}
  else if(d.uneq!=null){const m=me();const h=m.hand.R===+d.uneq?'R':'L';act({a:'equip',h});if(G.fight)closeOv();else later()}
  else if(d.unwear){act({a:'unwear',s:d.unwear});later()}
  else if(d.tool){act({a:'tool',k:d.tool,s:+d.s});if(G.fight)closeOv();else later()}
  else if(d.tooloff!=null){act({a:'tool',s:+d.tooloff});if(G.fight)closeOv();else later()}
  else if(d.pick!=null){act({a:'pick',i:+d.pick});later()}
  else if(d.give){act({a:'give',k:d.give,to:d.to});later()}
  else if(d.giveg!=null){act({a:'give',u:+d.giveg,to:d.to});later()}
  else if(d.dropg!=null){act({a:'drop',u:+d.dropg});later()}
  else if(d.drop){act({a:'drop',k:d.drop});later()}
  else if(d.gcd){G.opts.cd=d.gcd;if(d.gcd!=='force'&&G.phase!=='fight')stopCd();else if(G.phase==='node'||G.phase==='roller')startCd();push();draw();panel('settings')}
  else if(d.gsec){G.opts.sec=+d.gsec;push();panel('settings')}
  else if(d.ui){const k=d.ui;UI[k]=k==='orient'||k==='qkey'?d.v:+d.v;saveUI();if(k==='partyCards'&&G)draw();if(k==='snd')setSoundEnabled(UI.snd);if(k==='bgm'){if(UI.bgm){ZC_ASSET_LOADER.recoverMedia(true);startBgm()}else stopBgm()}sfx('click',.6);panel('settings');layout()}
  else if(b.hasAttribute('data-full'))enterFull();
  else if(b.hasAttribute('data-acctopen')){closeOv();showAcct()}
  else if(b.hasAttribute('data-quit')){closeOv();quitGame()}
  else if(b.hasAttribute('data-menu')){quitGame()}
  else if(b.hasAttribute('data-again')){quitGame().then(()=>{CMODE='pre';showPlay()})}
});
function later2(){setTimeout(()=>{if(OVK==='shop')panel('shop')},ROLE==='client'?500:80)}
function later(){setTimeout(()=>{if(OVK==='bag'||OVK==='gear')panel(OVK)},ROLE==='client'?500:80)}
$('#ov').addEventListener('click',e=>{if(e.target.id==='ov'){closeOv();SEL=null}});
$('#logp').addEventListener('click',()=>{skipType=true});
setInterval(()=>{if(G&&G.cd&&$('#scr').hidden){const l=cdLeft();const pl=$('#chPill');if(pl)pl.textContent=`${Math.ceil(l/1000)} 秒`}},300);
function creditShards(){if(!G||!G.over||!G.over.sh||META.got.includes(G.rid))return;const s=G.over.sh[MYPID];if(s==null)return;META.shards+=s;META.runs++;if(!G.over.dead)META.clears++;META.got.push(G.rid);META.got=META.got.slice(-30);saveMeta()}
function showGame(){SCR='game';$('#scr').hidden=true;closeOv();renderLog();draw()}
async function quitGame(){stopAmbience();stopSfx();stopCd();if(ROLE!=='solo')await leaveRoom();G=null;LOG=[];busy=false;RQ.length=0;PEND=null;FTAB=null;SLOTS=[];SEL=null;DD=false;$('#tdd').hidden=true;$('#log').innerHTML='';if(UI.bgm)startBgm();showMenu()}
function hostGone(){if(!G||G.over)return;stopAmbience();stopSfx();toast('與房主的連線中斷。');openOv(`<div class="boxhead"><b>連線中斷</b></div><p class="note">與房主的連線中斷，且未能完成房主交接，目前無法繼續同步本局進度。請回到選單重新建立或加入房間。</p><div class="seg"><button class="btn" data-quit>回到選單</button></div>`)}

function runTitle(q){const ps=G.players;const top=(k)=>ps.length>1&&ps.every(x=>(x[k]||0)<=(q[k]||0))&&(q[k]||0)>0;
  if(q.mad)return '失控的人';if(q.dead)return '沒能走出去的人';
  if((q.karma||0)<=-2)return '只顧自己的人';if(q.revives)return '把人拉回來的人';
  if((q.kills||0)>=8||top('kills')&&(q.kills||0)>=4)return '清道夫';if(top('taken')&&(q.taken||0)>=10)return '擋在前面的人';
  if((q.heal||0)>=15)return '隨身急救箱';if((q.karma||0)>=2)return '還記得怎麼當人';if((q.kills||0)===0)return '一路躲過來的人';return '倖存者'}

/* ---- 鍵盤：數字鍵選選項，Esc 關閉，空白鍵跳過文字 ---- */
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;const tg=e.target;if(tg&&(tg.tagName==='INPUT'||tg.tagName==='TEXTAREA'))return;
  if(document.getElementById('qte'))return;
  if(!$('#cfm').hidden){if(e.key==='Escape'){$('#cfm').hidden=true;e.preventDefault()}else if(e.key==='Enter'){$('#cfm [data-cfok]').click();e.preventDefault()}return}
  if(e.key==='Escape'){if(!$('#ov').hidden){closeOv();SEL=null;FIXK=null;e.preventDefault()}return}
  const scrOn=!$('#scr').hidden;
  if(!$('#dice').hidden&&(e.key===' '||e.key==='Enter')){e.preventDefault();return}
  if(!scrOn&&!$('#lvcard').hidden&&(e.key===' '||e.key==='Enter')){$('#lvcard').click();e.preventDefault();return}
  if(scrOn||!$('#ov').hidden||!G)return;
  if(e.key===' '||e.key==='Enter'){if(G.busy){skipType=true;e.preventDefault()}return}
  return;
});
