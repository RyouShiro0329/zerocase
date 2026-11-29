# 《零號病例》共用開發規則（2026-11-29 主人定案：統一 `src/` 正本與跨 AI 流程）

這是所有 AI（Claude、GPT／Codex、Antigravity）唯一要從頭讀完的規則。接著看 `docs/HANDOFF.md`（現況）與 `docs/MODULE_MAP.md`（模組位置）。主人的設計決定在 `docs/DESIGN.md`，**只用關鍵字搜尋這次要改的那一塊，不要整份讀**。

## 一、開工與決策原則
1. `git fetch origin` 並從最新 `origin/main` 開新分支（`feat/…`、`fix/…`、`chore/…`），一個任務一個分支。看 `git log --oneline -5`、讀 `src/version.json` 與 `更新說明.txt` 最上面 **30 行**（不要讀整份 `更新說明.txt`）。
2. 主人只是問問題或討論：只回答，不改檔案。主人明確授權開始做：才動手，已授權的範圍一路做完。
3. **先停下來提 2～4 個方案給主人選**（推薦的放第一個標「（推薦）」）：新系統、改核心規則（價錢、戰鬥、壓力、警戒、善惡值、存檔）、刪內容、改劇情走向、有兩種以上合理做法、會讓舊測試失敗、新增會扣善惡值的抉擇。工具不能即時問時，把方案寫在回覆或 PR 裡。
4. 把主人的要求拆成清單，做完逐條對照。只改這次要求的東西，不順便重構、格式化、改名或重排。

## 二、主人親自定案的鐵律（絕對遵守）
- **用語與舞台**：一律用**台灣繁體中文**用語，禁簡體字與中國大陸用語（常見誤用：視頻→影片、激活→啟用、默認→預設、信息→資訊／訊息、菜單→選單／價目表、用戶→玩家／使用者、點擊→點／按、質量→品質、反饋→回饋、屏幕→螢幕、暴擊→爆擊、優化→改善、項目→專案、鼠標→滑鼠）。舞台是 **2038 年美國城市**，不放台灣在地事物；不自創新角色、新陣營、新地名。**長篇新劇情文本由 Claude 撰寫為主**。
- **世界觀與敘事**：敵人統稱**感染者**（禁寫喪屍、殭屍）；腐殖的菌絲一律寫成**鮮紅色、像血管在跳**；A.C.R.U. 在一般文字只寫「穿黑色制服的人」。事件沒有靈異（聲音與動靜必有物理或生物原因，只寫看得到、聽得到的具體東西）。
- **核心機制底線**：敵人立繪只用主人原本的美術；QTE 只靠玩家反應（不做擲骰替代）；不做跨局記憶、不做配方記錄；只有橫向畫面。**選項小字**只寫需要什麼、用掉什麼、付多少錢、檢定能力，**不寫後果、數字、去處、時間、隱藏數值**（噪音、警戒、善惡值）。狀態盡量不顯示數字（壓力紀錄只顯示實際增減 `±N`，不顯示總值／上限）。
- **保密與測試守則**：訪客兌換碼明文只在私有紀錄，**程式只放雜湊，絕不能進倉庫**。`tests/guard.test.cjs` **永遠不改**；舊測試只有在主人這次明確改了決定時才能改，並在 PR 寫明。

## 三、原始碼架構與改碼規範（省額度必看）
- **唯一可編輯正本在 `src/`**：
  - `src/version.json`：唯一版本號、Build 與時間來源。
  - `src/manifest.json`：外殼與模組串接順序清單。
  - `src/head.html` 與 `src/*.js`（25 個模組，全數 ≤ 93 KB）：各模組依 `src/manifest.json` 串接進同一個 `<script>` 共用全域範圍（非 ES Modules）。
  - **禁止直接手改根目錄 `index.html`**，也不要把 `index.html`、`assets-manifest.json`、`audio-library/catalog.json` 整份讀進上下文。
