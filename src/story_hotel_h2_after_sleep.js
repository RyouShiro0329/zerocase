/* ================= 旅館一樓員工宿舍 H2：睡覺規則轉換之後的兩處修正（技術債第 3b 步留給 3c） =================
   rules_sleep.js 載入時會把 H2 的「睡覺」選項改寫，並在後面多插一個「小睡一下」。下面兩處要改的是轉換之後的結果，
   所以必須排在 rules_sleep.js 之後（src/manifest.json）。原本在 story4_hotel_xpl.js，內容沒改。
   第 3c 步把睡覺、小睡選項直接寫在 H2（story_hotel_1f.js）時，把這兩處一起寫進去，這個檔案就刪掉。 */
// 情境探索的樓層：選項做完一律往下一個情境，「留在原地」標記拿掉（原 XPSTAY；小睡是睡覺規則後來才插進來的，所以在這裡補）
{const c=N.H2.c.find(x=>x.t==='nap');if(c.stay)delete c.stay;if(c.ok&&Object.getOwnPropertyDescriptor(c.ok,'stay'))delete c.ok.stay}
// 一樓宿舍：半夜敲門叫的是凱文的名字（凱文自己回來了），不是什麼說不清的聲音
{const c=N.H2.c.find(x=>x.t==='sleep');const d=Object.getOwnPropertyDescriptor(c.ok,'t');const f=s=>s.replace('有人在敲門，叫著凱文的名字，又像是在叫自己的名字。','有人在敲門，一直叫著凱文的名字。聲音很啞，像是凱文自己。');Object.defineProperty(c.ok,'t',{get(){return f(d.get?d.get.call(this):d.value)},configurable:true,enumerable:true})}
