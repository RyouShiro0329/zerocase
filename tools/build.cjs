#!/usr/bin/env node
// 零號病例：唯一共用建置器（從 src/ 與 assets-manifest.json 可重現產生根目錄 index.html）。
// 用法：
//   node tools/build.cjs          由 src/ 建置根目錄 index.html（不升版、不取當下時間、不讀舊 index.html）
//   node tools/build.cjs --check  唯讀檢查：確認根目錄 index.html 與 src/ 重建結果逐位元一致（不一致或失敗回傳非 0）
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');

function validateVersion(ver){
  if(!ver||typeof ver!=='object'||Array.isArray(ver))throw new Error('src/version.json 格式錯誤');
  const keys=Object.keys(ver);
  if(keys.length!==3||!keys.every(k=>['v','b','t'].includes(k)))throw new Error('src/version.json 欄位必須恰為 v, b, t');
  if(typeof ver.v!=='string'||!/^\d+\.\d+\.\d+$/.test(ver.v))throw new Error('版本號 v 格式錯誤：'+ver.v);
  if(!Number.isSafeInteger(ver.b)||ver.b<=0)throw new Error('Build 號 b 必須為正整數：'+ver.b);
  if(typeof ver.t!=='string'||!Number.isFinite(Date.parse(ver.t)))throw new Error('版本時間 t 格式錯誤：'+ver.t);
}

function buildHtml(root=path.resolve(__dirname,'..')){
  const srcDir=path.join(root,'src');
  const mfPath=path.join(srcDir,'manifest.json');
  const verPath=path.join(srcDir,'version.json');
  const assetMfPath=path.join(root,'assets-manifest.json');
  for(const [label,p] of [['src/manifest.json',mfPath],['src/version.json',verPath],['assets-manifest.json',assetMfPath]]){
    if(!fs.existsSync(p))throw new Error('缺少必要建置輸入：'+label);
  }
  const mf=JSON.parse(fs.readFileSync(mfPath,'utf8'));
  const ver=JSON.parse(fs.readFileSync(verPath,'utf8'));
  validateVersion(ver);
  if(!mf||typeof mf.shell_prefix!=='string'||typeof mf.shell_suffix!=='string'||typeof mf.head!=='string'||!Array.isArray(mf.scripts)||!mf.scripts.length){
    throw new Error('src/manifest.json 結構不完整');
  }
  if(new Set(mf.scripts).size!==mf.scripts.length)throw new Error('src/manifest.json 含有重複模組');

  const assetMf=JSON.parse(fs.readFileSync(assetMfPath,'utf8'));
  if(!assetMf||!Array.isArray(assetMf.assets)||!assetMf.assets.length)throw new Error('assets-manifest.json 缺少 assets 清單');
  const assets=assetMf.assets;

  const headPath=path.join(srcDir,mf.head);
  if(!fs.existsSync(headPath))throw new Error('缺少模組檔案：src/'+mf.head);
  let head=fs.readFileSync(headPath,'utf8').replace(/\r\n/g,'\n');

  const parts=[];
  for(const rel of mf.scripts){
    if(rel.includes('..')||path.isAbsolute(rel))throw new Error('非法模組路徑：'+rel);
    const p=path.join(srcDir,rel);
    if(!fs.existsSync(p))throw new Error('缺少模組檔案：src/'+rel);
    parts.push(fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n'));
  }

  const verLine=`const ZC_VER={"v": ${JSON.stringify(ver.v)}, "b": ${ver.b}, "t": ${JSON.stringify(ver.t)}};`;
  let body=parts.join('');
  const placeholder=/^const ZC_ASSET_INDEX=\/\* __ZC_ASSET_INDEX__ \*\/\[\]; \/\/ tools\/build_assets\.cjs 產生$/m;
  const matches=body.match(new RegExp(placeholder.source,'gm'))||[];
  if(matches.length!==1)throw new Error(`ZC_ASSET_INDEX 佔位符必須恰有 1 處，實際找到 ${matches.length} 處`);
  body=body.replace(placeholder,'const ZC_ASSET_INDEX='+JSON.stringify(assets)+'; // tools/build_assets.cjs 產生');

  let html=mf.shell_prefix+head+'<script>\n'+verLine+'\n'+body+'</script>\n'+mf.shell_suffix;

  for(const f of assets){
    const escaped=f.url.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const suffix=f.url==='fonts/tw-kai-game.woff2'?'?v='+f.hash.slice(0,8)+'&zc-h='+f.hash:'?zc-h='+f.hash;
    const css=new RegExp('(url\\(\\s*["\']?)'+escaped+'(?:\\?[^"\')\\s]*)?(["\']?\\s*\\))','g');
    html=html.replace(css,(_,before,after)=>before+f.url+suffix+after);
    if(f.type==='font'){
      const preload=new RegExp('(<link rel="preload" href=")'+escaped+'(?:\\?[^"]*)?(" as="font")','g');
      html=html.replace(preload,(_,before,after)=>before+f.url+suffix+after);
    }
  }
  const bytes=Buffer.from(html,'utf8');
  const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
  return {html,bytes,sha256,version:ver};
}

function checkBuild(root=path.resolve(__dirname,'..')){
  const outPath=path.join(root,'index.html');
  if(!fs.existsSync(outPath))throw new Error('找不到根目錄 index.html（請先執行 node tools/build.cjs）');
  const built=buildHtml(root);
  const current=fs.readFileSync(outPath);
  if(!current.equals(built.bytes)){
    const curSha=crypto.createHash('sha256').update(current).digest('hex');
    throw new Error(`index.html 與 src/ 建置結果不一致（可能漏跑 node tools/build.cjs 或直接手改了 index.html）：現有 ${curSha.slice(0,12)} ≠ 應為 ${built.sha256.slice(0,12)}`);
  }
  return built;
}

function writeBuild(root=path.resolve(__dirname,'..')){
  const built=buildHtml(root);
  fs.writeFileSync(path.join(root,'index.html'),built.bytes);
  return built;
}

module.exports={buildHtml,checkBuild,writeBuild,validateVersion};

if(require.main===module){
  try{
    const checkOnly=process.argv.includes('--check');
    const r=checkOnly?checkBuild():writeBuild();
    console.log(`${checkOnly?'建置檢查通過':'已建置 index.html'}：v${r.version.v}／Build ${r.version.b}　${r.bytes.length} bytes　SHA-256 ${r.sha256}`);
  }catch(e){
    console.error('建置失敗：'+e.message);
    process.exit(1);
  }
}