- **建置與檢查**：改完 `src/` 後執行 `node tools/build.cjs` 重新產生根目錄 `index.html`（若新增／修改了圖片、音檔或字型，改跑 `node tools/build_assets.cjs` 同步更新 `sw.js`、`assets-manifest.json` 與 `index.html`）。`node tools/build.cjs --check` 可檢查來源與成品是否一致。
- **相容性安全規範**：
  - 全域新增函式、常數、CSS class、節點代號、旗標前先在 `src/` 裡 `grep` 防撞名。
  - **不要在節點的 `c` 陣列中間插選項**（「做過了」與部分程式靠索引參照），新選項一律 `push` 到最後。
  - 每個選項必須標時間種類 `t`；`go`／`next` 指到的節點或結局必須存在；改旗標或存檔結構要在 `src/engine_d_combat.js` 的 `migrateG` 加轉換。
  - 目前 `src/*.js` 第一行固定標題仍保留相容 `tools/split_index.py`（供歷史單檔 commit 還原比對）。

## 四、測試（省流量，只跑需要的）
- **本機必跑 FAST**：`bash tests/run_all.sh fast`（約 1 分鐘：防弱化檢查＋建置一致性＋全部 Node 測試，報告在 `test-results/report.json`，說明見 `docs/QA_SYSTEM.md`）。新功能或修正補 1～3 個聚焦測試放在 `tests/`。
- **資料對照表同步**：新增地點、事件節點、隨機事件、意外種類時，要在 `tests/helpers/env-compat.cjs` 分類；新音效名稱要有檔案或合成音，並在 `tests/helpers/sfx-map.cjs` 的 `DESC` 補說明，執行 `node tests/helpers/sfx-map.cjs --md docs/audio/SFX_MAP.md` 更新（若有新增／移除音效檔或合成音鍵名，再跑 `python3 tools/build_audio_library.py`）。新音檔須先檢查解碼、響度、頭尾空白與頻譜圖。
- **改到畫面或攻擊特效**：截改到的畫面親眼檢查文字清楚沒被擋（844×390；動到版面加拍 1280×720、393×690）。攻擊特效照 `docs/DESIGN.md`「攻擊特效的展示、確認與整合」先預覽再整合。
- **雲端完整測試**：開 PR 後 GitHub Actions「完整測試」（`.github/workflows/test.yml`）自動跑瀏覽器冒煙、480 動作長路線、生存、QTE、真實音訊與自我驗收；本機不重複跑，查 check-runs 即可。
- **誠實回報**：報告裡 `SKIP`、`NOT_RUN`、`ERROR` 一律寫成「**未測試（原因）**」，絕不能寫通過。Android／手機實機一律寫「**待主人實機驗收**」；正式 Firebase 多人連線未實測就寫未測試。

## 五、發布流程（照順序）
1. 遊戲文字有新增中文字元才跑 `python3 tools/make_font_subset.py`（無新增缺字會自動略過，有更新會自動呼叫 `build_assets.cjs`）。
2. 升版：`python3 tools/release.py patch|minor|major`（更新 `src/version.json`、同步素材雜湊並重建 `index.html`，印出新版本與 `index.html` SHA-256；不要手動改版本號，也不要再建已廢除的根目錄 `MANIFEST.json`）。
3. 跑 `bash tests/run_all.sh fast` 確認全數通過。
4. 寫紀錄：`更新說明.txt` 最上面加一段（改了什麼、測試結果、未測試與原因、碰到哪些主人原本的規則）；`docs/VERSIONS.md` 表格最上面加一行（commit 欄寫「見 commit 訊息」）；必要時更新 `docs/HANDOFF.md`。
5. 一個 commit（訊息用 `v版本：` 開頭），push，開 PR（說明簡短，細節指向 `更新說明.txt`）。
6. 等 GitHub「完整測試」結果出爐後回報主人。**絕不自行合併 PR**。
7. 主人明確說「可以合併」或「開始部署」後：用一般 merge（**不用 squash**）合併 PR → 等約 1 分鐘確認正式站 https://ryoushiro0329.github.io/zerocase/ 的 `ZC_VER` 與 SHA-256 已更新為新版（Claude 舊遊戲連結 artifact 不用同步）。

## 六、回報給主人的格式
- **繁體中文、簡短好讀**（主人用 Android 手機閱讀，一兩個畫面內讀完；遇到英文專有名詞可附簡短中文說明）。
- 列出：版本／Build／上一版、時間、遊戲檔 SHA-256、改了什麼、實際通過的測試、未測試和原因、待主人決定的事。
- 主人問「是什麼意思」時，直接用遊戲裡的具體例子回答，不重貼工程流程。
