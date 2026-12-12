# 《零號病例》共用開發規則（2026-11-29 主人定案：統一 `src/` 正本與跨 AI 流程；2026-12-02 改版：寫進技術債整理學到的規則；同日三之二第 3 條改成照 `N` 順序的連續段落切；2026-12-12 加上四之二：推送與 GitHub 結果）

這是所有 AI（Claude、GPT、Gemini、Copilot 等）唯一要從頭讀完的規則。接著看 `docs/HANDOFF.md`（現況）與 `docs/MODULE_MAP.md`（模組位置）。主人的設計決定在 `docs/DESIGN.md`，**只用關鍵字搜尋這次要改的那一塊，不要整份讀**。

## 一、開工與決策原則
1. `git fetch origin` 並從最新 `origin/main` 開新分支，一個任務一個分支。分支命名：在雲端 Claude Code 對話裡，使用系統指定的分支名稱（例如 `ccr-…`），不算違反規則，也不用在回報裡另外寫衝突；照第八節第 10 條評估後繼續同一個對話時，可以沿用同一個系統分支：前一個 PR 合併後才開下一個，開工前先讓分支跟上最新 `origin/main`（2026-12-12 主人定案）；能自己取名時才用 `feat/…`、`fix/…`、`chore/…`。看 `git log --oneline -5`、讀 `src/version.json` 與 `更新說明.txt` 最上面 **30 行**（不要讀整份 `更新說明.txt`）。
2. 主人只是問問題或討論：只回答，不改檔案。主人明確授權開始做：才動手，已授權的範圍一路做完。
3. **先停下來提 2～4 個方案給主人選**（推薦的放第一個標「（推薦）」）：新系統、改核心規則（價錢、戰鬥、壓力、警戒、善惡值、存檔）、刪內容、改劇情走向、有兩種以上合理做法、會讓舊測試失敗、新增會扣善惡值的抉擇。工具不能即時問時，把方案寫在回覆或 PR 裡。
4. 把主人的要求拆成清單，做完逐條對照。只改這次要求的東西，不順便重構、格式化、改名或重排。

## 二、主人親自定案的鐵律（絕對遵守）
- **用語與舞台**：一律用**台灣繁體中文**用語，禁簡體字與中國大陸用語（常見誤用：視頻→影片、激活→啟用、默認→預設、信息→資訊／訊息、菜單→選單／價目表、用戶→玩家／使用者、點擊→點／按、質量→品質、反饋→回饋、屏幕→螢幕、暴擊→爆擊、優化→改善、項目→專案、鼠標→滑鼠）。舞台是 **2038 年美國城市**，不放台灣在地事物；不自創新角色、新陣營、新地名。**長篇新劇情文本由 Claude 撰寫為主**。寫完新文字（劇情、規則文件、回報）對照 `docs/WRITING_STYLE.md` 的中文 AI 腔檢查清單（2026-12-12 主人同意；是寫完後的檢查清單，不是禁字表，沒有測試會擋）。
- **世界觀與敘事**：敵人統稱**感染者**（禁寫喪屍、殭屍）；腐殖的菌絲一律寫成**鮮紅色、像血管在跳**；A.C.R.U. 在一般文字只寫「穿黑色制服的人」。事件沒有靈異（聲音與動靜必有物理或生物原因，只寫看得到、聽得到的具體東西）。
- **核心機制底線**：敵人立繪只用主人原本的美術；QTE 只靠玩家反應（不做擲骰替代）；不做跨局記憶、不做配方記錄；只有橫向畫面。**選項小字**只寫需要什麼、用掉什麼、付多少錢、檢定能力，**不寫後果、數字、去處、時間、隱藏數值**（噪音、警戒、善惡值）。狀態盡量不顯示數字（壓力紀錄只顯示實際增減 `±N`，不顯示總值／上限）。
- **保密與測試守則**：訪客兌換碼明文只在私有紀錄，**程式只放雜湊，絕不能進倉庫**。`tests/guard.test.cjs` **永遠不改**；舊測試只有在主人這次明確改了決定時才能改，並在 PR 寫明；刪內容時的測試改動見三之二第 10 條。

