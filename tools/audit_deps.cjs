#!/usr/bin/env node
// 零號病例：靜態詞法與執行期相依性稽核工具（零外部套件，唯讀不改遊戲）
// 用法：
//   node tools/audit_deps.cjs                 印出全模組相依摘要、循環群組與高風險狀態讀寫統計
//   node tools/audit_deps.cjs --symbol <名稱> 查詢指定全域函式／常數的宣告位置與跨模組讀／寫／呼叫點（省額度定位用）
//   node tools/audit_deps.cjs --node <節點ID> 查詢指定劇情節點 N[id] 的原始宣告與所有載入期修補位置
//   node tools/audit_deps.cjs --check-map     檢查 docs/MODULE_MAP.md：檔案清單、列出的函式是那個檔案的頂層宣告、劇情代號定義在那個檔案、沒有寫死行號
//   node tools/audit_deps.cjs --json <路徑>   輸出精簡結構化相依資料 JSON
const fs=require('node:fs'),path=require('node:path');

const ROOT=path.resolve(__dirname,'..');
const KEYWORDS=new Set([
  'break','case','catch','class','const','continue','debugger','default','delete','do','else','export','extends',
  'false','finally','for','function','if','import','in','instanceof','let','new','null','return','super','switch',
  'this','throw','true','try','typeof','var','void','while','with','yield','async','await','of','static','get','set'
]);
const REGEX_PREV=new Set([
  '(','[','{',',',';',':','=','?','!','&','|','^','~','+','-','*','%','<','>',
  '==','===','!=','!==','<=','>=','&&','||','??','=>','+=','-=','*=','/=','return','case','throw','typeof','void','delete','in','of','await'
]);

function tokenizeJs(src){
  const tokens=[];
  let i=0,line=1,brace=0,paren=0,brack=0,prevSig='';
  const tplStack=[];
  const n=src.length;
  const adv=c=>{if(c==='\n')line++};
  while(i<n){
    const c=src[i],c2=src[i+1];
    if(c===' '||c==='\t'||c==='\r'||c==='\n'){adv(c);i++;continue}
    if(c==='/'&&c2==='/'){i+=2;while(i<n&&src[i]!=='\n')i++;continue}
    if(c==='/'&&c2==='*'){i+=2;while(i<n&&!(src[i]==='*'&&src[i+1]==='/')){adv(src[i]);i++}i+=2;continue}
    if(c==='\''||c==='"'){
      const q=c,startLine=line;let raw=c;i++;
      while(i<n&&src[i]!==q){if(src[i]==='\\'){raw+=src[i]+(src[i+1]||'');if(src[i+1])adv(src[i+1]);i+=2;continue}raw+=src[i];adv(src[i]);i++}
      raw+=src[i]||'';i++;
      tokens.push({type:'str',val:raw,line:startLine,brace,paren,brack});prevSig='str';continue;
    }
    if(c==='`'){
      const startLine=line;let raw='`';i++;
      while(i<n&&src[i]!=='`'){
        if(src[i]==='\\'){raw+=src[i]+(src[i+1]||'');if(src[i+1])adv(src[i+1]);i+=2;continue}
        if(src[i]==='$'&&src[i+1]==='{'){
          tokens.push({type:'tpl_head',val:raw+'${',line:startLine,brace,paren,brack});
          tplStack.push(brace);brace++;i+=2;prevSig='(';raw=null;break;
        }
        raw+=src[i];adv(src[i]);i++;
      }
      if(raw!==null){raw+='`';i++;tokens.push({type:'str',val:raw,line:startLine,brace,paren,brack});prevSig='str'}
      continue;
    }
    if(c==='}'&&tplStack.length&&brace===tplStack[tplStack.length-1]+1){
      tplStack.pop();brace--;const startLine=line;let raw='}';i++;
      while(i<n&&src[i]!=='`'){
        if(src[i]==='\\'){raw+=src[i]+(src[i+1]||'');if(src[i+1])adv(src[i+1]);i+=2;continue}
        if(src[i]==='$'&&src[i+1]==='{'){
          tokens.push({type:'tpl_mid',val:raw+'${',line:startLine,brace,paren,brack});
          tplStack.push(brace);brace++;i+=2;prevSig='(';raw=null;break;
        }
        raw+=src[i];adv(src[i]);i++;
      }
      if(raw!==null){raw+='`';i++;tokens.push({type:'tpl_tail',val:raw,line:startLine,brace,paren,brack});prevSig='str'}
      continue;
    }
    if(c==='/'&&c2!=='='&&(prevSig===''||REGEX_PREV.has(prevSig))){
      const startLine=line;let j=i+1,inClass=false,ok=true;
      while(j<n){
        const rc=src[j];
        if(rc==='\n'){ok=false;break}
        if(rc==='\\'){j+=2;continue}
        if(rc==='[')inClass=true;
        else if(rc===']')inClass=false;
        else if(rc==='/'&&!inClass){j++;while(j<n&&/[dgimsuvy]/.test(src[j]))j++;break}
        j++;
      }
      if(ok&&j<=n){tokens.push({type:'regex',val:src.slice(i,j),line:startLine,brace,paren,brack});i=j;prevSig='regex';continue}
    }
    if(/[A-Za-z_$]/.test(c)){
      let j=i+1;while(j<n&&/[A-Za-z0-9_$]/.test(src[j]))j++;
      const val=src.slice(i,j),type=KEYWORDS.has(val)?'kw':'id';
      tokens.push({type,val,line,brace,paren,brack});prevSig=val;i=j;continue;
    }
    if(/[0-9]/.test(c)||(c==='.'&&/[0-9]/.test(c2||''))){
      let j=i+1;while(j<n&&/[0-9a-fA-FxXoObBn_.]/.test(src[j])){if((src[j]==='e'||src[j]==='E')&&(src[j+1]==='+'||src[j+1]==='-'))j+=2;else j++}
      tokens.push({type:'num',val:src.slice(i,j),line,brace,paren,brack});prevSig='num';i=j;continue;
    }
    const three=src.slice(i,i+3),two=src.slice(i,i+2);
    let op=c;
    if(['===','!==','>>>','...','&&=','||=','??=','<<=','>>='].includes(three))op=three;
    else if(['==','!=','<=','>=','&&','||','??','=>','+=','-=','*=','/=','%=','++','--','<<','>>','?.','**'].includes(two))op=two;
    tokens.push({type:'punc',val:op,line,brace,paren,brack});
    if(op==='{')brace++;else if(op==='}')brace=Math.max(0,brace-1);
    else if(op==='(')paren++;else if(op===')')paren=Math.max(0,paren-1);
    else if(op==='[')brack++;else if(op===']')brack=Math.max(0,brack-1);
    prevSig=op;i+=op.length;
  }
  return tokens;
}

