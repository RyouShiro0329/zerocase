# 零號病例：三欄介面改版（定案，待正式實作）

2026-12-08（Asia/Taipei）主人與露涅希亞在一次對話裡討論＋試作後定案。正式實作照本文件做，一個 PR、升 minor（預計 v0.83.0）。

## 一、結論
1. **戰鬥不改成棋盤**。理由：棋盤會吃掉文字空間（844×390 下紀錄只剩約 2 行），這是文字冒險；戰鬥的份量靠每一下的描寫。
2. **探索畫面**：左欄隊伍角色卡｜中間故事紀錄｜右欄選項。角色卡在探索時也一直顯示。
3. **戰鬥畫面**：左欄玩家卡｜中間戰鬥紀錄｜右欄敵人卡（左右兩欄同寬）；行動順序條維持在最上方；**戰鬥行動按鈕在最下面一整列**。
4. **底列**：最左邊是「你的回合／等待某某決定」，「戰鬥」（倒數）小框放在它旁邊同一行；接著五顆按鈕「普通攻擊、技能、對策、物品、行動」，**只留大字、拿掉副標小字**。
5. **彈出清單**：點普通攻擊、技能、對策、行動，清單從底列往上彈出（蓋在紀錄上，左右不蓋到兩邊角色卡）。普通攻擊選武器後跳「選擇目標」清單；點右邊敵人卡也能選目標，兩種都保留。
6. **「詳情」放在清單最上方**（普通攻擊清單比照技能清單）。
7. **所有清單的「返回」統一成一列**：大字「返回」＋旁邊小字（回到上一層／重新選擇行動），固定在清單最下面（sticky），清單再長也按得到。
8. **立繪（玩家卡、敵人卡同一套）**：依卡片框大小縮放、水平置中、從上緣對齊（object-fit:cover; object-position:50% 0），頭一定在框內、只切下半身；21 張立繪都模擬過。拿長槍的少數立繪（老獵人、A.C.R.U. 狙擊／士兵）槍管末端會被切，人物完整，可接受。
9. **主人決定（2026-12-08 02:05）**：
   - 設定裡「戰鬥友軍角色卡 開／關」**拿掉**（角色卡一律顯示），連同 `UI.partyCards`／`zc-battle-party` 存放鍵一起清掉。
   - **轉向後拖不動的問題同一個 PR 一起修**（見第三節）。
   - 結論寫進倉庫 `docs/DESIGN.md`（跟實作同一個 PR），HANDOFF 加一條 T 編號指向本文件。

## 二、試作版
- 連結：https://claude.ai/artifact/UXsHZohJ3GdEDkSGmASnPM （「零號病例 介面試作」，以 v0.82.1 為底，只改版面；多人連線在此環境不能用）。
- 主人在 Android 實機玩過，回饋已全部併入上面的結論。
- 試作版的程式差異附在第五節，**只能當參考，不能照抄**（見第四節第 1 點）。

## 三、已知問題（正式站本來就有）
- 手機直拿、沒進全螢幕時，遊戲用 CSS 把 `#stage` 轉 90 度（`.r90`）。Android Chrome 對轉過的區塊**不會跟著手指捲動**：紀錄、選項清單、背包都拖不動。模擬器重現：轉向時用觸控拖曳，`#log`、`#choices` 的 scrollTop 都不變；不轉向時正常。
- 試作版修法：轉向時攔 touchmove，把手指位移換算成區塊內捲動（`scrollTop += dx`、`scrollLeft -= dy`），移動超過 6 px 才算拖曳，拖曳後吃掉那次 click。正式版要補測試。