## 三、原始碼架構與改碼規範（省額度必看）
- **唯一可編輯正本在 `src/`**：
  - `src/version.json`：唯一版本號、Build 與時間來源。
  - `src/manifest.json`：外殼與模組串接順序清單。
  - `src/head.html` 與 `src/*.js`（模組清單以 `src/manifest.json` 為準，每個 ≤ 93 KB）：各模組依 `src/manifest.json` 串接進同一個 `<script>` 共用全域範圍（非 ES Modules）。
  - **禁止直接手改根目錄 `index.html`**，也不要把 `index.html`、`assets-manifest.json`、`audio-library/catalog.json` 整份讀進上下文。
- **建置與檢查**：改完 `src/` 後執行 `node tools/build.cjs` 重新產生根目錄 `index.html`（若新增／修改了圖片、音檔或字型，改跑 `node tools/build_assets.cjs` 同步更新 `sw.js`、`assets-manifest.json` 與 `index.html`）。`node tools/build.cjs --check` 可檢查來源與成品是否一致。
- **相容性安全規範**：
  - 全域新增函式、常數、CSS class、節點代號、旗標前先在 `src/` 裡 `grep` 防撞名。
  - 用腳本做字串替換時，要確認真的換到了（例如先檢查舊字串存在、換完看 diff），避免沒換到卻以為換了。
  - **`docs/MODULE_MAP.md` 只寫「函式、劇情代號在哪個檔案」，不寫行號、行數、大小**（2026-12-07 主人定案）：新增模組要加一列（三欄：檔案／用途與主要函式、資料／節點與地點）；搬移、改名、刪除列出的函式或節點時同一個 PR 改表。`tests/module-map.test.cjs` 檢查列出的函式是那個檔案的頂層宣告、節點與地點是那個檔案定義的、沒有寫回行號；要看行號用 `node tools/audit_deps.cjs --symbol <名稱>`、`node tools/show-node.cjs <代號>`。
  - **z 開頭的現行名稱不准當成舊區域系統誤刪**（名稱是歷史遺留，定義處都有一行註解）：上鎖提示 `zLockClick`、`zWhy`、`zPlace`、`zLockNote`、`ZLOCKT`、`zUsed`；警戒 `G.zal`、`ALV`、`zSwap`、`zDepth`、`zFac`、`zFoes`、`zBoss`、`ZELITE`、`ZWARN`、`ZSMALL`、`ZBIG`、`ZRAIDW`；搜索點 `zStayHere`；街區文字 `zTx`。
  - 每個選項必須標時間種類 `t`；`go`／`next` 指到的節點或結局必須存在；改存檔結構才在 `src/engine_d_combat.js` 的 `migrateG` 加轉換（舊存檔見三之二第 11 條）。
  - 目前 `src/*.js` 第一行固定標題仍保留相容 `tools/split_index.py`（供歷史單檔 commit 還原比對）。
  - **詳情視窗已上線（`v0.75.0`）**：`src/ui_detail.js`；列表用資料的 `s`（短說明，沒有就用 `d`），完整說明在「詳情」。新增超過 40 字的技能或道具時，要補 `s`（≤32 字），`tests/item-detail.test.cjs` 會檢查。合成頁材料格尚未加詳情。（原文搬自 `docs/HANDOFF.md`，2026-12-07，commit `67c5995`；原文在 `docs/archive/handoff/2026-12.md`。）