function collectDestructuredIds(tokens,idx){
  const out=[];
  let i=idx;
  const open=tokens[i]&&tokens[i].val;
  if(open!=='{'&&open!=='[')return {ids:out,next:i};
  const close=open==='{'?'}':']';
  let depth=0;
  for(;i<tokens.length;i++){
    const t=tokens[i];
    if(t.val===open){depth++;continue}
    if(t.val===close){depth--;if(depth===0){i++;break}continue}
    if(depth===1&&t.type==='id'){
      const nx=tokens[i+1],pv=tokens[i-1];
      if(open==='{'&&nx&&nx.val===':')continue;
      if(pv&&pv.val==='.')continue;
      out.push({name:t.val,line:t.line});
    }
  }
  return {ids:out,next:i};
}

function extractTopDecls(file,tokens){
  const decls=[];
  for(let i=0;i<tokens.length;i++){
    const t=tokens[i];
    if(t.brace!==0||t.paren!==0||t.brack!==0)continue;
    if(t.type==='kw'&&t.val==='function'){
      let j=i+1;if(tokens[j]&&tokens[j].val==='*')j++;
      if(tokens[j]&&tokens[j].type==='id'){
        const prev=tokens[i-1];
        const isExpr=prev&&(prev.val==='='||prev.val===':'||prev.val==='('||prev.val===','||prev.val==='return');
        if(!isExpr)decls.push({name:tokens[j].val,kind:'function',file,line:tokens[j].line});
      }
    }else if(t.type==='kw'&&t.val==='class'){
      if(tokens[i+1]&&tokens[i+1].type==='id')decls.push({name:tokens[i+1].val,kind:'class',file,line:tokens[i+1].line});
    }else if(t.type==='kw'&&(t.val==='const'||t.val==='let'||t.val==='var')){
      const prev=tokens[i-1];
      if(prev&&prev.val==='for')continue;
      const kind=t.val;
      let j=i+1;
      while(j<tokens.length){
        const cur=tokens[j];
        if(cur.type==='id'){
          decls.push({name:cur.val,kind,file,line:cur.line});
          j++;
        }else if(cur.val==='{'||cur.val==='['){
          const r=collectDestructuredIds(tokens,j);
          for(const d of r.ids)decls.push({name:d.name,kind,file,line:d.line});
          j=r.next;
        }else break;
        let hasMore=false;
        while(j<tokens.length){
          const tk=tokens[j];
          if(tk.brace===0&&tk.paren===0&&tk.brack===0){
            if(tk.val===','){j++;hasMore=true;break}
            if(tk.val===';')break;
            if(tk.line>(tokens[j-1]?tokens[j-1].line:0)&&tk.type==='kw'&&['const','let','var','function','async','if','for','while','try','switch','class'].includes(tk.val)){j--;break}
          }
          j++;
        }
        if(!hasMore)break;
      }
      i=Math.max(i,j);
    }
  }
  return decls;
}

