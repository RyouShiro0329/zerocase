// 封面38號：三尺寸實際DOM、圖案載入與可見性、刪句與兩個入口。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const {prepare,settled}=require(ROOT+'/tests/helpers/fixed-scenes.cjs');
const BE=require(ROOT+'/tests/helpers/browser-errors.cjs');
const OUT=path.join(ROOT,'docs/qa/opening-zero-mark');
(async()=>{
fs.mkdirSync(OUT,{recursive:true});process.env.QA_SERVE='route';
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
const report=[];
try{for(const [width,height] of [[844,390],[393,690],[1280,720]])for(const account of [false,true]){
const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,locale:'zh-TW',timezoneId:'Asia/Taipei',serviceWorkers:'block'});
await prepare(ctx);await BE.serve(ctx,'http://qa.invalid',ROOT);
const p=await ctx.newPage();const errors=BE.watch(p,'http://qa.invalid');await p.goto('http://qa.invalid/index.html');
if(account)await p.evaluate(()=>{NET.kind='fb';NET.F={};gateAcct()});
await settled(p);
assert.equal(await p.locator('#gate .note').count(),1);
const logo=p.locator('#gate .mark img');assert.equal(await logo.count(),1);assert.equal(await logo.isVisible(),true);
const image=await logo.evaluate(async el=>{await el.decode();return {src:el.getAttribute('src'),width:el.naturalWidth,height:el.naturalHeight}});
assert.equal(image.src,'img/opening-zero-mark.png');assert.equal(image.width,1254);assert.equal(image.height,1254);
assert.equal(await p.locator('#gate .mark').textContent(),'');
assert.match(await p.locator('#gate').evaluate(el=>getComputedStyle(el).backgroundImage),/opening-case-cover\.png/);
assert.equal(await p.locator('#gate').textContent().then(t=>t.includes('2038 年。你在一間陌生')),false);
assert.match(await p.locator('#gate .note').textContent(),/會切換成橫向全螢幕並開啟音效/);
for(const el of await p.locator('#gate .mark,#gate h1,#gateGo,#gateNo,#gate .note,#gacct:not([hidden])').all()){
const b=await el.boundingBox();assert(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width+.1&&b.y+b.height<=height+.1,await el.textContent());}
const shot=`${width}x${height}${account?'-account':''}.png`;await p.screenshot({path:OUT+'/'+shot});
await p.locator('#gateNo').click();assert.equal(await p.evaluate(()=>BOOTED),true);assert.equal(await p.locator('#gate').isVisible(),false);await p.locator('[data-cat="story"]').waitFor({state:'visible',timeout:10000});assert.equal(await p.evaluate(()=>SCR),'menu');
// 重載後走另一個真實入口；正式Google登入與Android全螢幕另待實機。
await p.reload();await settled(p);await p.locator('#gateGo').click();assert.equal(await p.evaluate(()=>BOOTED),true);assert.equal(await p.locator('#gate').isVisible(),false);await p.locator('[data-cat="story"]').waitFor({state:'visible',timeout:10000});assert.equal(await p.evaluate(()=>SCR),'menu');
assert.equal(errors.required.length,0,JSON.stringify(errors.required));
report.push({width,height,account,result:'通過',logoDecoded:true,logoVisible:true,copyRemoved:true,bothEntriesWorked:true,requiredErrors:errors.required,screenshot:shot});await ctx.close();
}}finally{await browser.close()}
fs.writeFileSync(OUT+'/report.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1});
