# 《零號病例》現況與交接（2026-11-29，Asia/Taipei）

- **目前正式版本**：`v0.71.5／Build 152`（上一版 `v0.71.4／Build 151`）
- **架構現況（方案 B+ 全三階段與第二階段工程改善皆已完成，詳見 `docs/ARCHITECTURE_V0714.md`、`docs/ENGINE_DEPS.md`）**：
  - 唯一可編輯原始碼正本在 `src/`（`version.json`、`manifest.json`、`head.html` 與 **25 個語法獨立完整且職責對齊的 `.js` 模組，全專案單檔皆 ≤ 93 KB、平均約 50 KB、零重複頂層宣告**），43 KB 素材雜湊改由建置時自動注入。
  - 唯一建置指令：`node tools/build.cjs`（檢查一致性：`node tools/build.cjs --check`）；根目錄 `index.html`（`v0.71.5` SHA-256 `ada25b5d1a0879ee860722edf156ff09190b13b39b98e6422789808af4f0e395`）維持隨 PR 提交以直接服務 GitHub Pages 與既有瀏覽器測試。
  - 開發規則已統一為 `docs/RULES.md` 與 `docs/MODULE_MAP.md`；舊雙軌規則與歷史長交接已歸檔至 `docs/archive/`。
  - **第二階段工程與 QA-10 可信度升級已全數到位**：`tools/audit_deps.cjs`（符號／節點修補秒查與 `MODULE_MAP.md` 一致性檢查）、`docs/ENGINE_DEPS.md`（系統相依與狀態流）、`tests/data-schema.test.cjs`（跨表引用驗證）、`tests/combat-characterization.test.cjs`（戰鬥與傷勢固定種子等價鎖定），以及完成可信度結案的 `tests/balance.cjs`（schema 3 統計分母、`--config` 完整重現、非侵入承傷拆解、`--ab` 配對 A/B、`--qte-key-p` 逐鍵模型；基準見 `docs/BALANCE_BASELINE_V0714.md`、`docs/BALANCE_ARMOR_QTE_V0715.md` 與 `docs/QA10_RELIABILITY.md`）。

---

## 下一步開發待辦（依主人排定順序）
1. **選擇卡／情境探索推廣**：旅館情境探索主人玩過確認節奏後，再逐步推進其他城市地點加深（長度不少於旅館）。
2. **天賦與技能第一階段＋輔助道具** → 模擬各配點單人／多人表現給主人看（優勢／劣勢等穩定後再做）。
3. **地下研究所後半＋Boss（雷摩斯・凱德中士）＋真結局**（先與主人討論確認細節，LV 加 `boss:1`）。
4. **第 12 天空襲終局**（`goliath.mp3`／`goliath_loop.mp3` 蓋過所有背景音樂，重寫 `FIRE_END`）。
5. **三陣營未完內容**：梟首（據點先問主人）、零號病例兩階段、作戰指揮官與月台三方戰、劫匪精英；港口運柴油到電廠路線；市電恢復後夜間遭遇；碎片商店骨架、委託、初始資金（掉錢先問主人）。

## 已知擱置或待觀察事項（主人已定案暫緩，勿自行改動）
- **QA 三項既有暫緩（`todo`）**：環境相容 9 組（等地圖重做一併處理）、舊「恐懼完全不顯示數字」測試（現已定案紀錄顯示壓力實際增減 `±N`）、音效對應表缺口（之後慢慢補齊）。
- **偶發紀錄備查**：
  - CI `tests/qte-browser.cjs` 偶爾在 Q13a 結束清理戰鬥（連點普攻 60 下）時因連續未命中逾時，重跑即過。
  - 早期雙人醫院 OE11 戰鬥偶發一次 `reading 'w'` 未重現（看到時記 `e.stack`）。
- **待主人實機確認**：網站版 Google 帳號登入（手機、電腦各按一次）與 Android 實機體驗；合成音（`ng`、`fumble`、`miss`）與強光 `click` 等主人試聽後再調。
