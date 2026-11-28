// 原始碼分檔正本（src/）與建置契約測試（2026-11-29 方案 B+ 第一階段）
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process');
const {buildHtml,checkBuild,writeBuild,validateVersion}=require('../tools/build.cjs');

const ROOT=path.resolve(__dirname,'..');

function makeSandbox(){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-build-test-'));
  fs.cpSync(path.join(ROOT,'src'),path.join(tmp,'src'),{recursive:true});
  fs.copyFileSync(path.join(ROOT,'assets-manifest.json'),path.join(tmp,'assets-manifest.json'));
  return tmp;
}

test('目前倉庫：根目錄 index.html 與 src/ 建置結果逐位元一致（禁止手改成品或漏跑建置）',()=>{
  const built=checkBuild(ROOT);
  assert.ok(built.bytes.length>1_000_000);
  assert.match(built.sha256,/^[0-9a-f]{64}$/);
});

test('可重現建置：移除舊 index.html 後乾淨重建、連續建置兩次均與倉庫 index.html 逐位元相同',()=>{
  const tmp=makeSandbox();
  try{
    assert.equal(fs.existsSync(path.join(tmp,'index.html')),false);
    assert.throws(()=>checkBuild(tmp),/找不到根目錄 index\.html/);
    const first=writeBuild(tmp);
    const second=buildHtml(tmp);
    const repoBytes=fs.readFileSync(path.join(ROOT,'index.html'));
    assert.equal(first.sha256,second.sha256);
    assert.equal(first.bytes.equals(second.bytes),true);
    assert.equal(first.bytes.equals(repoBytes),true);
    assert.doesNotThrow(()=>checkBuild(tmp));
  }finally{
    fs.rmSync(tmp,{recursive:true,force:true});
  }
});

test('建置錯誤防護：來源已改但成品過期、手動偷改 index.html、缺檔、順序重複或版本格式錯誤皆明確失敗',()=>{
  const tmp=makeSandbox();
  try{
    writeBuild(tmp);
    // 1. 手改 index.html
    fs.appendFileSync(path.join(tmp,'index.html'),' ');
    assert.throws(()=>checkBuild(tmp),/不一致/);
    writeBuild(tmp);
    // 2. 改 src/ 但未重建 index.html
    const itemsPath=path.join(tmp,'src/items.js');
    const origItems=fs.readFileSync(itemsPath,'utf8');
    fs.writeFileSync(itemsPath,origItems+'\n// 測試改動\n');
    assert.throws(()=>checkBuild(tmp),/不一致/);
    fs.writeFileSync(itemsPath,origItems);
    assert.doesNotThrow(()=>checkBuild(tmp));
    // 3. 缺少模組檔案
    const qtePath=path.join(tmp,'src/qte.js');
    const origQte=fs.readFileSync(qtePath);
    fs.unlinkSync(qtePath);
    assert.throws(()=>buildHtml(tmp),/缺少模組檔案：src\/qte\.js/);
    fs.writeFileSync(qtePath,origQte);
    // 4. 重複模組或非法路徑
    const mfPath=path.join(tmp,'src/manifest.json');
    const mf=JSON.parse(fs.readFileSync(mfPath,'utf8'));
    fs.writeFileSync(mfPath,JSON.stringify({...mf,scripts:[...mf.scripts,'items.js']}));
    assert.throws(()=>buildHtml(tmp),/重複模組/);
    fs.writeFileSync(mfPath,JSON.stringify({...mf,scripts:['../index.html']}));
    assert.throws(()=>buildHtml(tmp),/非法模組路徑/);
    fs.writeFileSync(mfPath,JSON.stringify(mf,null,2)+'\n');
    // 5. 無效版本資料
    for(const bad of [null,[],{v:'0.71.4',b:151},{v:'bad',b:151,t:'2026-11-29T00:00:00+08:00'},{v:'0.71.4',b:0,t:'2026-11-29T00:00:00+08:00'},{v:'0.71.4',b:151,t:'not-a-date'},{v:'0.71.4',b:151,t:'2026-11-29T00:00:00+08:00',extra:1}]){
      assert.throws(()=>validateVersion(bad));
    }
  }finally{
    fs.rmSync(tmp,{recursive:true,force:true});
  }
});

test('向後相容：保留未修改的 split_index.py 仍可切開建置後的 index.html',()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-split-compat-'));
  try{
    execFileSync('python3',[path.join(ROOT,'tools/split_index.py'),path.join(ROOT,'index.html'),tmp],{stdio:'pipe'});
    assert.equal(fs.existsSync(path.join(tmp,'head.html')),true);
    assert.equal(fs.existsSync(path.join(tmp,'scr.js')),true);
  }finally{
    fs.rmSync(tmp,{recursive:true,force:true});
  }
});

test('模組完整性：src/manifest.json 中每個 JS 模組各自皆為語法合法的完整 JavaScript 檔案（禁止跨檔切斷陳述式）',()=>{
  const vm=require('node:vm');
  const mf=JSON.parse(fs.readFileSync(path.join(ROOT,'src/manifest.json'),'utf8'));
  assert.ok(mf.scripts.length>=14);
  for(const rel of mf.scripts){
    const code=fs.readFileSync(path.join(ROOT,'src',rel),'utf8');
    assert.doesNotThrow(()=>new vm.Script(code,{filename:'src/'+rel}),rel);
  }
});
