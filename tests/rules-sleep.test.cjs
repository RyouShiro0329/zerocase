// 睡覺與小睡選項的寫法（Claude 2026-12-01，技術債整理第 3c-1 步；取代第 3a 步「規則檔開頭清單」的檢查）
// 第 3c-1 步起不再由 src/rules_sleep.js 在載入時轉換睡覺選項，每個地點直接寫好。這裡檢查所有睡覺選項（含之後新加的）都照同一個寫法：
//  一律睡 8 小時（fat:4、沒有 night）、標籤沒有「睡到天亮」「過夜」、睡前文字經過 slpText、後面緊接一個「小睡一下」（hide、need 相同）。
const test=require('node:test'),assert=require('node:assert');
const {load}=require('./helpers/game-vm.cjs');

test('所有睡覺選項都直接寫成睡 8 小時＋後面接小睡（不再事後轉換）',()=>{
 const g=load();
 const r=JSON.parse(g.run(`JSON.stringify((()=>{const out=[],bad=[];
  for(const [id,nd] of Object.entries(N)){const cs=nd&&nd.c;if(!Array.isArray(cs))continue;
   cs.forEach((c,i)=>{if(!c||c.t!=='sleep')return;out.push(id);
    const why=[];
    if(c.fat!==4)why.push('fat 不是 4');
    if('night' in c)why.push('還有 night');
    if(/睡到天亮|過夜$/.test(c.l))why.push('標籤沒改成「睡一覺」');
    const d=Object.getOwnPropertyDescriptor(c.ok,'t');
    if(!d||!d.get||!/slpText\\(/.test(String(d.get)))why.push('睡前文字沒有經過 slpText');
    const n=cs[i+1];
    if(!n||n.t!=='nap'||n.l!=='小睡一下'||n.fat!==2)why.push('後面沒有緊接「小睡一下」');
    else if(n.hide!==c.hide||n.need!==c.need)why.push('小睡的 hide／need 和睡覺選項不同');
    if(why.length)bad.push(id+'：'+why.join('、'));
   })}
  return {out,bad}})())`));
 assert.ok(r.out.length>=9,'睡覺選項太少，檢查可能壞了：'+r.out.join(' '));
 assert.deepEqual(r.bad,[],r.bad.join('\n'));
});

test('rules_sleep.js 不再改任何節點（跨檔案修改清單裡沒有它）',()=>{
 const L=require('./helpers/content-vm.cjs');
 const rep=L.layerReport();
 assert.deepEqual(rep.清單.filter(x=>/← (rules_sleep|story_hotel_h2_after_sleep)\.js/.test(x)),[]);
});