const SIDE_EFFECT_GROUPS={
  dom:new Set(['$','document','requestAnimationFrame','cancelAnimationFrame','matchMedia']),
  audio:new Set(['snd','sfx','sndW','sfxW','play','radioLine','beginEncounterBgm','beginBattleBgmOnce','restoreExploreBgm','syncBgmState','syncAmbience','stopBgm','startBgm']),
  vfx_ui:new Set(['draw','renderLog','openOv','closeOv','dice','showDice','slashAttack','bluntAttack','pierceAttack','arrowAttack','gunAttack','encounter','showChapter','levelCard']),
  rng:new Set(['RNG','rnd','pick','r2','reseed','newSeed','urnd','upick']),
  net_sync:new Set(['push','E','send','fullSync','act','setPres','stgOpen','stgWait','stgClose']),
  storage:new Set(['LS','autoSave','dropSave','saveUI','saveMeta'])
};
const ASSIGN_OPS=new Set(['=','+=','-=','*=','/=','%=','&&=','||=','??=','++','--']);

function analyzeRepo(root=ROOT){
  const mf=JSON.parse(fs.readFileSync(path.join(root,'src/manifest.json'),'utf8'));
  const modules=[];
  const symbolOwner=new Map(); // name -> first decl {name,kind,file,line,redeclared:[]}

  for(const rel of mf.scripts){
    const abs=path.join(root,'src',rel);
    const code=fs.readFileSync(abs,'utf8');
    const lines=code.endsWith('\n')?code.split('\n').length-1:code.split('\n').length;
    const bytes=Buffer.byteLength(code,'utf8');
    const tokens=tokenizeJs(code);
    const decls=extractTopDecls(rel,tokens);
    for(const d of decls){
      if(!symbolOwner.has(d.name))symbolOwner.set(d.name,{...d,redeclared:[]});
      else symbolOwner.get(d.name).redeclared.push({file:rel,line:d.line,kind:d.kind});
    }
    modules.push({file:rel,lines,bytes,tokens,decls});
  }

  // 收集節點原始宣告（N={...} 內第一層鍵，及 N.XXX = {...}）與後續修補
  const nodeMap=new Map(); // nodeId -> {definedIn:{file,line}|null, patches:[{file,line,how}]}
  const ensureNode=id=>{if(!nodeMap.has(id))nodeMap.set(id,{id,definedIn:null,patches:[]});return nodeMap.get(id)};

  const edges=[]; // {from,to,symbol,type,line}
  const symbolRefs=new Map(); // name -> [{file,line,type}]
  const gFields=new Map(); // field -> {reads:Set,writes:Set,locs:[]}
  const fightFields=new Map();

  for(const m of modules){
    const localTop=new Set(m.decls.map(d=>d.name));
    const tks=m.tokens;
    m.sideEffects={dom:0,audio:0,vfx_ui:0,rng:0,net_sync:0,storage:0};
    m.outDeps=new Map(); // targetModule -> {read:Set,write:Set,call:Set,init:Set}
    m.nodeDefs=0;
    m.nodePatches=new Set();

    // 標記每個 token 是否位於延遲執行的 function 或箭頭函式主體內（頂層 { ... } 區塊仍屬載入期執行）
    const inDeferred=new Uint8Array(tks.length);
    const fnEnds=[]; // stack of {brace, paren, brack, exprArrow}
    for(let i=0;i<tks.length;i++){
      const t=tks[i];
      while(fnEnds.length){
        const top=fnEnds[fnEnds.length-1];
        if(!top.exprArrow){
          if(t.val==='}'&&t.brace===top.brace)fnEnds.pop();else break;
        }else{
          if(t.brace===top.brace&&t.paren===top.paren&&t.brack===top.brack&&(t.val===','||t.val===';'||(t.line>(tks[i-1]?.line||0)&&t.type==='kw'&&['const','let','var','function','async','if','for','while','try','switch','class'].includes(t.val)))){
            fnEnds.pop();
          }else if(t.paren<top.paren||t.brace<top.brace||t.brack<top.brack){
            fnEnds.pop();
          }else break;
        }
      }
      if(t.type==='kw'&&t.val==='function'){
        let j=i+1;while(j<tks.length&&tks[j].val!=='(')j++;
        if(j<tks.length){
          const p0=tks[j].paren+1;j++;
          while(j<tks.length&&!(tks[j].val===')'&&tks[j].paren===p0))j++;
          if(tks[j+1]&&tks[j+1].val==='{')fnEnds.push({brace:tks[j+1].brace+1,paren:0,brack:0,exprArrow:false,startAt:j+1});
        }
      }else if(t.val==='=>'){
        const nx=tks[i+1];
        if(nx&&nx.val==='{'){
          let k=i+2;const b0=nx.brace+1;
          while(k<tks.length&&!(tks[k].val==='}'&&tks[k].brace===b0))k++;
          const isIife=tks[k+1]?.val===')'&&tks[k+2]?.val==='(';
          if(!isIife)fnEnds.push({brace:b0,paren:0,brack:0,exprArrow:false,startAt:i+1});
        }else if(nx){
          fnEnds.push({brace:t.brace,paren:t.paren,brack:t.brack,exprArrow:true,startAt:i+1});
        }
      }else if(t.type==='id'&&tks[i+1]?.val==='('&&(tks[i-1]?.val==='{'||tks[i-1]?.val===','||(tks[i-1]?.val==='async'&&(tks[i-2]?.val==='{'||tks[i-2]?.val===',')))){
        let j=i+1;const p0=tks[j].paren+1;j++;
        while(j<tks.length&&!(tks[j].val===')'&&tks[j].paren===p0))j++;
        if(tks[j+1]&&tks[j+1].val==='{')fnEnds.push({brace:tks[j+1].brace+1,paren:0,brack:0,exprArrow:false,startAt:j+1});
      }else if(t.type==='id'&&(t.val==='get'||t.val==='set')&&tks[i+1]?.type==='id'&&tks[i+2]?.val==='('){
        let j=i+2;const p0=tks[j].paren+1;j++;
        while(j<tks.length&&!(tks[j].val===')'&&tks[j].paren===p0))j++;
        if(tks[j+1]&&tks[j+1].val==='{')fnEnds.push({brace:tks[j+1].brace+1,paren:0,brack:0,exprArrow:false,startAt:j+1});
      }
      if(fnEnds.some(f=>i>=f.startAt))inDeferred[i]=1;
    }

    // 1) 偵測 const N = { A1:{...}, ... } 或 Object.assign(N, { ... })
    for(let i=0;i<tks.length;i++){
      const t=tks[i];
      const isNDecl=(t.type==='id'&&t.val==='N'&&tks[i+1]&&tks[i+1].val==='='&&tks[i+2]&&tks[i+2].val==='{');
      const isNAssign=(t.type==='id'&&t.val==='Object'&&tks[i+1]?.val==='.'&&tks[i+2]?.val==='assign'&&tks[i+3]?.val==='('&&tks[i+4]?.val==='N'&&tks[i+5]?.val===','&&tks[i+6]?.val==='{');
      if(isNDecl||isNAssign){
        const braceIdx=isNDecl?i+2:i+6;
        const baseBrace=tks[braceIdx].brace;
        for(let j=braceIdx+1;j<tks.length;j++){
          const tk=tks[j];
          if(tk.val==='}'&&tk.brace===baseBrace+1)break;
          if(tk.brace===baseBrace+1&&tk.paren===tks[braceIdx].paren&&tk.brack===0){
            if((tk.type==='id'||tk.type==='str')&&tks[j+1]&&tks[j+1].val===':'){
              const id=tk.type==='str'?tk.val.slice(1,-1):tk.val;
              const rec=ensureNode(id);
              if(!rec.definedIn){rec.definedIn={file:m.file,line:tk.line};m.nodeDefs++}
              else{rec.patches.push({file:m.file,line:tk.line,how:'Object.assign/重覆定義'});m.nodePatches.add(id)}
            }
          }
        }
      }
      // N.ID = ... 或載入期修補 N.ID.xxx / Object.defineProperty(N.ID, ...)
      if(t.type==='id'&&t.val==='N'&&tks[i+1]?.val==='.'&&tks[i+2]?.type==='id'){
        const id=tks[i+2].val,n3=tks[i+3];
        if(n3&&n3.val==='='){
          const rec=ensureNode(id);
          if(!rec.definedIn){rec.definedIn={file:m.file,line:t.line};m.nodeDefs++}
          else{rec.patches.push({file:m.file,line:t.line,how:'N.'+id+'=覆蓋'});m.nodePatches.add(id)}
        }else if(!inDeferred[i]){
          const rec=ensureNode(id);
          rec.patches.push({file:m.file,line:t.line,how:'載入期修補 N.'+id});
          m.nodePatches.add(id);
        }
      }
      // engine_a.js ZAUD('NodeId/0/ok', ...) 標記路徑
      if(m.file==='engine_a.js'&&t.type==='str'&&/^['"][A-Za-z0-9_]+\/\d+\//.test(t.val)){
        const id=t.val.slice(1,-1).split('/')[0];
        const rec=ensureNode(id);
        rec.patches.push({file:m.file,line:t.line,how:'ZAUD 音效標記'});
        m.nodePatches.add(id);
      }
    }

    // 2) 掃描識別字：跨模組符號參考、G 狀態欄位、副作用
    for(let i=0;i<tks.length;i++){
      const t=tks[i];
      if(t.type!=='id')continue;
      const prev=tks[i-1],next=tks[i+1];
      if(prev&&(prev.val==='.'||prev.val==='?.'))continue;
      if(next&&next.val===':'&&prev&&(prev.val==='{'||prev.val===','))continue;

      for(const [grp,set] of Object.entries(SIDE_EFFECT_GROUPS)){
        if(set.has(t.val))m.sideEffects[grp]++;
      }

      if(t.val==='G'&&next&&(next.val==='.'||next.val==='?.')&&tks[i+2]?.type==='id'){
        const f=tks[i+2].val,after=tks[i+3],before=prev;
        if(!gFields.has(f))gFields.set(f,{reads:new Set(),writes:new Set()});
        const isW=(after&&ASSIGN_OPS.has(after.val))||(before&&(before.val==='++'||before.val==='--'||before.val==='delete'));
        gFields.get(f)[isW?'writes':'reads'].add(m.file);
        if(f==='fight'&&after&&(after.val==='.'||after.val==='?.')&&tks[i+4]?.type==='id'){
          const ff=tks[i+4].val,af2=tks[i+5];
          if(!fightFields.has(ff))fightFields.set(ff,{reads:new Set(),writes:new Set()});
          const isW2=(af2&&ASSIGN_OPS.has(af2.val))||(before&&before.val==='delete');
          fightFields.get(ff)[isW2?'writes':'reads'].add(m.file);
        }
      }

      if(localTop.has(t.val)){
        const owner=symbolOwner.get(t.val);
        if(owner&&owner.file===m.file&&owner.line===t.line)continue;
      }

      const owner=symbolOwner.get(t.val);
      if(!owner)continue;
      const isLoadTime=!inDeferred[i];
      const isWrite=(next&&ASSIGN_OPS.has(next.val))||(prev&&(prev.val==='++'||prev.val==='--'));
      const isCall=!isWrite&&next&&next.val==='(';
      const refType=isWrite?'write':isCall?'call':isLoadTime?'init':'read';

      if(!symbolRefs.has(t.val))symbolRefs.set(t.val,[]);
      symbolRefs.get(t.val).push({file:m.file,line:t.line,type:refType,loadTime:isLoadTime});

      if(owner.file!==m.file){
        if(!m.outDeps.has(owner.file))m.outDeps.set(owner.file,{read:new Set(),write:Set.prototype?new Set():null,call:new Set(),init:new Set()});
        const bucket=m.outDeps.get(owner.file);
        bucket[refType].add(t.val);
        if(isLoadTime)bucket.init.add(t.val);
        edges.push({from:m.file,to:owner.file,symbol:t.val,type:refType,loadTime:isLoadTime,line:t.line});
      }
    }
  }

  // 3) 檢查載入期順向初始化順序違規（模組 A 在載入期立即執行處參考了排在後面的模組 B）
  const orderIdx=new Map(mf.scripts.map((f,idx)=>[f,idx]));
  const initOrderRisks=[];
  for(const e of edges){
    if(!e.loadTime)continue;
    if(orderIdx.get(e.from)<orderIdx.get(e.to)){
      const sym=symbolOwner.get(e.symbol);
      initOrderRisks.push({...e,declKind:sym.kind,declLine:sym.line});
    }
  }

  // 4) Tarjan 強連通分量（執行期跨模組相依循環群組）
  const adj=new Map(mf.scripts.map(f=>[f,new Set()]));
  for(const m of modules)for(const target of m.outDeps.keys())adj.get(m.file).add(target);
  let idx=0;const indices=new Map(),low=new Map(),st=[],onSt=new Set(),sccs=[];
  function strong(v){
    indices.set(v,idx);low.set(v,idx);idx++;st.push(v);onSt.add(v);
    for(const w of adj.get(v)||[]){
      if(!indices.has(w)){strong(w);low.set(v,Math.min(low.get(v),low.get(w)))}
      else if(onSt.has(w))low.set(v,Math.min(low.get(v),indices.get(w)));
    }
    if(low.get(v)===indices.get(v)){
      const comp=[];while(true){const w=st.pop();onSt.delete(w);comp.push(w);if(w===v)break}
      if(comp.length>1)sccs.push(comp.reverse());
    }
  }
  for(const f of mf.scripts)if(!indices.has(f))strong(f);

  return {mf,modules,symbolOwner,symbolRefs,nodeMap,gFields,fightFields,initOrderRisks,sccs};
}

/* MODULE_MAP 檢查（主人 2026-12-07 改寫：拿掉寫死的行號、行數、大小，只寫「函式在哪個檔案」）
   檔案表格式固定三欄：| 檔案 | 用途與主要函式、資料 | 節點與地點 |
   1. src/manifest.json 的每個檔案（加 version.json、manifest.json、head.html）都要有一列，不能列不存在的檔案。
   2. 第二欄反引號裡的「純識別字」（例如 `ambientSpec`、`ITEMS`）必須是那個檔案的頂層宣告；`前綴*`（例如 `wound*`）要有一個頂層宣告以它開頭。
      宣告在別的檔案算錯置；只出現在註解、字串、物件欄位裡也不算。路徑、CSS、`物件.欄位` 這類不是識別字的不檢查（寫欄位、物件裡的方法用文字描述）。
   3. 第三欄每個反引號是劇情代號：`代號`（N 節點、LV 地點、END 結局，第一次定義在這個檔案）、`表.代號`（LV／ROUTE／XPL／END／N）或 `前綴*`（這個檔案定義的 N 節點有以它開頭的）。
      沒有定義任何節點、地點、結局的檔案（非劇情檔、story_events.js）第三欄寫「—」。
   4. 不准寫行號：第三欄以外不能出現反引號外的 L＋數字（例如 L74、L120-135、L120～135），也不能寫「檔名:數字」（例如 engine_b.js:58）。
      遊戲代號 L0～L3（警察局）只會出現在第三欄或反引號裡，不會被當成行號。要看行號：node tools/audit_deps.cjs --symbol <名稱>。
   md：可以傳入文件內容（測試的反向檢查用）；owners：劇情代號第一次定義的檔案（不傳就照 src/ 逐檔載入算）。 */
function storyOwners(root=ROOT){
  const {loadStaged}=require('../tests/helpers/content-vm.cjs');const vm=require('node:vm');const own=new Map();
  loadStaged(root,{onFile(f,c){for(const t of ['N','LV','END','ROUTE','XPL']){let tab;try{tab=vm.runInContext(`typeof ${t}==='undefined'?undefined:${t}`,c)}catch(e){continue}
    if(!tab||typeof tab!=='object')continue;for(const k of Object.keys(tab))if(!own.has(t+'.'+k))own.set(t+'.'+k,f)}}});
  return own;
}
const MAP_HEADER=/^\|\s*檔案\s*\|\s*用途與主要函式、資料\s*\|\s*節點與地點\s*\|\s*$/;
const LINE_REF=[/(?<![A-Za-z0-9_])L\d+(?:\s*[-～–~]\s*L?\d+)?(?![A-Za-z0-9_])/,/\.(?:js|cjs|json|html|py)\s*[:：]\s*\d+/];
function checkModuleMap(root=ROOT,audit=analyzeRepo(root),md=null,owners=null){
  md=md??fs.readFileSync(path.join(root,'docs/MODULE_MAP.md'),'utf8');
  owners=owners||storyOwners(root);
  const errors=[];
  const listedFiles=new Map();
  const lines=md.split('\n');
  let inTable=false;
  for(const [i,line] of lines.entries()){
    if(MAP_HEADER.test(line)){inTable=true;continue}
    if(/^\|\s*檔案\s*\|/.test(line))errors.push(`MODULE_MAP.md 第 ${i+1} 行：檔案表的欄位要是「| 檔案 | 用途與主要函式、資料 | 節點與地點 |」（不寫行數、大小）`);
    if(!line.startsWith('|'))inTable=false;
    let scan=line;
    const m=/^\|\s*`(src\/[^`]+)`\s*\|(.*)\|\s*$/.exec(line);
    if(m){
      const cells=m[2].split('|');
      if(!inTable||cells.length!==2){errors.push(`MODULE_MAP.md 第 ${i+1} 行（${m[1]}）：檔案列要剛好三欄，而且放在三欄的檔案表裡`);continue}
      const short=m[1].replace(/^src\//,'');
      if(listedFiles.has(short))errors.push(`MODULE_MAP.md 重複列出 src/${short}`);
      listedFiles.set(short,{desc:cells[0],nodes:cells[1],line:i+1});
      scan='| '+cells[0];/* 第三欄是劇情代號，不檢查行號 */
    }
    const bare=scan.replace(/`[^`]*`/g,'');
    for(const [k,re] of LINE_REF.entries()){const x=re.exec(k?scan:bare);if(x)errors.push(`MODULE_MAP.md 第 ${i+1} 行寫了行號「${x[0]}」：不寫行號，只寫函式在哪個檔案（要看行號用 node tools/audit_deps.cjs --symbol <名稱>）`)}
  }
  const expected=['version.json','manifest.json',audit.mf.head,...audit.mf.scripts];
  for(const f of expected)if(!listedFiles.has(f))errors.push(`MODULE_MAP.md 缺少檔案列：src/${f}`);
  for(const f of listedFiles.keys())if(!expected.includes(f))errors.push(`MODULE_MAP.md 列出不存在或未納入 manifest 的檔案：src/${f}`);
  const modByName=new Map(audit.modules.map(m=>[m.file,m]));
  const ownersByFile=new Map();for(const [k,f] of owners){if(!ownersByFile.has(f))ownersByFile.set(f,new Set());ownersByFile.get(f).add(k)}
  for(const [short,info] of listedFiles.entries()){
    const mod=modByName.get(short);
    const declaredHere=new Set(mod?mod.decls.map(d=>d.name):[]);
    for(const t of info.desc.matchAll(/`([^`]+)`/g))for(const part of t[1].split('／')){
      const sym=part.trim();
      if(/^[A-Za-z_$][A-Za-z0-9_$]*\*$/.test(sym)){const pre=sym.slice(0,-1);
        if(![...declaredHere].some(x=>x.startsWith(pre)))errors.push(`MODULE_MAP.md 宣稱 src/${short} 有 \`${sym}\`，但這個檔案沒有以「${pre}」開頭的頂層宣告`);continue}
      if(!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(sym))continue;
      if(declaredHere.has(sym))continue;
      const owner=audit.symbolOwner.get(sym);
      if(owner)errors.push(`MODULE_MAP.md 錯置：宣稱 src/${short} 有 \`${sym}\`，但它宣告在 src/${owner.file}`);
      else errors.push(`MODULE_MAP.md 宣稱 src/${short} 有 \`${sym}\`，但這個檔案沒有這個頂層宣告（只出現在註解、字串或欄位裡不算）`);
    }
    const mine=ownersByFile.get(short)||new Set();
    const nodeCell=info.nodes.trim();
    const codes=[...nodeCell.matchAll(/`([^`]+)`/g)].map(x=>x[1].trim());
    if(!mine.size){if(codes.length||nodeCell!=='—')errors.push(`MODULE_MAP.md src/${short}：這個檔案沒有定義節點、地點或結局，「節點與地點」寫「—」`);continue}
    if(!codes.length)errors.push(`MODULE_MAP.md src/${short}：這個檔案有定義節點、地點或結局，「節點與地點」至少列一個代號`);
    for(const code of codes){
      let ok=false;
      if(/^[A-Za-z_$][A-Za-z0-9_$]*\*$/.test(code)){const pre=code.slice(0,-1);ok=[...mine].some(k=>k.startsWith('N.'+pre))}
      else if(/^(N|LV|ROUTE|XPL|END)\.[A-Za-z0-9_$]+$/.test(code))ok=mine.has(code);
      else if(/^[A-Za-z0-9_$]+$/.test(code))ok=['N','LV','END'].some(t=>mine.has(t+'.'+code));
      if(!ok){const else_=[...owners].find(([k])=>k===code||k.endsWith('.'+code));
        errors.push(`MODULE_MAP.md 宣稱 src/${short} 定義 \`${code}\`，但`+(else_?`它第一次定義在 src/${else_[1]}`:'找不到這個節點、地點或結局'))}
    }
  }
  return {ok:errors.length===0,errors,checkedFiles:listedFiles.size};
}


