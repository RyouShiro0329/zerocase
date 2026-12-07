// 跨表資料結構、字串鍵引用與 MODULE_MAP 同步驗證（第二階段工程改善：補齊既有測試未覆蓋的跨表盲區）
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {load}=require('./helpers/game-vm.cjs');
const {checkModuleMap}=require('../tools/audit_deps.cjs');

const g=load();

/* 2026-12-07 主人定案：MODULE_MAP 不寫行號、行數、大小，只寫函式在哪個檔案；檢查改寫在 tools/audit_deps.cjs，反向檢查在 tests/module-map.test.cjs */
test('MODULE_MAP 索引與 src/ 實際檔案一致：列出的函式是那個檔案的頂層宣告、劇情代號定義在那個檔案、沒有行號',()=>{
  const res=checkModuleMap();
  assert.deepEqual(res.errors,[],res.errors.join('\n'));
});

test('道具、武器、配方、商店與初始配裝跨表引用及數值型別完整',()=>{
  const bad=JSON.parse(g.run(`(()=>{
    const err=[];
    const okRef=k=>k==='gun'||(k.startsWith('g:')?!!WEAP[k.slice(2)]:!!ITEMS[k]);
    for(const [k,it] of Object.entries(ITEMS)){
      if(!it.n||!it.t)err.push('ITEMS.'+k+' 缺 n 或 t');
      if(it.t==='wear'&&!EQS.includes(it.slot||'body'))err.push('ITEMS.'+k+' 非法防具欄位 '+it.slot);
      if(it.leaves&&!ITEMS[it.leaves])err.push('ITEMS.'+k+' leaves 不存在：'+it.leaves);
      if(it.needs&&!ITEMS[it.needs])err.push('ITEMS.'+k+' needs 不存在：'+it.needs);
      for(const f of ['hp','inf','san','hun','thi','armor','dur','fix','pk'])if(it[f]!=null&&!Number.isFinite(it[f]))err.push('ITEMS.'+k+'.'+f+' 非有限數');
    }
    for(const [k,w] of Object.entries(WEAP)){
      if(!w.n||!w.kind||![1,2].includes(w.hands))err.push('WEAP.'+k+' 基本欄位異常');
      for(const s of (w.st||[]))if(!STN[s])err.push('WEAP.'+k+' 非法屬性 '+s);
      for(const d of (w.dt||[]))if(!DT[d])err.push('WEAP.'+k+' 非法傷害類型 '+d);
      if((w.kind==='gun'||w.kind==='ranged')&&!ITEMS[w.ammo])err.push('WEAP.'+k+' 彈藥不存在：'+w.ammo);
      for(const sk of (w.sk||[]))if(!SKILL[sk])err.push('WEAP.'+k+' 武器技能不存在：'+sk);
    }
    for(const r of RECIPES){
      if(r.special)continue;
      for(const k of [...(r.in||[]),...(r.tools||[])])if(!okRef(k))err.push('RECIPES.'+r.id+' 材料不存在：'+k);
      for(const [k,v] of Object.entries(r.out||{})){
        if(k==='gear'){if(!WEAP[v])err.push('RECIPES.'+r.id+' 產物武器不存在：'+v)}
        else if(!ITEMS[k]||!(v>0))err.push('RECIPES.'+r.id+' 產物道具異常：'+k);
      }
    }
    for(const [k,v] of Object.entries(PRICE))if(!ITEMS[k]||!Number.isFinite(v)||v<0)err.push('PRICE.'+k+' 異常');
    for(const [sk,sh] of Object.entries(SHOPS)){
      if(!(sh.n0>0&&sh.n1>=sh.n0))err.push('SHOPS.'+sk+' 抽樣數量範圍異常');
      for(const ik of (sh.pool||[])){
        if(!ITEMS[ik])err.push('SHOPS.'+sk+' 商品不存在：'+ik);
        if(!(PRICE[ik]>0))err.push('SHOPS.'+sk+' 商品缺正數基準價：'+ik);
      }
    }
    for(const [wk,arr] of Object.entries(WSELL))if(!WEAP[wk]||!Array.isArray(arr)||arr.length!==2)err.push('WSELL.'+wk+' 異常');
    for(const [k,L] of Object.entries(LOADOUT))if(!okRef(k)||!(L.c>0)||!(L.q>0))err.push('LOADOUT.'+k+' 異常');
    return JSON.stringify(err);
  })()`));
  assert.deepEqual(bad,[]);
});

