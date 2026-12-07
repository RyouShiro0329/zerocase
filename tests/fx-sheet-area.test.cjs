// T-015（主人 2026-12-07 定案）攻擊特效圖「播放程式讀不到的面積」檢查。
// 做法：在遊戲 VM 裡真的跑五種特效的繪製函式（斬擊、鈍擊、穿刺、弓箭全部模式、GUN_VFX_CFG 全部槍的單發／連射／爆頭／落空，
// 一般與減少動態），每 5 毫秒畫一次，把每次 drawImage 從特效圖讀的範圍記下來；再從圖檔檔頭讀寬高（不用解碼），
// 算「整張圖裡沒有被任何一次 drawImage 讀到的面積比例」。超過 10% 就失敗（主人 2026-12-07 定的門檻）：
// 代表圖裡留了整列、整欄或整格用不到的空白，裁掉也不會改變畫面，卻白白吃解碼後的記憶體（寬×高×4）。
// 圖集打包（每格裁透明邊、緊密排列）會讓瀏覽器縮圖時平均到的相鄰像素不同、改變畫面，不採用（見 docs/DESIGN.md 攻擊特效段）；
// 這裡只管「讀不到的」空白，格子裡面的透明不算。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {game}=require('./helpers/audio-game.cjs');
const ROOT=path.resolve(__dirname,'..');
const LIMIT=.10;
// main 原本（ef3cfa2，T-015 之前）的槍械圖尺寸：4×6 格，第 5、6 列整列沒被讀到，反向檢查用
const OLD_GUN={w:1856,h:2160};

function webpSize(file){const b=fs.readFileSync(file);
  assert.equal(b.slice(0,4).toString('latin1'),'RIFF',file);assert.equal(b.slice(8,12).toString('latin1'),'WEBP',file);
  const kind=b.slice(12,16).toString('latin1');
  if(kind==='VP8L'){assert.equal(b[20],0x2f,file);return {w:1+(b[21]|((b[22]&0x3f)<<8)),h:1+((b[22]>>6)|(b[23]<<2)|((b[24]&0x0f)<<10))}}
  if(kind==='VP8 ')return {w:b.readUInt16LE(26)&0x3fff,h:b.readUInt16LE(28)&0x3fff};
  if(kind==='VP8X')return {w:1+b.readUIntLE(24,3),h:1+b.readUIntLE(27,3)};
  throw Error('不認得的 WebP：'+file)}

// 跑遍所有特效，回傳 {圖檔路徑: [[sx,sy,sw,sh],...]}（去重）
function readRects(){
  const g=game();
  return JSON.parse(g.run(`(()=>{
    let NOW=1e6;globalThis.performance={now:()=>NOW};if(typeof window==='undefined')globalThis.window=globalThis;globalThis.requestAnimationFrame=()=>0;globalThis.cancelAnimationFrame=()=>{};
    let reduced=false;globalThis.matchMedia=()=>({matches:reduced});
    const rects={},seen=new Set();
    const ctx={setTransform(){},clearRect(){},fillRect(){},strokeRect(){},beginPath(){},rect(){},clip(){},save(){},restore(){},translate(){},rotate(){},scale(){},
      drawImage(img,sx,sy,sw,sh){if(!img||!img.zcKey)throw Error('畫了不是特效圖的東西');const k=img.zcKey+'|'+[sx,sy,sw,sh].join(',');if(!seen.has(k)){seen.add(k);(rects[img.zcKey]=rects[img.zcKey]||[]).push([sx,sy,sw,sh])}}};
    const el=o=>Object.assign({classList:{add(){},remove(){}},style:{setProperty(){},removeProperty(){}},setAttribute(){},remove(){},appendChild(){}},o);
    const card=el({clientWidth:220,clientHeight:120});
    const fin=el({offsetLeft:80,clientWidth:140,offsetTop:0}),hp=el({offsetWidth:100,offsetHeight:6,offsetLeft:10,offsetTop:40,offsetParent:fin});fin.offsetParent=card;
    let canvas=null;const mkCanvas=()=>el({width:0,height:0,getContext:()=>ctx,parentNode:card});
    card.querySelector=s=>s==='.fin'?fin:s==='.fhp .hpb'?hp:/zc-.*-fx/.test(s)?canvas:null;
    card.appendChild=c=>{canvas=c;c.parentNode=card};
    document.querySelector=s=>/#foes \\.foe/.test(s)?card:null;document.querySelectorAll=()=>[];
    const realCreate=document.createElement;document.createElement=t=>t==='canvas'?mkCanvas():realCreate?realCreate(t):el({});
    G.fight={foes:[]};G.rid='fx';const base=()=>({id:0,rid:G.rid,battle:G.fight,raf:0});
    const img=k=>({zcKey:k,naturalWidth:1,naturalHeight:1});
    SLASH_VFX.image=img('fx/slash-12.webp');BLUNT_VFX.image=img('fx/blunt-12.webp');PIERCE_VFX.image=img('fx/pierce-12.webp');ARROW_VFX.image=img('fx/arrow-12.webp');
    for(const id of Object.keys(GUN_VFX_CFG))GUN_VFX.images[GUN_VFX_CFG[id].sheet]=img(GUN_VFX_CFG[id].sheet);
    const sweep=(total,run)=>{for(let ms=0;ms<total;ms+=5){canvas=null;run(NOW-ms)}};
    const guns=Object.keys(GUN_VFX_CFG);
    for(reduced of [false,true]){
      sweep(SLASH_TIMING.total,t=>{const fx={...base(),t};SLASH_VFX.active=fx;renderSlashVfx(fx)});
      sweep(BLUNT_TIMING.total,t=>{const fx={...base(),t};BLUNT_VFX.active=fx;renderBluntVfx(fx)});
      sweep(PIERCE_TIMING.total,t=>{const fx={...base(),t};PIERCE_VFX.active=fx;renderPierceVfx(fx)});
      for(const mode of ['bow','crossbow'])for(const hit of [true,false])for(const follow of [false,true]){const tm=ARROW_TIMING[follow?'crossbow':mode];
        sweep(hit?tm.end:tm.impact,t=>{const fx={...base(),mode,hit,follow,frame:-1,t};ARROW_VFX.active=fx;renderArrowVfx(fx)})}
      for(const wid of guns){const cfg=GUN_VFX_CFG[wid];for(const v of ['single','burst','head','miss'])
        sweep(cfg.total,t=>{GUN_VFX.list.clear();const fx={...base(),wid,cfg,head:v==='head',miss:v==='miss',shot:v==='burst'?1:0,ox:.37,oy:-.61,remote:false,t};GUN_VFX.list.add(fx);renderGunVfx(fx)})}
    }
    return JSON.stringify({rects,guns})})()`));
}

