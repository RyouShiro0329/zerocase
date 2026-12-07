# 《零號病例》系統相依性與全域狀態地圖（`v0.71.5` 查證基準）

本文件與 `docs/MODULE_MAP.md` 搭配使用：查函式、劇情代號在哪個檔案看 `MODULE_MAP.md`（行號用 `node tools/audit_deps.cjs --symbol`）；查跨模組呼叫、狀態讀寫、載入期修補與副作用邊界看本文件，或直接執行：

```bash
node tools/audit_deps.cjs                  # 全庫相依與 G 欄位讀寫摘要
node tools/audit_deps.cjs --symbol <名稱>  # 秒查函式／常數宣告處與所有讀寫呼叫點
node tools/audit_deps.cjs --node <節點ID>  # 秒查劇情節點原始宣告與載入期修補鏈
node tools/audit_deps.cjs --check-map      # 驗證 MODULE_MAP.md 與 src/ 一致
```

---

## 一、串接層次與載入期初始化邊界（實測證據）

全專案的 `src/*.js`（模組清單以 `src/manifest.json` 為準）依 `src/manifest.json` 串入單一 `<script>`，共用同一個全域範圍（非 ES Modules；頂層全域符號的最新數字用 `node tools/audit_deps.cjs` 查）：

```mermaid
flowchart TD
  L1["1. 基礎資料層\nitems.js → chars.js → rules_sleep.js（睡覺寫法）"] --> L2["2. 劇情與路線層（16 檔，依地點分檔）\nstory_hotel.js … story_hotel_*.js … story_*.js"]
  L2 --> L3["3. 引擎與狀態層（7 檔）\nengine_a → engine_b → engine_c_* → engine_d_* → qte"]
  L3 --> L4["4. 連線、畫面與入口層（4 檔）\nnet.js → ui.js → ui_panels.js → scr.js"]
  L3 -. "載入期只讀（buildRoute 只建 RN 對照表，不改 N）" .-> L2
  L4 -. "載入期掛載任務與 CODEX_ROUTES" .-> L2
```

- **載入期暫時死區（TDZ）鐵律**：`let G = null` 在 `src/engine_a.js:41` 才宣告。排在它前面的 `story*.js` 若在頂層立即執行區直接讀 `G` 會觸發 `ReferenceError`；劇情模組內的動態文字或屬性必須寫在函式／getter 內（如旅館各檔開頭區塊的 `GG()` 防護）。同理，排在前面的模組不可在頂層立即執行區改寫後載模組的 `const`／`let`（`v0.71.5` 已將原 `engine_c_surv.js` 載入期寫入的 `RESIST_EFFECTS.exhaust` 直接收斂進 `engine_d_combat.js` 的 `RESIST_EFFECTS` 常數定義）。
- **跨模組載入期修補鏈（技術債整理第 3c-2 步起已歸零：沒有任何模組在載入期改寫別的檔案定義的 `N`／`EVPOOL`／`LV`／`ROUTE`／`END`，棘輪 0）**：
  - `story_hotel.js` 宣告 `LV`、`N`、`ROUTE`、`XPL`、`EVPOOL`、`END`。**技術債整理第 3a、3b 步（2026-12-01）起**：城市、設施、中樞、醫院、事件、地點規則（3a）與旅館（3b：`story_hotel_3f.js`、`story_hotel_3f_scenes.js`、`story_hotel_2f.js`、`story_hotel_1f.js`、`story_hotel_b1.js`、`story_hotel_shaft_roof.js`）已依地點分檔，一個地點的完整定義只在一個檔案；第 3c-1 步：`engine_a.js` 的音效與結果標記、`rules_sleep.js` 的睡覺轉換、`story_hotel_h2_after_sleep.js` 都已直接寫回各地點檔（`rules_sleep.js` 只剩睡覺、小睡的共用寫法，排在地點檔之前）。第 3c-2 步：`engine_c_explore.js` 的路線接線（`ROUTE` 的先後＝各節點的 `next`、搜索點 `sr`、搜索點的房間選項與房間的 `next`、上鎖選項的 `lock`／`lockT`／`door`／`nomemo`）也直接寫回各地點檔；`buildRoute` 只建 `RN`（節點 → 路線地點）對照表，`ROUTE.lock` 不再套用（技術債第 4 步已拿掉，鎖只寫在選項上，`tests/route-wiring.test.cjs` 檢查每個上鎖選項都有 `lock`、`lockT`、`door:1`）。和 `ROUTE` 的一致性由 `tests/route-wiring.test.cjs` 檢查。檢查新增的跨檔案修改：`node tools/content-snapshot.cjs --layers`。
  - 劇情的 `audio`、`audioFlag`、`audioStop`、`hs`、`resist` 標記：第 3c-1 步起直接寫在各地點檔的節點、選項、結果裡（原本 `engine_a.js` 的 `ZAUD` 表在載入期用路徑與選項文字找物件補上，已拆掉；欄位說明留在 `engine_a.js:19`）。
  - `net.js:204` 的地圖出口表 `CODEX_ROUTES` 是固定寫好的選項代號（原本載入期掃描停用的區域表 `ZONES` 補登記的那一行，技術債第 4 步刪除 PR（三）連同區域系統刪掉了）；`N.T0`、`N.PP6` 的 NPC 請託任務欄位（`quest`／`questDone`）第 3a 步起直接寫在 `story_city.js`、`story_infra.js` 的選項裡。