## 三之二、改內容、刪內容與基準（2026-12-02 主人定案，避免補丁疊加）
操作細節（指令、證明鏈怎麼接）在 `docs/BASELINES.md`。
1. **改現有內容一律改在原本定義的地方。** 補丁（定義完以後再改它）只准用在「執行時才決定」的內容（依旗標換文字的 getter、`hGet`），而且寫在同一個地點的檔案裡。**不准在別的檔案改寫別人定義的 `N`、`EVPOOL`、`LV`、`ROUTE`、`END`**：跨檔案修改棘輪是 0，只能維持 0（`tests/content-snapshot.test.cjs` 擋）。同一個檔案裡「定義完再改」的補丁也計數鎖住，只能減少、不能變多（`tests/same-file-patches.test.cjs` 擋；判定方式見 `tests/helpers/same-file-patches.cjs` 開頭）。
2. **遊戲進行中不准寫共用劇情資料**（`N`、`LV`、`ROUTE`、`END`、`XPL`、`EVPOOL`、`ITEMS` 等資料表與裡面的節點、選項）；這一局要記的狀態放存檔 `G`（`tests/runtime-tables.test.cjs` 擋：重播基準的 30 局跑完，共用資料表要和載入時逐項相同）。
3. **一個地點的完整定義（節點、`LV`、`ROUTE`、`XPL`）只在一個檔案**，依地點分檔，不照年代分。例外：隨機事件全部在 `story_events.js`（順序影響抽事件）。一個地點超過 93 KB 時，可以切成同一前綴、在 `src/manifest.json` 裡相鄰的連續檔案，但**要照 `N` 順序的連續段落切**（例如骨架、牌庫、情境探索），不能從中間隨意切開；同一個節點的完整定義必須在同一個檔案。每個模組 ≤ 93 KB（`tests/module-size.test.cjs` 擋）。
4. **新增選項一定要有固定代號 `id`**（同一個節點不能重複，`tests/choice-ids.test.cjs` 擋）；刪選項直接刪。**新增隨機事件一定要有 `id`**（不能重複、不能是純數字、不能含 `|`、`~`，`tests/event-ids.test.cjs` 擋）。刪掉的選項、事件、節點代號登記在 `tests/baselines/retired-ids.json`，不再重複使用（舊存檔的「做過了」、所在節點才不會對到新的；`tests/retired-ids.test.cjs` 擋：現在的代號不能在清單裡，快照基準有、現在沒有的代號必須已登記）。
5. **實驗被放棄時，同一個 PR 或下一個 PR 必須拆掉舊做法。**
6. **改任何節點之前，先跑 `node tools/show-node.cjs <代號>` 看完整定義**（每個欄位、每個選項在哪個檔案哪一行），不只讀局部。
7. **內容快照基準**：內容是刻意改的才更新，PR 寫原因。純整理時快照只准「函式原文」與「表內順序」兩類差異，要先盤點依順序在跑的程式（`N` 的順序影響抽牌、`EVPOOL` 的順序影響抽事件，`tests/order-lock.test.cjs` 鎖住），並用工具分類證明。刪內容時被刪的路徑逐項列清單，證明沒有其他差異。
8. **重播與函式效果基準**：重記只限差異已逐項解釋清楚的情況；舊基準先封存、不准覆蓋，差異逐步說明並接進證明鏈（`tests/replay.test.cjs` 檢查接得上）。2026-12-07 起（主人定案）封存不再複製檔案，改在 `tests/baselines/replay/archive/chain.json` 記 git 紀錄（commit、路徑、SHA-256），**產生紀錄與每個 PR 的檢查：commit 必須是目前測試版本（HEAD）的祖先**（2026-12-07 主人改：可以引用本 PR 較早的 commit，例如差異說明的完整版放在本 PR 較早的 commit、瘦身檔放後面的 commit；別的分支上的 commit 一律拒絕；main 只准一般 merge，PR 的 commit 合併後一定在 main 裡），用 `tools/archive-ref.cjs` 產生，不是 HEAD 祖先的它會拒絕；**每週完整驗證照舊要求是 `origin/main` 的祖先**；做法見 `docs/BASELINES.md` 第二節。函式效果基準預設不准重記，主人明確允許才重記，只能用 `tools/fn-effects-diff.cjs --save-new`（`tools/replay-compare.cjs --record` 不會寫 `fn-effects.json`，`tests/replay-record.test.cjs` 擋）。固定種子戰鬥基準（`tests/combat-characterization.test.cjs`）要維持。
9. **刪內容**：先用 `node tools/reach-measure.cjs` 實際量測，列清單給主人逐項同意才刪；要留下來作素材的先封存到 `docs/archive/`。
10. **刪測試或改測試**：PR 逐項列出刪了哪段、測的是哪個被刪的功能；一段測試裡混著別的檢查時，那部分要留下來改成獨立一段。**不准為了讓測試通過去改基準、快照、重播紀錄，也不准刪測試或放寬檢查**；需要改時 PR 逐項說明原因。`tests/guard.test.cjs` 永遠不改。
11. **舊存檔**：遊戲還沒公開，不做轉換。會讓遊戲當機或空白的舊存檔用 `saveGone` 擋下（選單不給讀、讀檔與多人開房都擋、提示開新局），`tests/save-fixtures.test.cjs` 補檢查；沒用的舊欄位讀檔時忽略或清掉（有兩種以上做法時先問主人）。改存檔結構才在 `migrateG` 加轉換。
12. **只為證明舊版行為而存在的工具與基準**（例如 `tools/legacy-ev-seed.cjs`、`LEGACY_SEED_GOLDEN`，v0.76.0 已照這一條刪掉）：保留到它第一次因為刻意改動而對不上為止，在那個 PR 一起刪掉（工具、測試段落、相關旗標），照第 10 條逐項列；`tests/baselines/replay/archive/` 裡的證明檔永久保留（2026-12-07 主人同意差異說明檔瘦身：只存不同的步驟和總雜湊，瘦身前的完整版留在 git，`chain.json` 每段的「差異完整版」「函式效果差異完整版」記它的 commit，每週排程確認瘦身檔＝從完整版推出來的；舊基準、舊成品也只留 git 紀錄，見第 8 條）。**不准為了讓它繼續通過去改它的舊基準。**
13. **刻意改動造成基準不同時**（2026-12-07 主人定案）：先停下來，逐項列出要換的基準和原因回報主人。畫面基準（`tests/baselines/ui/`）要附舊圖、新圖給主人看。主人核准後，只換核准的那幾項。重播、函式效果基準照 `docs/BASELINES.md` 逐項說明，不准直接重記。固定版面截圖要涵蓋 844×390、393×690、1280×720。

