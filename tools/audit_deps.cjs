#!/usr/bin/env node
// 零號病例：靜態詞法與執行期相依性稽核工具（零外部套件，唯讀不改遊戲）
// 用法：
//   node tools/audit_deps.cjs                 印出全模組相依摘要、循環群組與高風險狀態讀寫統計
//   node tools/audit_deps.cjs --symbol <名稱> 查詢指定全域函式／常數的宣告位置與跨模組讀／寫／呼叫點（省額度定位用）
//   node tools/audit_deps.cjs --node <節點ID> 查詢指定劇情節點 N[id] 的原始宣告與所有載入期修補位置
//   node tools/audit_deps.cjs --check-map     檢查 docs/MODULE_MAP.md 檔案清單、行數與列出的符號是否與 src/ 實際一致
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

function checkModuleMap(root=ROOT,audit=analyzeRepo(root)){
  const mapPath=path.join(root,'docs/MODULE_MAP.md');
  const md=fs.readFileSync(mapPath,'utf8');
  const errors=[];
  const listedFiles=new Map();

  for(const line of md.split('\n')){
    const m=/^\|\s*`(src\/[^`]+)`\s*\|\s*(\d+)\s*\|\s*([^|]+)\|\s*([^|]+)\|/.exec(line);
    if(!m)continue;
    const [,relSrc,lineStr,,desc]=m;
    const short=relSrc.replace(/^src\//,'');
    listedFiles.set(short,{docLines:Number(lineStr),desc});
  }

  const expected=['version.json','manifest.json',audit.mf.head,...audit.mf.scripts];
  for(const f of expected){
    if(!listedFiles.has(f))errors.push(`MODULE_MAP.md 缺少檔案列：src/${f}`);
  }
  for(const f of listedFiles.keys()){
    if(!expected.includes(f))errors.push(`MODULE_MAP.md 列出不存在或未納入 manifest 的檔案：src/${f}`);
  }

  const modByName=new Map(audit.modules.map(m=>[m.file,m]));
  const IGNORE_TOKENS=new Set(['v','b','t','c','go','next','rc','boss:1','±N']);

  for(const [short,info] of listedFiles.entries()){
    const abs=path.join(root,'src',short);
    if(!fs.existsSync(abs))continue;
    const raw=fs.readFileSync(abs,'utf8');
    const actualLines=raw.endsWith('\n')?raw.split('\n').length-1:raw.split('\n').length;
    if(Math.abs(actualLines-info.docLines)>5){
      errors.push(`src/${short} 行數與 MODULE_MAP.md 差距過大：文件寫 ${info.docLines} 行，實際 ${actualLines} 行`);
    }
    const mod=modByName.get(short);
    if(!mod)continue;
    const declaredHere=new Set(mod.decls.map(d=>d.name));
    const isStory=short.startsWith('story');
    for(const m of info.desc.matchAll(/`([^`]+)`/g)){
      for(const part of m[1].split('／')){
        const sym=part.trim();
        if(!sym||IGNORE_TOKENS.has(sym))continue;
        if(sym.startsWith('<')||sym.endsWith('.mp3')||sym.endsWith('.js')||sym.includes('.'))continue;
        if(sym.endsWith('*')){
          const prefix=sym.slice(0,-1);
          const hasPrefix=[...declaredHere].some(x=>x.startsWith(prefix))||[...mod.nodePatches].some(x=>x.startsWith(prefix))||[...audit.nodeMap.values()].some(n=>n.id.startsWith(prefix)&&n.definedIn?.file===short);
          if(!hasPrefix)errors.push(`MODULE_MAP.md 宣稱 src/${short} 含有 \`${sym}\`，但該檔未找到此前綴的頂層宣告或節點`);
          continue;
        }
        if(!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(sym))continue;
        // 劇情模組中的 1～3 碼大寫區域／節點代號（如 A, E, G, P, Q, O, OF, OB, WP, CA, BM, S1）
        if(isStory&&/^[A-Z][A-Z0-9]{0,2}$/.test(sym)&&new RegExp(`(L:\\s*'${sym}'|\\b${sym}\\s*:\\s*\\{|LV\\.${sym}\\b|N\\.${sym}\\b)`).test(raw))continue;
        if(declaredHere.has(sym))continue;
        const owner=audit.symbolOwner.get(sym);
        if(owner&&owner.file!==short){
          errors.push(`MODULE_MAP.md 錯置符號：宣稱 src/${short} 含有 \`${sym}\`，但 \`${sym}\` 實際宣告於 src/${owner.file}:${owner.line}`);
          continue;
        }
        const rawHas=new RegExp(`\\b${sym}\\b`).test(raw);
        if(!rawHas){
          errors.push(`MODULE_MAP.md 宣稱 src/${short} 含有 \`${sym}\`，但該檔完全未出現此代號`);
        }
      }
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

module.exports={tokenizeJs,analyzeRepo,checkModuleMap,buildSummaryJson};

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