function buildSummaryJson(audit){
  return {
    schema:1,
    moduleCount:audit.modules.length,
    topSymbolCount:audit.symbolOwner.size,
    redeclaredSymbols:[...audit.symbolOwner.values()].filter(s=>s.redeclared.length).map(s=>({
      name:s.name,first:`${s.file}:${s.line}`,again:s.redeclared.map(r=>`${r.file}:${r.line}`)
    })),
    initOrderRisks:audit.initOrderRisks,
    runtimeCycles:audit.sccs,
    globalGFields:[...audit.gFields.entries()].map(([field,v])=>({
      field,writers:[...v.writes],readers:[...v.reads]
    })).sort((a,b)=>b.writers.length+b.readers.length-(a.writers.length+a.readers.length)),
    fightFields:[...audit.fightFields.entries()].map(([field,v])=>({
      field,writers:[...v.writes],readers:[...v.reads]
    })).sort((a,b)=>b.writers.length+b.readers.length-(a.writers.length+a.readers.length)),
    modules:audit.modules.map(m=>({
      file:m.file,lines:m.lines,bytes:m.bytes,
      declCount:m.decls.length,
      nodeDefs:m.nodeDefs,
      nodePatches:m.nodePatches.size,
      sideEffects:m.sideEffects,
      dependsOn:[...m.outDeps.entries()].map(([to,b])=>({
        to,calls:b.call.size,reads:b.read.size,writes:b.write.size,initRefs:b.init.size,
        writtenSymbols:[...b.write]
      }))
    }))
  };
}