## 四、測試（省流量，只跑需要的）
- **本機必跑 FAST**：`bash tests/run_all.sh fast`（4 核心約 1.5 分鐘，機器慢會到 5 分鐘：防弱化檢查＋建置一致性＋全部 Node 測試，報告在 `test-results/report.json`，說明見 `docs/QA_SYSTEM.md`）。新功能或修正補 1～3 個聚焦測試放在 `tests/`。
- **剛 clone 的環境先做兩件事，FAST 才會全過**（2026-12-12 實測：沒做會失敗 2 項）：`npm ci --prefix tests --ignore-scripts`（裝 `pngjs` 與倉庫指定版本的 Playwright）、`node tools/archive-fetch.cjs --pr`（淺層 clone 補上重播證明鏈引用的舊 commit）。
- **發布前自我檢查**：對這次新加的判斷暫時改壞一處（例如拿掉一個 `!`），新測試應該要失敗；還是通過，代表測試沒測到，要補一項。做完還原，確認 `index.html` 的 SHA-256 和改壞前相同，並在 `更新說明.txt` 寫改壞了哪幾處。在第五節第 3 步寫紀錄之前做完。
- **資料對照表同步**：新增地點、事件節點、隨機事件、意外種類時，要在 `tests/helpers/env-compat.cjs` 分類；新音效名稱要有檔案或合成音，並在 `tests/helpers/sfx-map.cjs` 的 `DESC` 補說明，執行 `node tests/helpers/sfx-map.cjs --md docs/audio/SFX_MAP.md` 更新（若有新增／移除音效檔或合成音鍵名，再跑 `python3 tools/build_audio_library.py`）。新音檔須先檢查解碼、響度、頭尾空白與頻譜圖。
- **改到畫面或攻擊特效**：截改到的畫面親眼檢查文字清楚沒被擋（844×390、393×690、1280×720 三種尺寸都拍）。攻擊特效照 `docs/DESIGN.md`「攻擊特效的展示、確認與整合」先預覽再整合。
- **基準截圖快速檢查（`.github/workflows/ui-baseline.yml`）**：改到畫面後，推 main 以外的任何分支都會自動跑（2026-12-12 主人定案）「固定版面與基準截圖」約 1～2 分鐘；失敗時到 Actions 下載 `ui-actual`（實際截圖＋報告），確認畫面正確再換進 `tests/baselines/ui/`、更新 `manifest.json` 的 `indexSha256`，之後才等完整測試，避免整輪完整測試（約 17 分鐘）因基準失敗而重跑。不取代完整測試。（原文搬自 `docs/HANDOFF.md`，2026-12-07，commit `67c5995`；原文在 `docs/archive/handoff/2026-12.md`。）
- **雲端完整測試**：開 PR 後 GitHub Actions「完整測試」（`.github/workflows/test.yml`）自動跑瀏覽器冒煙、480 動作長路線、生存、QTE、真實音訊與自我驗收（主體、自我驗收兩個工作同時跑，最後由「總結」工作合併核對；2026-12 最近 26 次實測 15～19 分鐘，平均約 17 分鐘）；本機不重複跑，查 check-runs 即可，**以「總結」為準**。
- **誠實回報**：報告裡 `SKIP`、`NOT_RUN`、`ERROR` 一律寫成「**未測試（原因）**」，絕不能寫通過。Android／手機實機一律寫「**待主人實機驗收**」；正式 Firebase 多人連線未實測就寫未測試。

