/* ================= v0.75.0 詳情視窗（主人 2026-12-01 定案） =================
   列表（裝備、背包、戰鬥技能）只放名稱和一行短說明（資料的 s 欄位，沒有就用 d）；完整說明、數值、武器技能都在「詳情」裡看。
   戰鬥中也能看，不消耗行動；從背包／裝備開的，按「返回」回到原本那一頁。 */
const shT=o=>o?(o.s||o.d||''):'';
let DT_BACK=null;
const dtBtn=(spec,cls)=>`<button class="btn dtb ${cls||''}" data-dt="${esc(spec)}">詳情</button>`;
const dtP=a=>a.filter(Boolean).map(x=>`<p class="dtl">${x}</p>`).join('');
function dtWeapon(m,g,w,h){const per=S=>S.per?(S.uses>1?`（每場 ${S.uses} 次）`:'（每場一次）'):'';
  const stat=g?wLine(m,w,g,h||'R').split('｜'):[ddTxt(m,w,null)];
  return `<div class="dth"><b>${w.n}</b><small>${w.hands===2?'雙手':'單手'}</small></div>${dtP([w.d?esc(w.d):''])}<div class="dtstat">${dtP(stat)}</div>`+
    (w.sk&&w.sk.length?`<p class="dtcat">武器技能</p>`+dtP(w.sk.map(k=>{const S=SKILL[k];return S?`<b>${S.n}</b>${per(S)}　${S.d}`:''})):'')}
function dtItem(m,k,e){const it=ITEMS[k];if(!it)return '';const n=bagN(m,k);
  return `<div class="dth"><b>${it.n}</b><small>${CATN[it.t]||''}${n>0&&!e?`　×${n}`:''}</small></div>${dtP([it.d,it.armor!=null?`減傷 ${it.armor}${e&&it.dur?`｜耐久 ${e.dur}／${it.dur}`:''}`:''])}`}
function dtSkill(m){const pr=PRESETS[m.kind];let h='';
  if(pr&&pr.act)h+=`<p class="dtcat">角色技能</p>`+dtP([`<b>${pr.actn}</b>　${pr.actd}`,pr.cnn?`<b>被動・${pr.cnn}</b>　${pr.cnnd}`:'']);
  else if(m.skill&&cskDef(m.skill))h+=`<p class="dtcat">角色技能</p>`+dtP([`<b>${cskDef(m.skill).n}</b>　${cskDef(m.skill).d}`]);
  return h}
/* v0.76.0（主人 2026-12-02）：左右開弓的完整規則也放進詳情（窄畫面的按鈕小字會被截掉） */
function dtDual(m){if(!canDual(m))return '';const ns=atkHands(m).map(x=>x.w.n);
  return `<p class="dtcat">左右開弓</p>`+dtP([`左右手各普通攻擊一次（${ns.join('、')}）；每下命中 −1、傷害 −1，耐久與子彈照扣。`,`兩下各自判定：第一下打倒目標時，第二下隨機轉打其他敵人；沒有其他敵人就停。`])}
function dtBody(m,spec){const [t,k]=String(spec).split('|');
  if(t==='w'){const g=gearOf(m,+k);return g?dtWeapon(m,g,WEAP[g.id],m.hand.L===g.u&&m.hand.R!==g.u?'L':'R'):''}
  if(t==='f')return dtWeapon(m,null,WEAP.fist);
  if(t==='i')return dtItem(m,k);
  if(t==='e'){const e=m.eq&&m.eq[k];return e?dtItem(m,e.k,e):''}
  if(t==='hw'){const seen={};let h='';for(const x of handsOf(m)){if(!x.g||seen[x.g.u])continue;seen[x.g.u]=1;h+=dtWeapon(m,x.g,x.w,x.h)}return (h||dtWeapon(m,null,WEAP.fist))+dtDual(m)+dtSkill(m)}
  return ''}
function showDetail(spec){const m=G&&me();if(!m)return;const body=dtBody(m,spec);if(!body)return;
  if(OVK!=='dt')DT_BACK=OVK;OVK='dt';sfx('click',.4);
  openOv(`<div class="boxhead"><b>詳情</b><span class="hbtns"><button class="btn" data-dtback>返回</button></span></div><div class="bagwrap dtw"><div class="scr2 dtbody">${body}</div></div>`)}
function dtBack(){const k=DT_BACK;DT_BACK=null;if(k&&k!=='dt')panel(k);else{closeOv();SEL=null}}
