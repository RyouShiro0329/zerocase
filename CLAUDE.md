# 給 Claude（Sonnet／Opus／Haiku）

請直接依 `AGENTS.md` 的順序開工：
1. `docs/RULES.md`：唯一共用開發規則
2. `docs/HANDOFF.md`：目前現況與待辦
3. `docs/MODULE_MAP.md`：函式、劇情代號在哪個 `src/` 檔案（不寫行號）
4. `docs/DESIGN.md`：主人的設計決定（只用關鍵字搜尋這次要改的那一塊）

原始碼已在 `src/`，**不再需要每次開工跑 `split_index.py` 或 `/home/claude/proto7`**；改完執行 `node tools/build.cjs` 即可產生根目錄 `index.html`。