## 四之二、推送與 GitHub 結果（2026-12-12 主人定案：即時版 PR #25 在 GitHub 上失敗五輪的教訓）
1. **開了 PR 之後只推一次**：程式、測試、文件（`更新說明.txt`、`docs/VERSIONS.md`、`docs/HANDOFF.md`）都準備好、本機測試跑完才推，不要分好幾次推小修正。開 PR 前就要推的那一包本來就要完整（第五節第 5 步）；開 PR 後要補的東西（`[完成 #PR號]` 標記、第八節第 11 條獨立審查要改的地方、跟上 main 的合併）等審查回來，全部集中成這唯一的一次推。PR 落後 main 要按 Update branch、主人另外要求修改時，不算違反這條，但一樣集中成一次。之後 GitHub 失敗還要改，照第 4 條一次修完再推。原因：每推一次，GitHub 會取消還在跑的那一輪完整測試（約 17 分鐘）從頭再跑。
2. **看 GitHub 的結果只看 PR 最新那個 commit**。舊的那一輪會被新推送取消，取消也會顯示「總結」失敗，通知還可能晚到；通知上的 commit 不是 PR 最新的那個，就不算失敗、不用處理。查法：`gh api repos/RyouShiro0329/zerocase/pulls/<號碼>` 的 `head.sha` 是最新 commit，再查那個 commit 的 check-runs。
3. **新寫或改過的瀏覽器測試（`tests/*-browser.cjs`、`browser-smoke.cjs`、`long-route.cjs`、`survival-route.cjs`、`qte-browser.cjs`、`ui-regression.cjs` 這類用 Playwright 開遊戲的）要經得起慢機器**：
   - 要讀「那一刻」的結果（例如 QTE 格子剛出現、傷害數字剛跳出來、血量剛扣下去），就在網頁裡用 `const v=await (await page.waitForFunction(() => { 條件成立就回傳要的值，否則回傳 false })).jsonValue();` 在條件成立的那一張畫面馬上讀回來（`waitForFunction` 回傳的是 handle，要 `.jsonValue()` 才是值）；不要先 `waitForSelector` 再另外 `evaluate`、`$`、`textContent` 來回好幾趟，慢機器上中間的空檔畫面已經變了。
   - 會一起影響結果的設定（例如種子、角色、血量、跳過動畫、開關選項）放在同一次 `page.evaluate` 裡做完，不要拆成好幾次呼叫，中間遊戲可能已經往下跑。
   - 要等遊戲時間的動作（倒數、動畫、敵人回合、`setTimeout` 排程），`waitForFunction`／`waitForSelector` 的 `timeout` 要放寬到正常速度所需時間的 10 倍以上；固定的 `waitForTimeout` 毫秒數不要拿來當「一定已經發生」的保證。
   - **推上去之前，在本機用降速 10 倍跑過**。文字版沒有共用的降速開關，做法：在那支測試建立分頁（`newPage()`）之後暫時加兩行 `const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:10});`（`p` 換成該檔的分頁變數；每個尺寸、每個分頁都要加），連 `localhost:8768` 的測試先 `python3 -m http.server 8768 --bind 127.0.0.1 &` 開本機伺服器（用 `qa.invalid` 假網址的不用），再單獨跑那支測試（例如 `node tests/qte-browser.cjs`），跑完 `kill %1` 關掉伺服器。通過後把那兩行拿掉，確認 `git diff` 沒有留下來，並在 PR 說明寫「本機降速 10 倍：通過／失敗」。雲端工作階段若 Playwright 找不到瀏覽器：該檔已讀 `CHROMIUM_EXECUTABLE_PATH` 的（例如 `exploration-reading-browser.cjs`、`window301-browser.cjs`），改用 `CHROMIUM_EXECUTABLE_PATH=/opt/pw-browsers/chromium node tests/…`，不用改檔；其他的在 `chromium.launch()` 暫時加 `{executablePath:'/opt/pw-browsers/chromium'}`，同樣跑完拿掉。
