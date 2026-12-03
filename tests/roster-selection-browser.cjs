// 訪客選角的真實按鈕流程，測試進度只在隔離的瀏覽器環境設定。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {prepare} = require('./helpers/fixed-scenes.cjs');
const BE = require('./helpers/browser-errors.cjs');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-results/roster-selection');
fs.mkdirSync(OUT, {recursive:true});

(async () => {
  const browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_EXECUTABLE_PATH ? {
    executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
    args:['--no-sandbox', '--disable-dev-shm-usage']
  } : {})});
  const report = [];
  try {
    for (const [width, height] of [[844,390], [393,690], [1280,720]]) {
      const context = await browser.newContext({viewport:{width,height}, hasTouch:true, locale:'zh-TW', timezoneId:'Asia/Taipei', serviceWorkers:'block'});
      await prepare(context);
      process.env.QA_SERVE = 'route';
      await BE.serve(context, 'http://qa.invalid', ROOT);
      const page = await context.newPage();
      const errors = BE.watch(page, 'http://qa.invalid');
      await page.goto('http://qa.invalid/index.html');
      await page.evaluate(() => {
        BOOTED=true;UI.snd=0;UI.bgm=0;UI.spd=.3;$('#gate').hidden=true;
        META.unlocked.push(lockId('dar'),lockId('maggie'));CB.kind='custom';showMenu();layout();
      });
      for (const previous of ['custom', 'maggie']) {
        await page.evaluate(kind => {CB.kind=kind;showMenu()}, previous);
        await page.locator('[data-cat="guest"]').click();
        assert.equal(await page.locator('.card.on[data-rsel="dar"]').count(), 1);
        assert.equal(await page.evaluate(() => CB.kind), 'dar');
        if (previous === 'custom') {
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({path:path.join(OUT, `${width}x${height}-guest.png`)});
        }
        await page.locator('[data-m="rpick"]').click();
        assert.equal(await page.evaluate(() => SCR), 'create');
        assert.equal(await page.evaluate(() => CB.kind), 'dar');
        assert.match(await page.locator('#scr .sh h2').innerText(), /訪客角色/);
        if (previous === 'custom') {
          await page.screenshot({path:path.join(OUT, `${width}x${height}-create.png`)});
        }
        await page.locator('[data-m="rback"]').click();
        assert.equal(await page.locator('.card.on[data-rsel="dar"]').count(), 1);
        await page.locator('[data-m="rpick"]').click();
        await page.locator('[data-m="cdone"]').click();
        assert.equal(await page.evaluate(() => SCR), 'play');
        assert.equal(await page.evaluate(() => buildOut().kind), 'dar');
      }
      await page.evaluate(() => {
        META.unlocked=META.unlocked.filter(k=>k!==lockId('dar'));
        META.shards=GUEST_COST;CB.kind='maggie';showMenu();
      });
      await page.locator('[data-cat="guest"]').click();
      assert.equal(await page.locator('[data-m="rpick"]').count(), 0);
      await page.locator('[data-ubuy]').click();
      assert.equal(await page.evaluate(() => META.shards), 0);
      await page.locator('[data-m="rpick"]').click();
      assert.equal(await page.evaluate(() => SCR), 'create');
      assert.equal(await page.evaluate(() => CB.kind), 'dar');
      assert.equal(errors.required.length, 0, JSON.stringify(errors.required));
      report.push({width,height,status:'通過',directConfirmation:['custom','maggie'],returnSelection:'dar',purchaseConfirmation:'dar',errors});
      await context.close();
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report.map(({width,height,status})=>({width,height,status}))));
})().catch(error => {console.error(error);process.exitCode=1});
