# 舊文件與歷史稽核歸檔

- `RULES_CLAUDE_v0.71.4.md`、`RULES_GPT_v0.71.4.md`、`HANDOFF_CLAUDE_v0.71.4.md`：2026-11-29 轉為 `src/` 分檔正本前的雙軌規則與長交接。現行統一規則請看 `docs/RULES.md`、`docs/HANDOFF.md`、`docs/MODULE_MAP.md`。
- `audits/`：早期各版本根目錄的 `audit_v0.*.json` 稽核紀錄。
- `RULES_SONNET.md`、`AI_WORKFLOW.md`：2026-11-23 發布流程整理前的舊規則文件；設計決定原文在 `docs/DESIGN.md`。
- `workflows/`：GPT 時期 9 個單一功能的 GitHub 驗收流程，已由 `.github/workflows/test.yml`（完整測試）取代。放在這裡不會執行。
- `qa-tools/`：那些驗收流程用的瀏覽器腳本。路徑是照原本放在 `tools/` 寫的，要再用得先搬回 `tools/`。
- 它們原本用到的 Node 測試（`tools/*.test.cjs`）已經搬進 `tests/`，每次都會跑。
- 舊的驗收 zip、單一版本的 QA 紀錄已刪除（主人 2026-11-23），要查就到 git 歷史裡找。
- `handoff/`：`docs/HANDOFF.md` 改寫時拿掉的原文，依搬走那天的月份分檔（2026-12-07 起，規則在 `docs/RULES.md` 第七節）。
