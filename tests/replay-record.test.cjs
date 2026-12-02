// replay-compare.cjs --record 拒絕寫函式效果基準 fn-effects.json（Claude 2026-12-02，主人選定的自動檢查第 5 項）
// 函式效果基準照現在的原始碼重抓旗標清單，刪掉程式時清單一變、所有狀態跟著變（docs/BASELINES.md 三）。
// 要重記函式效果只能用 tools/fn-effects-diff.cjs --save-new（沿用舊基準的旗標清單）。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const R=require('../tools/replay-compare.cjs');
const SRC_PATH=path.join(__dirname,'..','tools','replay-compare.cjs');

// 原始碼檢查：所有寫檔都在 writeRecord 裡；不准呼叫 FE.record（會重抓旗標清單）、不准把 FE_BASELINE 拿去寫
function sourceProblems(src){
 const bad=[];
 const fnStart=src.indexOf('function writeRecord(');
 const fnEnd=fnStart<0?-1:src.indexOf('\n}\n',fnStart);
 if(fnStart<0||fnEnd<0)bad.push('找不到 writeRecord');
 const writes=[...src.matchAll(/\b(writeFileSync|writeFile|appendFileSync|createWriteStream|copyFileSync|renameSync)\s*\(/g)];
 for(const m of writes){
  const inRecord=m.index>fnStart&&m.index<fnEnd;
  const arg=src.slice(m.index,src.indexOf(')',m.index)+1);
  // 逐步紀錄的 --dump 寫到指定資料夾（open／writeSync），不在這個清單裡
  if(!inRecord)bad.push('writeRecord 以外有寫檔：'+arg.slice(0,80));
 }
 if(/FE\.record\s*\(/.test(src))bad.push('呼叫了 FE.record（會照現在的原始碼重抓旗標清單）');
 if(/(writeFileSync|writeFile|appendFileSync|copyFileSync|renameSync)\s*\(\s*FE_BASELINE/.test(src))bad.push('把 FE_BASELINE 拿去寫');
 const main=src.slice(src.indexOf("if(args.includes('--record')){"));
 if(!/writeRecord\(cur\)/.test(main.slice(0,400)))bad.push('--record 沒有走 writeRecord');
 return bad;
}

test('--record 只寫重播基準，拒絕寫 fn-effects.json',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-rec-'));
 const feBefore=fs.readFileSync(R.FE_BASELINE);
 const fake=[{id:1,seed:1,start:'A1',status:'PASS',result:'x',actions:0,errors:[],steps:[],all:'0'}];
 const out=path.join(tmp,'replay.json');
 assert.deepEqual(R.writeRecord(fake,{baseline:out}),[out]);
 assert.deepEqual(fs.readdirSync(tmp),['replay.json'],'只能多出 replay.json');
 assert.ok(fs.readFileSync(R.FE_BASELINE).equals(feBefore),'fn-effects.json 被改了');
 assert.throws(()=>R.writeRecord(fake,{baseline:R.FE_BASELINE}),/拒絕寫函式效果基準/);
 assert.throws(()=>R.writeRecord(fake,{baseline:path.join(tmp,'fn-effects.json')}),/拒絕寫函式效果基準/);
 assert.ok(!fs.existsSync(path.join(tmp,'fn-effects.json')));
 assert.ok(fs.readFileSync(R.FE_BASELINE).equals(feBefore));
});

test('replay-compare.cjs 原始碼：寫檔只在 writeRecord，沒有寫 fn-effects.json 的路',()=>{
 const bad=sourceProblems(fs.readFileSync(SRC_PATH,'utf8'));
 assert.deepEqual(bad,[],bad.join('\n'));
});

test('反向檢查：把舊的「--record 順便重記 fn-effects.json」加回去，原始碼檢查會失敗',()=>{
 const src=fs.readFileSync(SRC_PATH,'utf8');
 const k=src.indexOf("   writeRecord(cur);");assert.ok(k>0);
 const old=src.slice(0,k)+"   writeRecord(cur);fs.writeFileSync(FE_BASELINE,JSON.stringify({結果:FE.record(html)}));\n"+src.slice(k+"   writeRecord(cur);".length+1);
 const bad=sourceProblems(old);
 assert.ok(bad.some(x=>x.includes('FE.record')),'沒抓到 FE.record');
 assert.ok(bad.some(x=>x.includes('FE_BASELINE')),'沒抓到寫 FE_BASELINE');
 assert.ok(bad.some(x=>x.includes('writeRecord 以外有寫檔')));
});