## 四、正式實作要注意
1. **不准用補丁疊加**：試作版是在 `head.html` 最後加一整段覆蓋規則（含 `!important`）。正式版要直接改原本定義的規則（`.cols`、`#cbar`、`#foes`、`#battle-party`、`.fmenu`、`#stage.short … :is([data-ftab=""],[data-cancel])` 那條只在部分清單生效的返回規則等），舊寫法刪掉，不留兩層。
2. **畫面基準**：預計要換 `tests/baselines/ui/` 的探索、戰鬥各 3 種尺寸共 6 張（背包、角色、開場不應變動）。先逐項列出、附舊圖新圖給主人核准，只換核准的。
3. **測試**：目前只查到 `tests/events.test.cjs`、`tests/fx-sheet-area.test.cjs` 碰到敵人卡選擇器；其餘交給 GitHub「完整測試」。
4. **截圖**：844×390、393×690、1280×720；單人、4 人；敵人 1 隻、3～4 隻；探索、戰鬥主選單、普通攻擊清單、選目標、技能、行動清單。
5. **未處理**：8 人時左欄、敵人多時右欄都要捲動（可接受，先不做特別版面）；玩家卡比敵人卡略高（多了節奏、減傷等行），主人未要求改。
6. `ui.js` 改完約 68 KB，離 93 KB 上限遠。

