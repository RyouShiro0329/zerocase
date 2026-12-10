# 零號病例：給所有 AI 的入口

網頁遊戲《零號病例》（https://ryoushiro0329.github.io/zerocase/）。

**硬規則（違反一律退回；細節見 `docs/RULES.md`）**
1. 不准在別的檔案改寫別人定義的劇情資料（`N`、`EVPOOL`、`LV`、`ROUTE`、`END`）；遊戲進行中也不准寫共用劇情資料（`N`、`LV`、`ROUTE`、`END`、`XPL`、`EVPOOL`、`ITEMS` 等）。改內容一律改在原本定義的地方。
2. 新選項一定要寫固定代號 `id`；新隨機事件一定要寫 `id`。刪掉的代號不再重複使用。
3. 改任何節點前先跑 `node tools/show-node.cjs <代號>` 看完整定義。
4. 不准自己合併 PR：主人在對話裡說「可以合併」或「開始部署」才合併（一般 merge，不用 squash）。main 已設定「總結」通過、分支跟上最新 main 才能合併；總結紅燈、還在跑或等待核准時不准合併，也不准要求主人關掉或繞過這條規則。PR 落後 main 時先更新分支、重跑完整測試。
5. 訪客兌換碼明文絕不能進倉庫（程式只放雜湊）。
6. `tests/guard.test.cjs` 永遠不改。
7. 不准為了讓測試通過去改基準、快照、重播紀錄，也不准刪測試或放寬檢查；需要改時 PR 要逐項說明原因。
唯一可編輯原始碼正本在 `src/`（版本來源 `src/version.json`）；根目錄 `index.html` 是由 `node tools/build.cjs` 產生的發布成品，**禁止手動直接編輯 `index.html`**。

開工前依序讀（精簡省額度，**不要把大型歷史紀錄或生成品整份讀進上下文**）：
1. `docs/RULES.md`：唯一共用開發規則（所有 AI（Claude、GPT、Gemini、Copilot 等）一體適用）
2. `docs/HANDOFF.md`：目前版本現況與待辦
3. `docs/MODULE_MAP.md`：查這次要改的函式、劇情代號在哪個 `src/` 檔案（不寫行號；要看行號用 `node tools/audit_deps.cjs --symbol <名稱>`）
4. `docs/DESIGN.md`：主人的設計決定——**只用關鍵字搜尋這次要改的那一塊，不要整份讀**
5. `docs/proposals/README.md`：從 claude.ai 專案搬進來的提案與各份狀態（定案內容以 `docs/DESIGN.md` 為準；只讀這次要用的那一份）

規則有衝突時，以主人（了白）在對話裡最新的明確指示為準，並在回報裡寫出衝突。
