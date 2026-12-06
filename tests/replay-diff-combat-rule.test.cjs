// tools/replay-diff.cjs --kind combat-rule 的檢查（v0.76.0，主人 2026-12-02 選 A 並收緊）
// 1. 只適用 v0.76.0：新的一邊不是 v0.76.0、舊的一邊不比 v0.76.0 舊，工具一律拒絕（函式與命令列都檢查）。
// 2. 反向案例：故意做一個和戰鬥無關的差異（改一段探索文字），combat-rule 必須判定為沒有解釋的差異。
// 3. 對照：兩邊只差版本號，戰鬥程式相同，必須每一組都完全相同、沒有任何沒有解釋的差異（證明鉤子本身不改遊戲）。
const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),crypto=require('node:crypto');
const D=require('../tools/replay-diff.cjs');
const R=require('../tools/replay-compare.cjs');
const ROOT=path.join(__dirname,'..');
// 主人 2026-12-03 定案：測歷史工具時固定讀 v0.76.0 成品，不綁住目前遊戲的版本。
// 原檔來自 git show 8992d2b:index.html；先驗證封存內容，不能藉換檔案讓歷史檢查通過。
// 2026-12-07（HANDOFF T-013）：封存成品改從 git 紀錄取出（tests/helpers/archive-git.cjs 先驗 chain.json 記的 SHA-256）；本機缺 commit 寫未測試，CI 直接失敗
const AG=require('./helpers/archive-git.cjs'),ARC=AG.load(['v0.76.0/index.html']);
if(!ARC.ok){require('node:test')('combat-rule 歷史工具檢查',{skip:ARC.reason},()=>{});return}
const archived=fs.readFileSync(ARC.files['v0.76.0/index.html']);
assert.equal(crypto.createHash('sha256').update(archived).digest('hex'),'567419cf6da98112b69354f1660f74702e66cf8a53e328f0684a23f1803f8b8d','v0.76.0 封存成品 SHA-256 不符');
const html=archived.toString('utf8');
const VER=`const ZC_VER={"v": "${D.CR_VER}"`;
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zc-cr-'));
const put=(n,s)=>{const p=path.join(tmp,n);fs.writeFileSync(p,s);return p};
const withVer=v=>{assert.ok(html.includes(VER),'index.html 不是 v'+D.CR_VER+'（combat-rule 只給 v0.76.0 用）');return html.replace(VER,`const ZC_VER={"v": "${v}"`)};

test('combat-rule 只適用 v0.76.0：其他版本一律拒絕',()=>{
 const cur=put('cur.html',html),old=put('old.html',withVer('0.75.11'));
 assert.doesNotThrow(()=>D.checkCrVersions(old,cur));
 assert.throws(()=>D.checkCrVersions(old,put('n761.html',withVer('0.76.1'))),/只適用 v0\.76\.0/);
 assert.throws(()=>D.checkCrVersions(old,put('n770.html',withVer('0.77.0'))),/只適用 v0\.76\.0/);
 assert.throws(()=>D.checkCrVersions(put('o760.html',html),cur),/必須比 v0\.76\.0 舊/);
 const r=cp.spawnSync(process.execPath,[path.join(ROOT,'tools/replay-diff.cjs'),'--kind','combat-rule','--old',old,'--new',path.join(tmp,'n761.html')],{encoding:'utf8'});
 assert.equal(r.status,2,'命令列沒有擋下 v0.76.1');assert.match(r.stderr,/只適用 v0\.76\.0/);
 const s=cp.spawnSync(process.execPath,[path.join(ROOT,'tools/replay-diff.cjs'),'--kind','seed','--old',old,'--new',cur],{encoding:'utf8'});
 assert.equal(s.status,2,'已刪掉的 --kind seed 應該被拒絕');
});

const ids=R.cases().filter(c=>c.startNode==='Z0').map(c=>c.id);

test('反向案例：改一段探索文字（和戰鬥無關），combat-rule 必須拒絕',async()=>{
 const TXT='你挑了一條還沒走過的巷子，貼著牆慢慢往裡面走。';
 assert.ok(html.includes(TXT));
 const old=put('old.html',withVer('0.75.11')),nu=put('explore.html',html.replace(TXT,'你挑了一條還沒走過的巷子。'));
 const r=await D.combatRuleDiff({oldHtml:old,newHtml:nu,only:ids});
 assert.equal(r.組.length,ids.length);
 const bad=r.沒有解釋的差異.join('\n');
 assert.ok(r.沒有解釋的差異.length>0,'改了探索文字，combat-rule 沒有拒絕');
 assert.match(bad,/沒有實際觸發第 2、3、4 條/);
 for(const g of r.組.filter(g=>g.第一個規則差異))assert.deepEqual(g.第一個規則差異.觸發,[],'探索文字差異的那一步不該記到戰鬥規則觸發');
});

test('對照：兩邊戰鬥程式相同（只差版本號），每一組完全相同、記錄鉤子不改遊戲',async()=>{
 const r=await D.combatRuleDiff({oldHtml:put('old.html',withVer('0.75.11')),newHtml:put('cur.html',html),only:ids});
 assert.deepEqual(r.沒有解釋的差異,[]);
 for(const g of r.組){assert.equal(g.結果,'完全相同');assert.equal(g.刪除前總雜湊,g.刪除後總雜湊)}
 const base=JSON.parse(fs.readFileSync(path.join(ROOT,'tests/baselines/replay/archive/v0.76.0-combat-rule-diff.json'),'utf8')).組;
 for(const g of r.組)assert.equal(g.刪除後總雜湊,base.find(x=>x.id===g.id).刪除後總雜湊,'裝了記錄鉤子跑出來的紀錄和重播基準不同（鉤子改到了遊戲）');
});