4. **GitHub 上失敗時，先找出同一類的全部問題一次修完**：下載 `test-results`，把失敗的每一項都看過，找出共同原因，再用同樣原因去搜其他測試有沒有一樣的寫法，全部修完、本機用第 3 條的降速跑過，才照第 1 條推一次；不要報一項修一項。修不完或要改測試判斷時，先停下來回報主人原因和方案。

## 五、發布流程（照順序）
1. 遊戲文字有新增中文字元才跑 `python3 tools/make_font_subset.py`（無新增缺字會自動略過，有更新會自動呼叫 `build_assets.cjs`）。
2. 升版：`python3 tools/release.py patch|minor|major`（更新 `src/version.json`、同步素材雜湊並重建 `index.html`，印出新版本與 `index.html` SHA-256；不要手動改版本號，也不要再建已廢除的根目錄 `MANIFEST.json`）。
3. 寫紀錄：`更新說明.txt` 最上面加一段（改了什麼、測試結果、未測試與原因、碰到哪些主人原本的規則；測試結果那幾行等第 4 步跑完再填）；`docs/VERSIONS.md` 表格最上面加一行（commit 欄寫「見 commit 訊息」）；`docs/HANDOFF.md` 照第七節改寫固定段落（每版都要，至少「目前版本」）。`[完成 #PR號]` 結案標記可以放在開 PR 後的下一個 commit，不算違反「同一個 commit」規則（主人 2026-12-07）；補推之後，還在跑的舊一輪完整測試會自動取消，只跑最新 commit 的那一輪（2026-12-12；舊 commit 上的「總結」會顯示失敗或取消，屬正常，合併只看最新 commit）。開 PR 後只推這一次，見四之二。
4. 跑 `bash tests/run_all.sh fast` 確認全數通過，把結果填進 `更新說明.txt`（2026-12-12 改到寫紀錄之後：`HANDOFF`、`VERSIONS` 改完才跑，`tests/handoff.test.cjs` 等文件檢查才會檢查到要推上去的內容；只填測試結果那幾行不用重跑）。
5. 一個 commit（訊息用 `v版本：` 開頭），push，開 PR（說明簡短，細節指向 `更新說明.txt`）。
6. 等 GitHub「完整測試」結果出爐後回報主人（只看 PR 最新 commit 的結果；失敗時照四之二第 4 條處理）。**絕不自行合併 PR**。2026-12-07 起，main 已設定「總結」通過、分支跟上最新 main 才能合併；分支保護另外要求 `asset-loading`、`damage_float`、主體、自我驗收通過（2026-12-12 用 GitHub API 確認：五項都是必要檢查，沒有任何人在繞過名單裡，管理員也受限）。網站是推上 main 就立刻部署，所以這些檢查是上線前最後一道關卡：總結紅燈、還在跑或等待核准時不准合併，也不准要求主人關掉或繞過這條規則。PR 落後 main 時，先按 PR 頁的 Update branch 更新分支，重跑完整測試，等新的「總結」通過再回報。GitHub 當機等原因導致 PR 的完整測試沒有自動啟動時，手動啟動的結果不算進必要檢查；要把 PR 關掉再重新打開，讓 pull_request 事件重新觸發（2026-12-08 主人定案；#151 手動啟動全綠仍被擋「Required status check "總結" is expected.」，關掉再打開後才合併成功）。
7. 主人明確說「可以合併」或「開始部署」後：用一般 merge（**不用 squash**）合併 PR → 等約 1 分鐘確認正式站 https://ryoushiro0329.github.io/zerocase/ 的 `ZC_VER` 與 SHA-256 已更新為新版（Claude 舊遊戲連結 artifact 不用同步）。

