// v0.71.3 壓力改名專項；不更新既有測試或截圖基準。
const {chromium}=require('../../tests/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {ROOT,prepare,scene,settled}=require('../../tests/helpers/fixed-scenes.cjs');
const {inspectLayout}=require('../../tests/helpers/ui-contract.cjs');
const OUT=path.join(ROOT,'docs/qa_v0.71.3'),origin='http://qa.invalid';
async function run(){
 fs.mkdirSync(OUT,{recursive:true});
 const alternate=process.env.QA_CHROMIUM_MODULE?require(process.env.QA_CHROMIUM_MODULE):null;
 const options=alternate?{executablePath:await alternate.executablePath(),args:alternate.args.filter(x=>x!=='--single-process')}:{};
 const b=await chromium.launch(options),checks=[];
 try{for(const [width,height] of [[844,390],[393,690]]){
  const ctx=await b.newContext({viewport:{width,height},hasTouch:true,deviceScaleFactor:1,locale:'zh-TW',timezoneId:'Asia/Taipei',serviceWorkers:'block'});
  await prepare(ctx);await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();const f=path.resolve(ROOT,'.'+decodeURIComponent(u.pathname));if(!f.startsWith(ROOT+path.sep))return route.abort();return fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.fulfill({status:404,body:'404'})});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/index.html');await scene(p,'exploration');
  await p.evaluate(()=>{const q=G.players[0];q.fe=45;LOG=[];setFear(q,50);draw();panel('bag');layout()});await settled(p);
  const bag=await p.locator('#ov').innerText();assert.match(bag,/壓力/);assert.match(bag,/焦躁/);assert.doesNotMatch(bag,/恐懼|發瘋|驚恐/);
  const bagLayout=await p.evaluate(inspectLayout,['#ov .box']);assert.deepEqual(bagLayout.issues,[]);await p.screenshot({path:path.join(OUT,`${width}x${height}-bag.png`)});
  await p.evaluate(()=>{closeOv();setFear(G.players[0],75);draw();drawDD();layout()});await settled(p);
  const dd=await p.locator('#tdd').innerText();assert.match(dd,/壓力/);assert.match(dd,/崩潰邊緣/);assert.doesNotMatch(dd,/恐懼|發瘋|驚恐/);
  const log=await p.locator('#log').innerText();assert.match(log,/壓力 \+5，陷入「焦躁」。/);assert.match(log,/壓力 \+25，陷入「崩潰邊緣」。/);assert.doesNotMatch(log,/目前|[／/]100/);
  await p.screenshot({path:path.join(OUT,`${width}x${height}-status.png`)});
  await p.evaluate(async()=>{$('#tdd').hidden=true;setFear(G.players[0],100);await deathCheck();draw();layout()});await settled(p);
  const text=await p.locator('#choices').innerText();assert.match(text,/失控/);assert.doesNotMatch(text,/發瘋/);await p.screenshot({path:path.join(OUT,`${width}x${height}-ending.png`)});
  checks.push({viewport:`${width}x${height}`,status:'通過',browser:b.version(),bagLayout,consoleErrors:errors});assert.deepEqual(errors,[]);await ctx.close();
 }}finally{await b.close()}
 fs.writeFileSync(path.join(OUT,'browser.json'),JSON.stringify({checks,phone:'待主人實機驗收'},null,2)+'\n');console.log(JSON.stringify(checks.map(x=>({viewport:x.viewport,status:x.status,browser:x.browser,consoleErrors:x.consoleErrors})),null,2));
}
run().catch(e=>{console.error(e.stack);process.exitCode=1});
