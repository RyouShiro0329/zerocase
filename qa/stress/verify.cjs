// v0.71.3：獨立驗證；既有 tests/ 與 guard 保持不變。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../..'),helper=path.join(root,'tests/helpers/audio-game.cjs');
const previous=cp.execFileSync('git',['show','f08f191:index.html'],{cwd:root,encoding:'utf8',maxBuffer:8e6});
const helperSource=fs.readFileSync(helper,'utf8');
const baselineModule=new Module(helper,module);baselineModule.filename=helper;baselineModule.paths=module.paths;
baselineModule._compile(helperSource.replace(/^const html=.*;$/m,()=> 'const html='+JSON.stringify(previous)+';'),helper);
const current=require(helper).game,baseline=baselineModule.exports.game;
function setup(factory=current){const g=factory();g.run("newRun([{kind:'custom',pid:'p1',name:'甲',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:0},load:{}}],{diff:'normal'},'solo');globalThis.p=G.players[0];G.lv='A';G.node='A1';LOG=[]");return g}
test('一般累積是上一版一半，妲爾繼續再減半；保留所有既有倍率及最少一點取整',()=>{
 const a=setup(),b=setup(baseline);let cases=0;
 for(const mode of ['solo','mp'])for(const night of [false,true])for(const cha of [0,3,20])for(const traits of [[],['calm'],['immune'],['calm','immune']])for(const kind of ['custom','dar']){
  const config=`p.kind=${JSON.stringify(kind)};p.traits=${JSON.stringify(traits)};p.st.CHA=${cha};ROLE=${JSON.stringify(mode==='mp'?'host':'solo')};G.mode=${JSON.stringify(mode)};G.clock=${night?0:720}`;
  a.run(config);b.run(config);
  const old=b.run('fearRate(p)'),rate=a.run('fearRate(p)');assert.equal(rate,old*.5);
  for(const n of [1,2,4,5,8,10,12,15,20,40]){a.run(`p.fe=0;scare(p,${n})`);assert.equal(a.run('p.fe'),Math.max(1,Math.round(n*old*.5)));cases++}
 }
 console.log('已核對 '+cases+' 組來源量與倍率組合。');
 a.run("p.traits=[];p.st.CHA=0;G.clock=720;p.kind='custom'");const normal=a.run('fearRate(p)');a.run("p.kind='dar'");assert.equal(a.run('fearRate(p)'),normal*.5);
});
test('劇情、驚嚇、重擊套用減半；疲勞直接加四、睡眠與其他緩解量不變',async()=>{
 const g=setup();g.run('G.clock=720');await g.run('outcome({p:{fear:8}},p)');assert.equal(g.run('p.fe'),4);
 g.run('p.fe=0;check=async()=>({ok:true})');await g.run('resistFear(p,8)');assert.equal(g.run('p.fe'),2);
 g.run('p.fe=0;check=async()=>({ok:false})');await g.run('resistFear(p,8)');assert.equal(g.run('p.fe'),4);
 g.run("p.fe=0;p.max=20;hitFx({type:'infected',id:0},{},p,3,false)");assert.equal(g.run('p.fe'),0);
 g.run("hitFx({type:'infected',id:0},{},p,3,true)");assert.equal(g.run('p.fe'),4);
 for(const kind of ['custom','dar']){const a=setup(),b=setup(baseline);const config=`p.kind=${JSON.stringify(kind)};p.fe=0;p.fat=5;p.tF=179;p.hun=10;p.thi=10;G.clock=600`;a.run(config);b.run(config);await a.run('passTime(1)');await b.run('passTime(1)');assert.equal(a.run('p.fe'),4);assert.equal(a.run('p.fe'),b.run('p.fe'))}
 for(const action of ['relax(p,20,true,1)','SLPM=240;sleepFx(true)','SLPM=480;sleepFx(false)',"p.items.sedative=1;useItem(p,'sedative')","p.items.coffee=1;useItem(p,'coffee')",'gainXP(p,999)']){
  const a=setup(),b=setup(baseline);a.run('p.fe=80');b.run('p.fe=80');await a.run(action);await b.run(action);assert.equal(a.run('p.fe'),b.run('p.fe'),action)
 }
});
test('壓力名稱、五階段、增減紀錄與舊存檔欄位一致；單人敗北及多人失控救援保留',async()=>{
 const g=setup();assert.equal(g.run('FSTG.join("、")'),'平靜、緊繃、焦躁、崩潰邊緣、失控');
 for(const [fe,stage] of [[0,0],[24,0],[25,1],[49,1],[50,2],[74,2],[75,3],[99,3],[100,4]]){g.run(`p.fe=${fe}`);assert.equal(g.run('fstg(p)'),stage)}
 g.run('p.fe=98;LOG=[];setFear(p,120)');const text=g.run('LOG.map(x=>x[0]).join(" ")');assert.match(text,/壓力 \+2，陷入「失控」。/);assert.doesNotMatch(text,/恐懼|發瘋|目前|[／/]100/);
 const a=setup(),b=setup(baseline);await a.run('p.fe=100;deathCheck()');await b.run('p.fe=100;deathCheck()');for(const expr of ['p.dead','p.mad','p.hp','!!G.over'])assert.equal(a.run(expr),b.run(expr),expr);
 const m=setup();m.run("ROLE='host';G.mode='mp';globalThis.q=makePlayer({kind:'custom',pid:'p2',name:'乙',st:{STR:2,AGI:2,CON:2,PER:2,INT:2,CHA:0},load:{}},1);G.players.push(q);p.fe=100");await m.run('deathCheck()');assert.equal(m.run('p.mad'),1);assert.equal(m.run('p.dead'),0);assert.equal(m.run('!!G.over'),false);
 m.run('q.items.sedative=1');await m.run("useItem(q,'sedative','p1')");assert.equal(m.run('p.mad'),0);assert.equal(m.run('p.fe'),70);
 assert.match(g.run('vitBars(p)'),/壓力/);assert.doesNotMatch(g.run('vitBars(p)'),/恐懼|發瘋|驚恐/);
});