// 讀到的面積比例：rects 與圖的交集（用遮罩算聯集，重疊不重複算）
function unread(rects,{w,h}){const m=new Uint8Array(w*h);let out=[];
  for(const [sx,sy,sw,sh] of rects){if(sx<0||sy<0||sx+sw>w||sy+sh>h)out.push([sx,sy,sw,sh]);
    for(let y=Math.max(0,sy);y<Math.min(h,sy+sh);y++)m.fill(1,y*w+Math.max(0,sx),y*w+Math.min(w,sx+sw))}
  let n=0;for(let i=0;i<m.length;i++)n+=m[i];return {ratio:1-n/(w*h),outside:out}}

const R=readRects();
const FILES=['fx/slash-12.webp','fx/blunt-12.webp','fx/pierce-12.webp','fx/arrow-12.webp','fx/gun-bullet-24.webp','fx/gun-pellet-24.webp'];

test('五種特效都有被跑到：每張特效圖都有讀取紀錄，9 種槍都在 GUN_VFX_CFG',()=>{
  assert.deepEqual(Object.keys(R.rects).sort(),[...FILES].sort());
  assert.deepEqual(R.guns,['beretta','model10','mp5','model500','r870','sbshot','fal','model70','r700']);
  const fxDir=fs.readdirSync(path.join(ROOT,'fx')).filter(f=>/\.webp$/.test(f)).map(f=>'fx/'+f).sort();
  assert.deepEqual(fxDir,[...FILES].sort(),'fx/ 有新的特效圖：請把它的繪製函式加進這個測試');
});

test('每張特效圖：播放程式讀不到的面積 ≤ 10%，而且讀的範圍都在圖裡面（裁太多會讀到圖外）',()=>{
  const rows=[];
  for(const f of FILES){const size=webpSize(path.join(ROOT,f)),r=unread(R.rects[f],size);rows.push(`${f} ${size.w}×${size.h} 讀不到 ${(r.ratio*100).toFixed(2)}%`);
    assert.deepEqual(r.outside,[],f+' 有讀到圖外的範圍：'+JSON.stringify(r.outside));
    assert.ok(r.ratio<=LIMIT,`${f}：播放程式讀不到的面積 ${(r.ratio*100).toFixed(2)}%，超過 ${LIMIT*100}%；請裁掉整列、整欄用不到的空白`)}
  console.log(rows.join('\n'));
});

test('槍械圖：只讀到第 1～4 列（命中層 3 列＋曳光層第 1 列的前 3 格）',()=>{
  for(const f of ['fx/gun-bullet-24.webp','fx/gun-pellet-24.webp']){
    const cells=[...new Set(R.rects[f].map(([sx,sy,sw,sh])=>{assert.equal(sw,464);assert.equal(sh,360);return (sy/360)*4+sx/464}))].sort((a,b)=>a-b);
    assert.deepEqual(cells,[...Array(15).keys()],f)}
});

test('反向：main 原本 1856×2160 的槍械圖（多兩列空白）會被抓到；多一欄空白、程式少讀幾格也會被抓到',()=>{
  const old=unread(R.rects['fx/gun-bullet-24.webp'],OLD_GUN);
  assert.ok(old.ratio>LIMIT,'舊槍械圖讀不到 '+(old.ratio*100).toFixed(2)+'% 應該超過門檻');assert.equal(old.ratio.toFixed(4),'0.3750');
  const s=webpSize(path.join(ROOT,'fx/blunt-12.webp'));
  assert.ok(unread(R.rects['fx/blunt-12.webp'],{w:s.w+464,h:s.h}).ratio>LIMIT,'多一欄空白要抓到');
  assert.ok(unread(R.rects['fx/slash-12.webp'].slice(0,8),webpSize(path.join(ROOT,'fx/slash-12.webp'))).ratio>LIMIT,'少讀一列要抓到');
  const cut=webpSize(path.join(ROOT,'fx/gun-bullet-24.webp'));
  assert.notDeepEqual(unread(R.rects['fx/gun-bullet-24.webp'],{w:cut.w,h:cut.h-30}).outside,[],'裁太多（讀到圖外）要抓到');
});