## 六、回報給主人的格式
- **繁體中文、簡短好讀**（主人用 Android 手機閱讀，一兩個畫面內讀完；遇到英文專有名詞可附簡短中文說明）。
- 列出：版本／Build／上一版、時間、遊戲檔 SHA-256、改了什麼、實際通過的測試、未測試和原因、待主人決定的事。
- 主人問「是什麼意思」時，直接用遊戲裡的具體例子回答，不重貼工程流程。

## 七、`docs/HANDOFF.md` 的寫法（2026-12-07 主人定案；同日改成半自動；同日第 2 段改成只列其他 PR、已合併自動拿掉）
1. HANDOFF 只寫現況，固定 5 段，標題和順序不變：`## 1. 目前版本`、`## 2. 進行中的 PR`、`## 3. 待主人決定`、`## 4. 待辦`、`## 5. 已知問題`。每個 PR 是**改寫**這 5 段，不是往後加新段落。
2. 每版的詳細經過寫在 `docs/VERSIONS.md` 和 `更新說明.txt`，不寫進 HANDOFF。以後開發要用的參考（架構、規則、做法）寫進 `docs/MODULE_MAP.md`、`docs/RULES.md`、`docs/DESIGN.md`、`docs/BASELINES.md`，不放 HANDOFF。
3. **新增**待決定、待辦、已知問題：照段落寫 `- **D-?**：…`、`- **T-?**：…`、`- **K-?**：…`，不要自己挑號碼。
4. **結案**：在那一條第一行的行尾加標記，不要自己刪：
   - 做完：`[完成 #PR號碼]`（先開 PR 拿到號碼再加），例如 `- **T-013**：封存改成指向 git 紀錄 [完成 #143]`。這個標記可以放在開 PR 後的下一個 commit，不算違反第五節第 5 條「同一個 commit」規則（主人 2026-12-07）。
   - 主人決定不做：`[不做 主人 年-月-日 原因]`，例如 `- **D-004**：地圖紀錄排序 [不做 主人 2026-12-07 改用造訪順序]`。
5. 改完 HANDOFF 跑 **`node tools/handoff-sync.cjs`**（`python3 tools/release.py` 升版時會自動跑）。它會：
   - 改寫「目前版本」：版本、Build 取自 `src/version.json`，SHA-256 取自根目錄 `index.html`，main commit 取自 `origin/main`（先 `git fetch origin main`）。
   - 把 `?` 換成下一個沒用過的三位數號碼（取 HANDOFF、`origin/main` 的 HANDOFF、`docs/VERSIONS.md`、封存檔裡出現過的最大號碼加 1；結案過的號碼不重用）。
   - 把有結案標記的條目（連同底下縮排的行）從 HANDOFF 拿掉，在 `docs/VERSIONS.md`「待辦、待決定與已知問題的結案紀錄」表加一列，原文（去掉標記；`origin/main` 上寫法不同時也一起存）放進 `docs/archive/handoff/<當月>.md`。
   - 標記寫錯、編號放錯段時報錯，什麼都不改。`node tools/handoff-sync.cjs --check` 只檢查不改，有需要同步的就失敗並列出。
6. **「進行中的 PR」只列其他還開著的 PR，不寫本 PR**（2026-12-07 主人定案：本 PR 合併後那一行就過時了）。一條寫成 `- #號碼（分支）：…`；沒有其他 PR 時寫 `- 目前沒有其他還開著的 PR。`。`handoff-sync` 讀 `origin/main` 的「Merge pull request #N」合併紀錄，第 2 段裡已合併的 PR（連同底下縮排的行）自動拿掉、原文封存到 `docs/archive/handoff/<當月>.md`，拿到一條都不剩時寫上那一句；`--check` 遇到已合併的 PR 還留著就失敗。淺層 clone 只看得到抓下來的合併紀錄（工具會警告）。
7. 工具管不到的地方要自己處理：新增其他 PR 的那一行；改掉一條的進度（舊的那一行原文要一字不差放進 `docs/archive/handoff/<搬走那天的年-月>.md` 或 `docs/VERSIONS.md`）；「完成」「不做」以外的結案（例如主人決定改成某個待辦）照舊手動拿掉、封存原文，並在結案紀錄表寫「主人 年-月-日 決定…」。
8. HANDOFF 超過 30 KB 時測試報告會警告（不會失敗），代表又有東西寫錯地方，要搬走。
9. 以上由 `tests/handoff.test.cjs` 檢查（比對對象是 `origin/main` 的 HANDOFF；本機抓不到時寫未測試，CI 上直接失敗）。原有 4 項檢查用 `tests/helpers/handoff.cjs` 獨立判斷，不呼叫 `handoff-sync` 的程式；另一項要求 `handoff-sync --check` 通過，等於確認改完有跑過工具。`--check` 不要求 main commit 是最新，只確認它存在、是目前分支的祖先（淺層 clone 查不到時只警告）。第 6 項（已合併的 PR 自動拿掉）另有單元測試、暫存 git 倉庫的指令測試和反向檢查（號碼要完全相同、沒合併的不動）。