- **頂層重複宣告清零**：`v0.71.5` 已移除 `engine_d_items.js` 內歷史重複的 `function msgTo`，目前全專案所有模組（以 `src/manifest.json` 為準）的頂層符號**零重複宣告**（最新數字用 `node tools/audit_deps.cjs` 查）（由 `tests/combat-characterization.test.cjs` 鎖定）。

---

## 二、核心全域狀態與亂數／副作用邊界

### 1. 全域狀態讀寫矩陣（由 `tools/audit_deps.cjs` 實測）

| 狀態根／關鍵欄位 | 主要寫入模組 | 主要讀取範圍 | 修改注意事項 |
|---|---|---|---|
| `G`（整局序列化狀態） | `engine_a.js`（`newRun`）、`engine_d_combat.js`（`migrateG`）、`net.js`（`setG`）、`scr.js`（讀檔） | 全引擎、劇情動態文字、`ui*.js`、`net.js` | 新增持久欄位須評估 `migrateG` 舊存檔相容與 `net.js` 4096-byte 封包大小 |
| `G.phase`／`G.busy` | `engine_c_surv.js`、`engine_d_combat.js`、`engine_d_foes.js`、`net.js`、`scr.js` | 畫面鎖定、投票、戰鬥佇列、測試等待器 `driver.cjs` | 非同步流程必須確保 `finally` 釋放或進入合法階段，否則觸發卡死保護 |
| `G.fight`（含 `order`、`group`、`pend`、`sneak`、`foes`、`sl/hb/bg`） | `engine_d_combat.js`、`engine_d_foes.js`、`engine_c_surv.js`（`gameOver` 清除） | 13 個模組（含 `ui.js` 選單與飄字、`net.js` 交接） | 多人房主斷線交接依賴 `G.fight` 快照恢復，不可將關鍵回合狀態只存在區域變數 |
| `G.sd`／`RSTATE`／`G.stp` | `engine_a.js`（`newSeed`、`reseed`）、`engine_c_surv.js`（`doChoice`）、`ui_panels.js` | 選擇卡 `subRng`、擲骰 `r2`、戰利品與敵人生成 | **雙軌亂數**：影響玩法走 `RNG()`／`rnd()`／`pick()`；純畫面與音效隨機必須走 `urnd()`／`upick()`（直接用 `Math.random`），避免污染種子重現 |
| `G.stg`（v0.65 戰鬥演出鎖） | `engine_d_items.js`（`stgOpen`／`stgWait`／`stgClose`）、`engine_d_combat.js`（`migrateG` 清除） | `engine_d_items.js`（`handle` 演出中拒收指令）、`net.js` | 演出期間房主忽略改變狀態的指令，不可改為排隊延後執行 |
| 本機非序列化狀態（`UI`、`META`、`AVS`、`LOG`、`HPA`、`*_VFX`） | `engine_a.js`、`engine_b.js`、`ui.js`、`net.js` | 本機畫面、音效與 `localStorage` | 絕不可混入 `G` 同步給隊友 |

