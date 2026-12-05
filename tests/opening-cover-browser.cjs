// 封面整合：和原版實際 DOM 比較控制項位置，並檢查圖片及入口操作。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const {prepare,settled}=require('./helpers/fixed-scenes.cjs');
const BE=require('./helpers/browser-errors.cjs');
const ROOT=path.resolve(__dirname,'..'),OUT=path.join(ROOT,'docs/qa/opening-case-cover');
const origin='http://qa.invalid';
const previous=execFileSync('git',['show','c89eb81:index.html'],{cwd:ROOT,maxBuffer:5*1024*1024}).toString();
const controls='#gate h1,#gate .note,#gateGo,#gateNo,#gacct:not([hidden]),#gacct button';
async function geometry(page){return page.locator(controls).evaluateAll(els=>els.map(el=>{
 const r=el.getBoundingClientRect();return {text:el.textContent,rect:[r.x,r.y,r.width,r.height]};
}));}
(async()=>{
 fs.mkdirSync(OUT,{recursive:true});
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{})});
 const report=[];
 try{for(const [width,height] of [[844,390],[393,690],[1280,720]]){
  for(const account of [false,true]){
   const versions=[];
   for(const before of [true,false]){
    const context=await browser.newContext({viewport:{width,height},hasTouch:true,locale:'zh-TW',timezoneId:'Asia/Taipei',serviceWorkers:'block'});
    await prepare(context);process.env.QA_SERVE='route';await BE.serve(context,origin,ROOT);
    if(before)await context.route(origin+'/index.html',r=>r.fulfill({body:previous,contentType:'text/html'}));
    const page=await context.newPage(),errors=BE.watch(page,origin);
    await page.goto(origin+'/index.html');
    if(account)await page.evaluate(()=>{NET.kind='fb';NET.F={};gateAcct()});
    await settled(page);versions.push(await geometry(page));
    if(!before){
     await page.evaluate(async()=>{const image=new Image();image.src='img/opening-case-cover.png';await image.decode();if(!image.naturalWidth)throw Error('封面無法解碼')});
     assert.match(await page.locator('#gate').evaluate(el=>getComputedStyle(el).backgroundImage),/opening-case-cover\.png/);
     assert.equal(await page.locator('#gate').evaluate(el=>getComputedStyle(el).backgroundSize),'cover');
     const view={width,height};
     for(const control of versions[1]){const [x,y,w,h]=control.rect;assert(x>=0&&y>=0&&x+w<=view.width+.1&&y+h<=view.height+.1,control.text+' 超出畫面')}
     await page.screenshot({path:path.join(OUT,`${width}x${height}${account?'-account':''}.png`)});
     // 不開全螢幕的真實入口；正式 Google 登入不在本測試內。
     await page.locator('#gateNo').click();
     assert.equal(await page.evaluate(()=>BOOTED),true);
     assert.equal(await page.locator('#gate').isVisible(),false);
     assert.equal(errors.required.length,0,JSON.stringify(errors.required));
    }
    await context.close();
   }
   assert.deepEqual(versions[1],versions[0],'封面不得改變原有標題、說明、入口與帳號區的位置');
   report.push({width,height,account,result:'通過',controlPositionsUnchanged:true,imageDecoded:true,entryWorked:true});
  }
 }
 }finally{await browser.close()}
 fs.writeFileSync(path.join(OUT,'browser-report.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