## 八、對話流程（2026-12-10 主人定案）
1. 主人訊息有問句，答案放回覆最前面；要查就先查再答。
2. 開工前先列「我理解的待做清單」，含還沒決定的項目，標明哪些會做、哪些在等主人。
3. 開工前對照上一則的「待主人決定」，沒有答案的先問。
4. 討論告一段落時問主人「結論要記到哪裡」：已定案的寫 `docs/DESIGN.md`，未定案的寫 `docs/proposals/PROPOSAL_<主題>.md`，兩者都在 `docs/HANDOFF.md` 加 D／T 編號。
5. 提案的位置：新提案一律寫進倉庫 `docs/proposals/`（各份狀態見 `docs/proposals/README.md`），所有 AI 才讀得到（2026-12-12 主人定案：claude.ai 專案只留訪客兌換碼和世界觀）。專案裡還沒搬的舊提案，要用到時請主人在專案對話搬進倉庫或貼上內容，不要憑記憶補。已放棄的提案不搬進倉庫。
6. 長流程（完整測試、升版、PR）開跑前，先講這次包含、不包含哪些；中途發現漏掉主人提過的項目，先停下來回報。
7. 回報順序：先答問題，再講結果，待決定事項放最後並附選項與推薦。
8. 強制推送（包含自己的分支）要先問主人。
9. 能自己測的不要丟給主人測；工具第一次失敗時，先找替代方法。
10. PR 合併後回報三件事，並建議「繼續這個對話」或「開新對話」，由主人決定：
   (1) 下一個工作和剛合併的 PR 是不是同一條線（例如旅館 PR 2 → PR 3）。
   (2) 這個對話有沒有被壓縮過（開頭出現過摘要）。
   (3) 雲端電腦有沒有被回收重開過。
   同一條線、沒壓縮、沒回收：建議繼續。任何一項不符：建議開新對話，並給開工指令。
   不管換不換，HANDOFF 都照規定更新，下一步寫在倉庫裡，不靠聊天紀錄。
11. **PR 審查分三層**（2026-12-12 主人定案，取代原本由 claude.ai 專案對話審查的做法）：
   (1) **每個 PR 開好後，實作的對話自己派一個獨立的審查員**（Claude Code 的子代理這類「全新開始、看不到實作對話」的功能）。交代的內容只准有：倉庫、PR 號碼與標題、「先讀 `AGENTS.md`；不准 commit、不准 push，檔案最後要和開始時一模一樣」、要查的項目、回報格式；**不准附上實作者自己的結論或解釋**。環境做不到時，在回報裡寫「未審查（原因）」。
   - 輕量審查（每個 PR）：只看 diff，查三件事：有沒有改到這次要求以外的東西；有沒有刪測試、放寬檢查、動到基準；新增文字有沒有違反第二節的用語和世界觀鐵律。
   - 完整審查（新系統、改核心規則、刪內容、改到測試／基準／CI 設定、長篇新劇情）：再加上實際跑 `bash tests/run_all.sh fast`、對新測試做一次「暫時改壞」確認會失敗（做完還原）、逐條對照主人的要求清單（清單要原文照貼，不加實作者的解釋）。
   - 回報：沒有發現時只寫一行（例如「審查：輕量，沒有發現問題」）；有發現、或審查員和實作者意見不同時才展開，兩邊的說法都照實寫。
   (2) **疑難雜症**由主人另開一個沒有背景的對話去查。主人只貼現象，不貼前一個對話的結論。
   (3) **主人手機實機試玩**是最後一關，不變。