### 2. 執行期雙向耦合與純計算邊界
- **執行期強連通群組（SCC）**：除純資料檔（`items.js` 與各 `story_*.js` 地點檔）外，其餘 **19 個模組在執行期彼此呼叫**（例如引擎呼叫 `ui.js` 的 `draw()`／`slashAttack()`，`ui.js` 呼叫引擎的 `handAtk()`／`statMod()`，多人 `net.js` 呼叫 `handle()`／`resolveGroup()`）。因此**不適合直接轉為 ES Modules**。
- **既有可直接隔離測試的純計算／同步規則函式**（無 DOM、無網路等待）：
  - 角色與屬性：`statEffects`、`statMod`、`checkBonus`、`maxHp`、`baseDef`、`armorOf`、`strBlock`、`cap`、`used`、`roomFor`（`engine_a.js`）
  - 戰鬥數值與傷勢抵抗：`fDef`、`foeHp`、`foeHitMod`、`dmgCoef`、`applyDmg(..., 'peek')`、`woundPenalty`、`woundAttackPenalty`、`woundRisk`、`resistValue`、`stanceOf`、`handAtk`、`hitBonus`、`dmgOf`（`engine_d_combat.js`）
  - 時間與環境：`periodOf`、`dayN`、`wStage`、`fearRate`、`optionFoley`（`engine_c_surv.js`）；`hzEnvOf`、`hzCands`（`qte.js`）

---

## 三、六條核心真實流程追蹤

1. **戰鬥完整迴圈**：
   `enterNode`／事件結果 → `startFight`（`engine_d_combat.js:128`：扣 20 分鐘、組建敵人、`stgOpen` 重拍演出、`fright` 驚嚇抵抗）→ `openStart`（`rollInit` 擲先攻、先制 `sneakOpen` 或突襲 `ambushAct`）→ `advance` 建立玩家 `F.group` → 玩家送出 `fightAct`（`engine_d_combat.js:523`）→ `resolveGroup` → `execAct` → `attack`（`engine_d_combat.js:370`：命中骰 `dice` → 扣彈藥 → `applyDmg` → `ui.js` 武技特效 `slashAttack` 等內含 `snap()`＋`E()` 同步 → `engine_d_foes.js` `kill`）→ 敵方 `foeAct`（`engine_d_foes.js:175` 分派至各陣營 AI → `strike` → `foeHit` → `hzHit`／`qteHit` → `hurt` → `hitFx` → `engine_d_combat.js:311` `woundImpact`）→ `roundEnd` → `endFight`（`foeLoot` 戰利品、`restoreExploreBgm`、接續節點）。
2. **生存與時間推進**：
   選項 `spendTime`／戰鬥開局 → `passTime`（`engine_c_surv.js:128`：累加 `G.clock`、計算飢渴／疲勞／脫水扣血）→ `woundTick`＆`woundDeteriorate`（`engine_d_combat.js:300`）→ 環境暴露 `toxTime`／`chlorineExposure`／`hspAir` → `cityTick`（12 天世界事件推進）→ `deathCheck`（單人死亡或多人倒地 `down`／失控 `mad` 判定，全滅進 `gameOver`）。
3. **探索、單向路線與情境牌庫（`XPL`）**：
   `enterNode`（`engine_c_surv.js:350`）→ 若為情境標記節點（如 `AN`）呼叫 `xpGen`／`xpDraw`（`engine_c_explore.js:308`，讀取旅館各樓層檔的 `XPL[G.lv]`，以 `seedKey(G.sd, …)` 獨立子亂數抽卡）→ `makeHints` 產生被動感知徵兆 → 玩家點選 → `doChoice`（`reseed` 固定該步結果；多人檢定超過一人進 `G.phase='roller'`）→ `doPlain`／`doCheck` → `applyRes` → `xpNext`／`rtSkip` 決定下一節點。