test('預設角色、職業、訪客、天賦與技能跨表引用及兌換碼雜湊格式正確',()=>{
  const bad=JSON.parse(g.run(`(()=>{
    const err=[];
    for(const [tblName,tbl] of [['TALENT',TALENT],['JTAL',JTAL]]){
      for(const [k,t] of Object.entries(tbl)){
        if(!t.n||!t.d)err.push(tblName+'.'+k+' 缺名稱或說明');
        for(const s of Object.keys(t.st||{}))if(!STN[s])err.push(tblName+'.'+k+' 非法屬性 '+s);
      }
    }
    for(const [tblName,tbl] of [['CSKILL',CSKILL],['JSKILL',JSKILL]]){
      for(const [k,c] of Object.entries(tbl))if(!c.n||!c.d||!['fight','area','free'].includes(c.per))err.push(tblName+'.'+k+' 欄位異常');
    }
    for(const [k,s] of Object.entries(SKILL)){
      if(!s.n)err.push('SKILL.'+k+' 缺名稱');
      for(const d of (s.dt||[]))if(!DT[d])err.push('SKILL.'+k+' 非法傷害類型 '+d);
    }
    for(const [grp,tbl] of [['PRESETS',PRESETS],['JOBS',JOBS],['GUESTS',GUESTS]]){
      for(const [k,p] of Object.entries(tbl)){
        for(const s of Object.keys(p.st||{}))if(!STN[s])err.push(grp+'.'+k+' 非法屬性 '+s);
        if(grp==='JOBS'){
          const ok=RETIRED_JOBS.has(k)?(TALENT[p.tal]&&CSKILL[p.sk]):(JTAL[p.tal]&&JSKILL[p.sk]);
          if(!ok)err.push('JOBS.'+k+' 天賦或技能階層引用異常');
        }
        if(grp==='GUESTS'&&!/^[0-9a-f]{64}$/.test(p.rc||''))err.push('GUESTS.'+k+' rc 必須為 64 碼 SHA-256 雜湊');
        for(const [gid,h] of (p.gear||[]))if(!WEAP[gid]||!['R','L'].includes(h))err.push(grp+'.'+k+' 初始武器異常：'+gid);
        for(const ik of Object.keys(p.items||{}))if(!ITEMS[ik])err.push(grp+'.'+k+' 初始道具不存在：'+ik);
      }
    }
    return JSON.stringify(err);
  })()`));
  assert.deepEqual(bad,[]);
});

test('敵人、招式表 MOVES、危險檢定 HZMV、致傷招式 WOUND_MOVES 與場地對策 TACT 鍵名完全對齊',()=>{
  const bad=JSON.parse(g.run(`(()=>{
    const err=[];
    const allMoveNames=new Set(['攻擊']);
    for(const m of [typeof BUTT!=='undefined'&&BUTT,typeof BUTT4!=='undefined'&&BUTT4,typeof SHOVE!=='undefined'&&SHOVE,typeof GRIP!=='undefined'&&GRIP,typeof SWAT!=='undefined'&&SWAT,typeof HKNIFE!=='undefined'&&HKNIFE].filter(Boolean))if(m.n)allMoveNames.add(m.n);
    for(const [k,f] of Object.entries(FOES)){
      if(!FAC_N[f.fac])err.push('FOES.'+k+' 非法陣營 '+f.fac);
      for(const n of ['hp','def','hit','dmg','init'])if(!Number.isFinite(f[n]))err.push('FOES.'+k+'.'+n+' 非有限數');
      for(const d of [...(f.weak||[]),...(f.res||[]),...Object.keys(f.rd||{})])if(!DT[d])err.push('FOES.'+k+' 弱點抗性類型不存在：'+d);
      if(f.loot){
        if(f.loot.gear&&!WEAP[f.loot.gear])err.push('FOES.'+k+' 掉落武器不存在：'+f.loot.gear);
        for(const ik of Object.keys(f.loot.items||{}))if(!ITEMS[ik])err.push('FOES.'+k+' 掉落道具不存在：'+ik);
      }
    }
    for(const [fk,ms] of Object.entries(MOVES)){
      if(!FOES[fk])err.push('MOVES 未知敵人：'+fk);
      for(const m of ms){
        if(!m.n||!(m.w>0))err.push('MOVES.'+fk+' 招式缺名稱或正權重');
        allMoveNames.add(m.n);
        if(m.dt&&!DT[m.dt])err.push('MOVES.'+fk+'/'+m.n+' 非法傷害類型 '+m.dt);
        if(m.save&&(!STN[m.save.st]||!Number.isFinite(m.save.dc)))err.push('MOVES.'+fk+'/'+m.n+' save 欄位異常');
      }
    }
    for(const [hk,hv] of Object.entries(HZMV)){
      const [fk,mn]=hk.split('/');
      if(!FOES[fk]||!(MOVES[fk]||[]).some(m=>m.n===mn))err.push('HZMV 找不到對應敵人招式：'+hk);
      if(!STN[hv.st]||(hv.bs&&!STN[hv.bs])||!['dodge','part'].includes(hv.k)||!Number.isFinite(hv.dc))err.push('HZMV.'+hk+' 設定欄位異常');
    }
    for(const [mn,part] of Object.entries(WOUND_MOVES)){
      if(!WOUND_PARTS[part])err.push('WOUND_MOVES.'+mn+' 非法部位 '+part);
      if(!allMoveNames.has(mn))err.push('WOUND_MOVES 招式名稱未定義於 MOVES：'+mn);
    }
    for(const [tk,tv] of Object.entries(TACT)){
      if(!STN[tv.st])err.push('TACT.'+tk+' 非法屬性 '+tv.st);
      for(const l of (tv.lv||[]))if(!LV[l])err.push('TACT.'+tk+' 非法地點 '+l);
      for(const f of (tv.foes||[]))if(!FOES[f])err.push('TACT.'+tk+' 非法敵人 '+f);
      if(tv.item&&!ITEMS[tv.item])err.push('TACT.'+tk+' 非法道具 '+tv.item);
      for(const ik of (tv.itemAny||[]))if(!ITEMS[ik])err.push('TACT.'+tk+' 非法道具 '+ik);
    }
    return JSON.stringify(err);
  })()`));
  assert.deepEqual(bad,[]);
});

