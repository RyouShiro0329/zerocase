# 《零號病例》原始碼架構遷移與額度減重結案報告（v0.71.4・Build 151）

- **完成日期**：2026-11-29（Asia/Taipei）
- **涵蓋階段**：階段 0（唯讀稽核與獨立查證）→ 階段 1（`src/` 分檔正本、抽離生成索引、統一規則，PR #88）→ 階段 2（巨型劇情模組 `story4.js` 7 分割，PR #89）→ 階段 3（引擎與介面細分、上下文減重實測，PR #90）
- **零行為變更證明**：全程維持 `v0.71.4／Build 151`，由 `node tools/build.cjs` 重建的根目錄 `index.html`（1,338,169 bytes）與遷移前單檔 `main`（`436a4dd`）**SHA-256 逐位元 100% 相同**：
  `5e0ba793f8561356d087d4ec746391cfe2e5ad49cfe76ab23fc489dce4e4329a`

---

## 一、遷移前後上下文讀取量實測對照（對應稽核報告第 11 節）

| 開發環節／典型任務 | 遷移前需讀取／處理檔案大小 | 遷移後需讀取／處理檔案大小 | 實測縮減幅度 |
|---|---:|---:|---:|
| **每次新對話開工必讀文件** | `CLAUDE.md` + `RULES_CLAUDE.md` + `HANDOFF_CLAUDE.md` = **46,011 B**（外加每次跑切檔重建 4 道指令） | `AGENTS.md` + `RULES.md` + `HANDOFF.md` + `MODULE_MAP.md` = **~14,500 B**（免切檔） | **−68.5%** |
| **任務 ①：調整一件防具／道具數值** | 單檔搜尋 `index.html`（1,338,169 B）＋強制重寫 `audio-library`（729,101 B） | 直接讀改 `src/items.js`（**15,885 B**），免動音效目錄 | **−97% 以上** |
| **任務 ②：修改醫院或旅館情境劇情** | 切檔後仍須讀寫 `story4.js`（**489,327 B**）＋重寫音效目錄（729,101 B） | 醫院讀 `src/story4_hospital.js`（**79,273 B**）／旅館情境讀 `src/story4_hotel_xpl.js`（**76,800 B**） | **−83.8% ～ −84.3%** |
| **任務 ③：修正敵人招式／戰鬥／基礎引擎** | `engine_d.js`（138,362 B）／`engine_a.js`（91,372 B，含 43 KB 雜湊） | 敵人招式 `src/engine_d_foes.js`（**49,392 B**）／玩家戰鬥 `src/engine_d_combat.js`（**58,053 B**）／基礎 `src/engine_a.js`（**48,490 B**） | **−46.9% ～ −64.3%** |
| **全專案最大單一原始碼檔案** | `index.html` **1,338,169 B**（切檔後 `story4.js` **489,327 B**） | `src/story4_infra_lab.js` **92,965 B**（全庫 26 個原始檔平均 **49.8 KB**） | **峰值 −81.0%**（較切檔後） |

---

## 二、現行防護契約（自動測試與 CI 把關）
1. **`tests/build-contract.test.cjs`（5 項，FAST 必跑）**：
   - 根目錄 `index.html` 與 `src/` 建置結果必須逐位元一致（攔截手改 `index.html` 或改完 `src/` 忘記建置）。
   - 刪除 `index.html` 後乾淨建置與連續建置兩次完全可重現。
   - 缺檔、重複模組、非法路徑、無效 `src/version.json` 皆明確失敗。
   - `src/manifest.json` 內所有 25 個 `.js` 模組各自皆為語法合法完整的 JavaScript 檔案（攔截跨檔切斷陳述式）。
   - 保留未修改的 `tools/split_index.py` 向後相容性。
2. **`.github/workflows/test.yml`**：每次 PR 先執行 `node tools/build.cjs --check`，再跑完整瀏覽器回歸與 `qa-selfcheck.sh`。
3. **`tests/guard.test.cjs`**：全程 0 位元修改，所有主人設計守則完整有效。
