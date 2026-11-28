# 零號病例：給所有 AI 的入口

網頁遊戲《零號病例》（https://ryoushiro0329.github.io/zerocase/）。
唯一可編輯原始碼正本在 `src/`（版本來源 `src/version.json`）；根目錄 `index.html` 是由 `node tools/build.cjs` 產生的發布成品，**禁止手動直接編輯 `index.html`**。

開工前依序讀（精簡省額度，**不要把大型歷史紀錄或生成品整份讀進上下文**）：
1. `docs/RULES.md`：唯一共用開發規則（Claude、GPT／Codex、Antigravity 一體適用）
2. `docs/HANDOFF.md`：目前版本現況與待辦
3. `docs/MODULE_MAP.md`：查這次要改的功能在哪個 `src/` 檔案與行號
4. `docs/DESIGN.md`：主人的設計決定——**只用關鍵字搜尋這次要改的那一塊，不要整份讀**

規則有衝突時，以主人（了白）在對話裡最新的明確指示為準，並在回報裡寫出衝突。