test('最終執行期 ROUTE、XPL、節點 N 與隨機事件 EVPOOL 之屬性、需求、獎勵及敵人引用皆存在',()=>{
  const bad=JSON.parse(g.run(`(()=>{
    const err=[];
    const okRef=k=>k==='gun'||(k.startsWith('g:')?!!WEAP[k.slice(2)]:!!ITEMS[k]);
    for(const [lk,rt] of Object.entries(ROUTE)){
      if(!LV[lk])err.push('ROUTE 未知區域 '+lk);
      for(const nid of (rt.seq||[]))if(!N[nid])err.push('ROUTE.'+lk+' seq 節點不存在：'+nid);
      for(const [sid,rooms] of Object.entries(rt.search||{})){
        if(!N[sid])err.push('ROUTE.'+lk+' search 起點不存在：'+sid);
        for(const rid of rooms)if(!N[rid])err.push('ROUTE.'+lk+' search 房間不存在：'+rid);
      }
      for(const rd of (rt.road||[]))if(!rd.id||!(rd.p>=0&&rd.p<=1))err.push('ROUTE.'+lk+' road 路況格式異常：'+JSON.stringify(rd));
    }
    for(const [lk,xp] of Object.entries(XPL)){
      if(!LV[lk])err.push('XPL 未知區域 '+lk);
      for(const nid of [...(xp.ex||[]),xp.last,xp.run].filter(Boolean))if(!N[nid])err.push('XPL.'+lk+' 節點不存在：'+nid);
    }
    const seen=new Set();
    function walkRes(o,ctx,d=0){
      if(!o||typeof o!=='object'||d>8||seen.has(o))return;seen.add(o);
      if(o.r&&typeof o.r==='object'){
        for(const ik of Object.keys(o.r.items||{}))if(!ITEMS[ik])err.push(ctx+' 獎勵道具不存在：'+ik);
        if(o.r.gear){const gs=Array.isArray(o.r.gear)?[o.r.gear[0]]:[o.r.gear];for(const gk of gs)if(typeof gk==='string'&&!WEAP[gk])err.push(ctx+' 獎勵武器不存在：'+gk)}
      }
      if(o.fight&&typeof o.fight==='object'){
        for(const ft of (o.fight.types||[]))if(!FOES[ft])err.push(ctx+' 戰鬥敵人代號不存在：'+ft);
      }
      if(o.hz&&typeof o.hz==='object'&&o.hz.st&&!STN[o.hz.st])err.push(ctx+' hz 非法屬性 '+o.hz.st);
      for(const k of ['ok','ng','win','hz','qte'])if(o[k]&&typeof o[k]==='object')walkRes(o[k],ctx+'/'+k,d+1);
      if(Array.isArray(o.tb))o.tb.forEach((x,idx)=>walkRes(x,ctx+'/tb'+idx,d+1));
    }
    const checkChoices=(cs,ctx)=>{
      for(let i=0;i<(cs||[]).length;i++){
        const c=cs[i],tag=ctx+'#'+i;
        if(c.k&&!STN[c.k])err.push(tag+' 檢定屬性不存在：'+c.k);
        for(const rq of (c.req?[].concat(c.req):[]))if(!okRef(rq))err.push(tag+' req 不存在：'+rq);
        for(const jb of (c.job?[].concat(c.job):[]))if(!JOBS[jb]&&!PRESETS[jb]&&!GUESTS[jb])err.push(tag+' job 不存在：'+jb);
        walkRes(c,tag,0);
      }
    };
    for(const [id,nd] of Object.entries(N)){
      if(!LV[nd.L])err.push('N.'+id+' 所屬區域 LV 不存在：'+nd.L);
      let cs;try{cs=nd.c}catch(e){err.push('N.'+id+'.c getter 拋錯：'+e.message);continue}
      checkChoices(cs,'N.'+id);
    }
    EVPOOL.forEach(ev=>checkChoices(ev.c,'EV:'+ev.id));
    return JSON.stringify(err);
  })()`));
  assert.deepEqual(bad,[]);
});