## 五、試作版差異（參考用，以 v0.82.1 的 src 為底）
```diff
--- src/head.html（結構）
-  <div id="cbar" hidden><div id="foes"></div><div id="order"></div><div id="battle-party" aria-label="玩家戰鬥資訊"></div></div>
+  <div id="cbar" hidden><div id="order"></div></div>
   <div class="cols">
+    <div id="lrail"><div id="battle-party" aria-label="隊伍角色卡"></div></div>
     <div id="logp" class="panel"><div id="log" aria-live="polite"></div></div>
+    <div id="rrail"><div id="foes" aria-label="敵人角色卡"></div></div>
     <aside id="chp" class="panel">

--- src/head.html（試作用 CSS，正式版要併進原規則）
#app{--rail:clamp(150px,19vw,230px)}
.cols{position:relative;grid-template-columns:var(--rail) minmax(0,1.3fr) minmax(0,1fr)}
#lrail,#rrail{min-height:0;display:flex;flex-direction:column;overflow:hidden}
#rrail{display:none}
#battle-party,#foes{flex:1;min-height:0;display:flex;flex-direction:column;flex-wrap:nowrap;overflow-x:hidden;overflow-y:auto;gap:6px;scrollbar-width:thin}
#battle-party .foe,#foes .foe{flex:none;width:100%;--fw:100%;--pw:clamp(46px,5.6vw,70px);min-height:calc(var(--pw) * 1.45)}
#battle-party .foe .fpic,#foes .foe .fpic{display:block}
#battle-party .foe .fpic img,#foes .foe .fpic img{left:0;top:0;width:100%;height:100%;max-width:100%;object-fit:cover;object-position:50% 0;transform:none}
#foes .zc-slash-react .fpic img{transform:translate(var(--zc-slash-px,0px),var(--zc-slash-y,0px)) rotate(var(--zc-slash-tilt,0deg))}
#battle-party .fpic .av{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
#app.infight .cols{grid-template-columns:var(--rail) minmax(0,1fr) var(--rail);grid-template-rows:minmax(0,1fr) auto}
#app.infight #rrail{display:flex}
#app.infight #lrail{grid-column:1;grid-row:1}#app.infight #logp{grid-column:2;grid-row:1}#app.infight #rrail{grid-column:3;grid-row:1}
#app.infight #chp{grid-column:1/-1;grid-row:2;flex-direction:row;align-items:stretch;gap:6px;padding:4px;min-height:0}
#app.infight #chp .chhead{flex:0 0 calc(var(--rail) - 10px);padding:2px 8px}
#app.infight #chp:not(:has(#choices>.ch)) .chhead{flex-direction:row;align-items:center;justify-content:flex-start;gap:8px}
#app.infight #chp .chhead h3{font-size:.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
#app.infight #chp #choices{flex:1;min-width:0;display:flex;flex-direction:row;align-items:stretch;gap:6px;padding:0;overflow:hidden}
#app.infight #chp #choices>.note{margin:auto 0;font-size:.8rem}
#app.infight #chp .fmenu{flex:1;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
#app.infight #chp .fmenu .ch{min-height:0;height:100%;padding:6px 8px;justify-content:center;align-items:center}
#app.infight #chp .fmenu .ch .cm{display:none}
#app.infight #chp:has(#choices>.ch){position:absolute;grid-row:1/-1;grid-column:1/-1;height:auto;z-index:30;left:calc(var(--rail) + 8px);right:calc(var(--rail) + 8px);bottom:0;max-height:78%;flex-direction:column;background:rgba(12,11,9,.97);border-color:var(--gold);box-shadow:0 -6px 20px #000}
#app.infight #chp:has(#choices>.ch) .chhead{flex:none;box-sizing:border-box;padding-right:10px;flex-direction:row;align-items:center;justify-content:space-between;width:100%}
#app.infight #chp:has(#choices>.ch) #choices{flex:0 1 auto;min-height:0;flex-direction:column;overflow-x:hidden;overflow-y:auto;padding:0 6px 0;margin-bottom:6px}
#app.infight #chp:has(#choices>.ch) #choices>.ch{flex:none}
#app.infight #chp #choices>.ch:is([data-ftab=""],[data-cancel]) .cm{flex-basis:auto;margin-top:0}
#app.infight #chp:has(#choices>.ch) #choices>.ch:is([data-ftab=""],[data-cancel]){align-items:center;min-height:0;padding:6px 12px;position:sticky;bottom:0;z-index:2;background:#1d1b17;box-shadow:0 -6px 10px rgba(0,0,0,.85)}
#app.infight .cols:has(#chp #choices>.ch){grid-template-rows:minmax(0,1fr) 0}
#stage.tall .cols{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) minmax(0,auto)}
#stage.tall #battle-party{flex-direction:row;overflow-x:auto;overflow-y:hidden}
#stage.tall #battle-party .foe{width:170px}
（注意：#app.infight #chp:has(...) 是 absolute 的格線子元素，要寫 grid-row:1/-1，否則包含塊是高度 0 的第 2 列，清單會塌掉。）

--- src/ui.js
 battlePlayerCards：const current=G.fight&&G.fight.group&&…（探索時也會呼叫，要防 G.fight 為空）
 draw：const F=G.fight,cb=$('#cbar');$('#app').classList.toggle('infight',!!F);
 draw：原本只在 F 時畫 #battle-party（受 UI.partyCards 控制）→ 一律畫：
   {const party=$('#battle-party');party.hidden=false;const top=party.scrollTop;party.innerHTML=battlePlayerCards();party.scrollTop=top;hpRun(party)}
   if(!F)$('#foes').innerHTML='';
 fightMenu FTAB==='atk'：把 `<p class="note">${dtBtn('hw')}　看武器與技能的完整說明</p>` 從最後搬到最前面。
 （正式版另外要拿掉 engine_a.js 的 UI.partyCards／saveUI 裡的 zc-battle-party、ui_panels.js 設定的「戰鬥友軍角色卡」開關與 d.ui==='partyCards' 分支。）

--- src/scr.js（layout() 之後）
(function(){let T=null;
  const scrollerOf=el=>{for(let e=el;e&&e.id!=='stage';e=e.parentElement){const cs=getComputedStyle(e);if(/(auto|scroll)/.test(cs.overflowY+cs.overflowX)&&(e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1))return e}return null};
  document.addEventListener('touchstart',ev=>{const st=$('#stage');if(!st||!st.classList.contains('r90')||ev.touches.length!==1){T=null;return}
    const t=ev.touches[0];T={x:t.clientX,y:t.clientY,el:scrollerOf(ev.target),moved:false}},{passive:true,capture:true});
  document.addEventListener('touchmove',ev=>{if(!T||!T.el)return;const t=ev.touches[0];const dx=t.clientX-T.x,dy=t.clientY-T.y;
    if(!T.moved&&Math.abs(dx)+Math.abs(dy)<6)return;T.moved=true;ev.preventDefault();
    T.el.scrollTop+=dx;T.el.scrollLeft-=dy;T.x=t.clientX;T.y=t.clientY},{passive:false,capture:true});
  document.addEventListener('click',ev=>{if(T&&T.moved){ev.stopPropagation();ev.preventDefault();T=null}},true);
  document.addEventListener('touchend',()=>{if(T&&!T.moved)T=null},{passive:true,capture:true});
})();
```

## 六、相關的舊討論（本次對話）
- 舊版 v5.10.6（戰棋版，ZeroCase_v5_10_6.zip）殘留的文字時期介面：值得參考的是裝備分格＋武器大圖、傷勢圖示（`assets/status/`）、背包圖示卡片、角色檔案左圖右文；存檔墨帶、角色不同出生點是玩法點子，未定案。這些不在本次 PR 範圍。