module.exports={tokenizeJs,analyzeRepo,checkModuleMap,storyOwners,buildSummaryJson};

if(require.main===module){
  const args=process.argv.slice(2);
  const audit=analyzeRepo(ROOT);

  if(args.includes('--symbol')){
    const name=args[args.indexOf('--symbol')+1];
    const owner=audit.symbolOwner.get(name);
    const refs=audit.symbolRefs.get(name)||[];
    console.log(JSON.stringify({symbol:name,declared:owner||null,references:refs},null,2));
    process.exit(owner?0:1);
  }
  if(args.includes('--node')){
    const id=args[args.indexOf('--node')+1];
    const rec=audit.nodeMap.get(id)||null;
    console.log(JSON.stringify(rec,null,2));
    process.exit(rec?0:1);
  }
  if(args.includes('--json')){
    const rawOut=args[args.indexOf('--json')+1];
    if(!rawOut||rawOut==='-'||rawOut.startsWith('--')){
      console.log(JSON.stringify(buildSummaryJson(audit),null,2));
    }else{
      const outPath=path.resolve(rawOut);
      fs.mkdirSync(path.dirname(outPath),{recursive:true});
      fs.writeFileSync(outPath,JSON.stringify(buildSummaryJson(audit),null,2)+'\n');
      console.log('已輸出相依摘要：'+outPath);
    }
  }
  if(args.includes('--check-map')){
    const res=checkModuleMap(ROOT,audit);
    if(!res.ok){
      console.error('MODULE_MAP.md 檢查未通過：');
      for(const e of res.errors)console.error(' - '+e);
      process.exit(1);
    }
    console.log(`MODULE_MAP.md 檢查通過（核對 ${res.checkedFiles} 個檔案列）`);
    process.exit(0);
  }
  if(!args.includes('--json')){
    const sum=buildSummaryJson(audit);
    console.log(`模組數：${sum.moduleCount}｜頂層全域符號：${sum.topSymbolCount}｜重複宣告：${sum.redeclaredSymbols.length}｜載入期順向風險：${sum.initOrderRisks.length}`);
    console.log('執行期跨模組雙向耦合群組（SCC）：',JSON.stringify(sum.runtimeCycles));
    if(sum.redeclaredSymbols.length)console.log('重複頂層宣告：',JSON.stringify(sum.redeclaredSymbols));
    console.log('跨最多模組寫入的 G 欄位 Top 12：');
    for(const g of sum.globalGFields.filter(x=>x.writers.length>=2).slice(0,12)){
      console.log(`  G.${g.field}：寫入 [${g.writers.join(', ')}]｜讀取 ${g.readers.length} 模組`);
    }
  }
}