4. **畫面重繪與攻擊演出**：
   狀態變更後呼叫 `draw()`（`ui.js:365`）重繪頂列天象、雙欄紀錄、敵人卡與 `fightMenu`；背包與商店等彈窗由 `ui_panels.js:15` `panel()` 獨立渲染。近戰／弓弩／槍擊命中時由 `attack` 呼叫 `ui.js` 的 `*Attack()`，先擷取狀態快照透過 `E()` 廣播給隊友，本機與隊友同步對齊音檔峰值格更新血條。
5. **多人權威同步與房主交接**：
   隊友操作經 `act()`（`net.js:85`）寫入 presence 指令序號 → 房主 `onPeers`（`net.js:125`）去重後交由 `handle()`（`engine_d_items.js:131`）執行 → 房主透過 `push()`（節流送 `st`）與 `E()`（送文字 `o`、骰子 `d`、特效、QTE `q`）分片（≤ 4096 bytes）廣播 → 隊友 `onEv` 重組後排入 `pump()`（`net.js:173`）依序播放。房主斷線時 `hostLost` 依序位由下一名隊友接手 `G`，並由 `sneakResume`／`advance` 無縫續跑戰鬥。
6. **存檔與跨版本遷移**：
   離開戰鬥回到 `node` 階段時由 `autoSave()`（`ui_panels.js:145`）寫入 `localStorage`（登入帳號另由 `net.js` 同步雲端摘要）。讀檔、多人開房讀存檔前先用 `saveGone`（`engine_d_combat.js:12`）擋下停在已刪除節點、或停在事件中途但 `G.ev` 還是舊格式（第幾張）／事件已刪除的舊存檔（提示開新局，技術債第 4 步）；讀檔時必經 `migrateG`（`engine_d_combat.js:13`；舊格式數字的 `G.evSeen` 在這裡清掉）補齊舊版欄位、轉換舊旅館／醫院節點與部位傷勢結構，再由 `zRelocate` 安全放回入口。

---

## 四、漸進解耦進度與後續候選

1. **已完成（`v0.71.5`・檔案職責歸位）**：`engine_b.js` 專職音效／骰子／敘事輸出；傷勢（`WOUND_*`／`wound*`）、抵抗（`RESIST_EFFECTS`／`resist*`）與玩家戰鬥（`attack`／`tactic`／`charSkill`／`fightAct`／`evacuatePlayer`／`endFight`）歸入 `engine_d_combat.js`；三陣營敵人 AI 與命中結算（`foeAct`／`strike`／`foeHit`／`hzHit`／`qteHit`／`hurt`／`hitFx`／`acruAct`／`collectorAct`）歸入 `engine_d_foes.js`，並由 `tests/combat-characterization.test.cjs` 鎖定固定種子行為雜湊。
2. **候選 2（低風險・武器與配裝純計算收斂）**：在推進「天賦與技能第一階段」時，將新天賦／技能的命中、傷害、減傷加成集中成純計算輔助函式（輸入 `(p, ctx)` 回傳數值修正），方便直接由 Node 測試與 `balance.cjs` 對照驗證。
3. **候選 3（中高風險・暫不建議）**：拆分戰鬥 `attack`／`foeHit` 的非同步演出與狀態寫入。因牽涉 `snap()` 多人快照時序與 `RNG()` 呼叫順序，除非未來要做無頭伺服器運算，否則維持現有測試環境替換邊界（`game-vm.cjs`）成本最低、最穩定。
4. **技術債第 4 步（2026-12-01，`tools/reach-measure.cjs` 量測；清單與影響見 Claude 專案 `zerocase/MEASURE_UNUSED.md`）**：
   - **刪除 PR（一）已完成**：`engine_c_explore.js` 的抽牌格與選路翻牌（`dkDraw`、`dkFork`、`dkForkN`、`forkCs`、`forkTake`、`forkPick`、`FKC`、`dkOn`）、v0.62 走廊行動（`exNext`、`exDraw`、`exSt`、`EXS`、`EXANC`），`engine_c_surv.js` 的 `enterNode` 抽牌格分支與 `applyRes` 的選路、`hub` 分支、`G.dk.ret` 接回；三樓 `XPL.A.draw` 的通用牌補牌與 `N[id].L='A'`（遊戲進行中不再有任何地方寫共用劇情資料 `N`）；`migrateG` 的 v0.59～v0.63 三樓舊存檔轉換。`dkPrep` 只剩路況（照種子先抽掉原本決定開格的那一個亂數，路況和刪除前一樣；`G.dk` 的 `seen`／`cc`／`ret` 欄位照舊留在存檔裡，存檔格式不變）。停在已刪除節點的舊存檔由 `saveGone`（`engine_d_combat.js`）在讀檔、開房前擋下來，提示開新局。
   - **刪除 PR（二）已完成**：隨機事件改記事件代號——`evCands`（`engine_c_surv.js`）回傳代號、新增 `evById`；存檔 `G.ev`、`G.evSeen` 存代號，`curNode`、`evTag`、`enterNode` 抽事件、天氣的下雨判斷、`engine_a.js` 的音效掃描都改用代號；`doChoice` 的子種子 `reseed(步數, 節點, G.ev, 選項)` 因此改用事件代號（主人選 A）。刪掉第一章 36 張旅館事件（`story_hotel.js` 的 `EVPOOL` 改成空陣列宣告、`story_events.js` 兩段）與 `engine_b.js` `ambientSpec` 只給 `smoke` 事件用的火警聲。證明用的「事件子種子換回第幾張」只在測試工具 `tools/legacy-ev-seed.cjs`，不在遊戲程式裡。
   - **刪除 PR（三）已完成（`v0.75.9`）**：停用的區域系統（v0.24.0～v0.38）——`story_hotel.js` 的 `ZONES`；`engine_c_explore.js` 的 `ZN`、`buildZones`、`zTo`、`zDone`、`zRoute`、`ZEVP`、`zEvPending`、`zLeave`、`zStay`、`zNoop`、`zEff`、`zView`、`zMark`、`zNote`、`zCount`、`zEvent`、`DEPN`；`engine_c_surv.js` 的 `zSeal`、`zBudget`、`zBudgetMax`、`zSpent`、`zIsSearch`、`choices()` 裡的三層包裝、`enterNode` 的區域畫面分支與 `G.zevGo` 接回、`doChoice` 的區域分支（`G.zb`）、`visible`／`choiceOk` 的 `_dup`；`net.js` 的 `zMapHtml` 與載入期掃描；`ui.js` 的 `ZN` 判斷與 `zst` 標籤（`head.html` 的 `.zst` 樣式）；`engine_d_combat.js` 的 `zRelocate`（`scr.js` 兩處呼叫）、`migrateG` 的 v0.24 區域補紀錄與 v0.39 `OLDHUB` 轉換；`newRun` 不再寫 `G.zv`、`G.zd`、`G.zc`（主人選 1B）。
   - **保留、不改名（名稱是歷史遺留，不是區域系統，定義處都有註解）**：上鎖提示 `zLockClick`、`zWhy`、`zPlace`（改成只看 `ROUTE`，地點文字不變）、`zLockNote`、`ZLOCKT`、`zUsed`；警戒 `G.zal`、`ALV`、`zSwap`、`zDepth`（改成只看 `ROUTE`）、`zFac`、`zFoes`、`zBoss`、`ZELITE`、`ZWARN`、`ZSMALL`、`ZBIG`、`ZRAIDW`；搜索點與留在原地 `zStayHere`（拿掉呼叫 `zEvent` 那一句）；妲爾的 `darLoc`（一律 `'l:'+地點`）。
