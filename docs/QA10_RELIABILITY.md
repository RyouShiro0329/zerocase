# QA-10 模擬器可信度查證、修正與結案說明

- **對應方案**：[docs/QA10_RELIABILITY_PLAN.md](QA10_RELIABILITY_PLAN.md)（階段 A＋B＋C 全數完成）
- **查證與執行基準**：`v0.71.5／Build 152`（`main` `196d2f2`，`index.html` SHA-256 `ada25b5d1a0879ee860722edf156ff09190b13b39b98e6422789808af4f0e395`）
- **正式遊戲零變更保證**：`src/`、`index.html`、`sw.js`、`assets-manifest.json`、`tests/guard.test.cjs` 及既有基準 [docs/BALANCE_BASELINE_V0714.md](BALANCE_BASELINE_V0714.md) 皆逐位元未改，遊戲不升版；[tests/combat-characterization.test.cjs](../tests/combat-characterization.test.cjs) 六組固定種子軌跡雜湊 100% 不變。

---

## 一、GPT 複核 10 項問題查證與處置結果

| # | 問題摘要 | 查證結論 | 修正方式與落點 | 對既有 2,000 局基準的影響 |
|---|---|---|---|---|
| 1 | 死亡率、信賴區間與平均步數使用不同分母 | **成立（已修）** | [deep-sim.cjs](../tests/helpers/deep-sim.cjs) `aggregate` 升級為 `schema: 3`，明確拆分 `counts: { attempted, valid, invalid }`；所有比率、平均步數與 95% Wilson 區間統一只以 `valid` 為分母；`valid === 0` 時全數回傳 `null` | **無影響**（2,000 局卡死 0、錯誤 0，兩分母相等） |
| 2 | 終局分類過寬（`goal-reached` 與負面結局被算進勝利） | **成立（已修）** | 互斥終局固定為 `arena-victory`、`evacuated`、`death`、`ending:<id>`、`goal-reached`、`action-cap`、`stuck`、`error`、`unknown`；僅 `arena-victory` 與正式正面通關結局（`END[id].final && !END[id].bad`）計入 `victoryOrClearRate`；未識別結果標 `unknown` 並強制整批 `FAIL` | **無影響**（重核確認單人夜班保全唯一非死亡局為 **seed 51**：第 5 天 111 步於 `Z3b` 達成正式撤離結局 `ending:END_evac`） |
| 3 | 固定遭遇戰靠 `!G.fight`＋`evacWounds` 推測勝負 | **成立（已修）** | 在 VM 載入後包裝正式引擎 `endFight`、`finishEvacuation`、`gameOver`、`fireEnding`、`ending`，直接讀取實際收尾路徑；未經正式收尾函式即脫離戰鬥者一律標為 `unknown` 並判 `FAIL` | **無影響**（新舊判定在既有遭遇戰完全一致） |
| 4 | 重現指令缺參數且 `{n:2,types:['infected']}` 會退化成 1 隻 | **成立（已修）** | [balance.cjs](../tests/balance.cjs) 每批輸出 `repro-config.json`、每局寫入完整 `config` 與 `provenance`（工具 commit、未提交狀態、成品 SHA-256、Node 版本、策略版本）；新增 `--config` 入口，重現不再拼接命令列字串；衝突或未知參數直接報錯 | **無影響**（既有基準使用 `--foes infected,infected` 執行，實為 2 隻） |
| 5 | `saveSeeds:'fail'` 時一般失敗局無軌跡 | **成立（已修）** | `simulate` 內建固定 40 步環形緩衝（`TRACE_RING_MAX = 40`），`includeTrace: false` 下只要該局狀態非 `PASS`，自動輸出最後 40 步軌跡（超過 40 步標示 `traceTruncated: true`） | **無影響**（既有基準無失敗局） |
| 6 | 策略讀取 `G.alarm` 屬作弊 | **不成立** | 畫面頂列 `#mids`（[src/ui.js](../src/ui.js)）隨時顯示「警戒 N／10」 | 無 |
| 7 | 策略讀取 `f.charge`、敵人血量等可見性待確認 | **已盤點結案** | 完成逐欄核對表並收錄於 [docs/QA_SYSTEM.md](QA_SYSTEM.md)「策略資訊可見性清單」 | 低 |
| 8 | 小隊超過 8 人被 `.slice(0,8)` 悄悄截斷 | **成立（已修）** | `normalizeBuilds` 對空隊伍、超過 8 人、重複 `pid`、未知角色／天賦／技能／配裝直接拋錯拒絕，並補齊 1～8 人逐規模冒煙測試 | 無 |
| 9 | VM 編譯快取以「路徑＋大小＋mtime」為鍵 | **成立（已修）** | [game-vm.cjs](../tests/helpers/game-vm.cjs) 改以檔案內容 SHA-256 雜湊為快取鍵，並新增相同大小＋相同修改時間但內容變更的反向測試 | 無 |
| 10 | 資料驗證與靜態相依工具覆蓋限制 | **已補邊界說明** | 於 [docs/QA_SYSTEM.md](QA_SYSTEM.md) 明確記錄 `data-schema.test.cjs` 與 `tools/audit_deps.cjs` 的靜態掃描邊界 | 無 |

---

## 二、針對防具與 QTE 平衡研究補強的 4 項核心能力

1. **非侵入式承傷與防具耗損拆解（`metrics.telemetry`）**：
   - 在 VM 內包裝 `foeDmg`、`hurt`、`hurtP`、`wearHit`，不改動遊戲任何一行程式碼與亂數呼叫順序。
   - 分開記錄：`rawFoeDamage`（原始敵傷骰總和）、`combatHpLost`（戰鬥實際扣減生命，不含溢傷與護盾）、`combatOverkill`（致死打穿 0 以下的溢傷）、`shieldAbsorbed`（妲爾箱中靈護盾吸收量）、`envDamage／envHpLost`（飢渴、廢氣、氯氣與意外等 `hurtP` 傷害）及 `armorWearHits／armorBroken`（有耐久防具受擊耗損與破損次數）。
   - 恆等式驗證：`combatHpLost + combatOverkill === damageTaken`（引擎 `p.taken`）。
2. **配對 A/B 實驗器與 `lockGear` 防具鎖定**：
   - 新增 `--ab <A設定.json> <B設定.json> [--suite presets|squads]`，同一批種子分別執行 A、B 兩組，輸出雙方有效率、有效種子交集、勝負交叉表、逐種子差值（`actualHpLost`、`mitigatedHp`、`victoryOrClearRate`、`woundsTotal`、`rounds`）與 2,000 次配對 bootstrap 95% 信賴區間。
   - 新增 `lockGear`（CLI `--lock-gear true`）：初始配裝穿妥後即鎖定防具穿脫，防止無防具對照組在探索中撿到防具自動穿上。
3. **QTE 逐鍵成功率模型（`--qte-key-p`）**：
   - 保留正式 `qte()` 依難度決定按鍵格數（普通／困難 3～4 格、真實 4～6 格），僅替換 `qteLocal`（並自動回應離線多人隊友的 `E('q') → qteAns`），每格以成功率 $p$ 獨立判定，整串成功率為 $p^n$。
   - 舊 `--reaction` 保留為歷史整場固定成功率模式，並禁止與 `--qte-key-p` 同時指定。
4. **`runSuite` 支援 `--mode arena`**：
   - 現有 8 角色（`presets`）與 1～3 人小隊（`squads`）可直接一鍵跑固定遭遇戰並輸出專屬遭遇戰報表。

---

## 三、已知限制與判讀注意事項

1. **機器策略定位**：`baseline／tactical／conservative` 皆為可重現的固定規則機器策略，不具人類玩家的路線記憶與解謎判斷，所有數據僅供**跨角色、跨防具、跨參數的配對相對比較與回歸檢測**，不等同真人玩家實際死亡率或通關率。
2. **補血消耗品與存活回合對累計失血的交互作用**：自帶多個醫療包的角色（如急診護理師）穿上防具後，若因減傷而多撐數回合並成功使用醫療包補血，整場累計的 `actualHpLost`（總失血量）可能反而高於「沒穿防具、還沒來得及補血就被打死」的對照組。因此判讀防具價值時，**必須同時看「勝率差（`victoryOrClearRate`）」、「存活回合數」與「實際少扣血（`mitigatedHp`）」**。
3. **真實難度隱藏資訊近似**：真實難度（`diff: 'real'`）畫面隱藏檢定 DC 數字，目前戰術策略仍讀取選項 `c.d` 作風險權重近似；感染進度條在畫面上為連續寬度條與 40 門檻警示，策略使用 `inf >= 38` 作近似觸發點。
4. **靜態檢查工具邊界**：`tests/data-schema.test.cjs` 與 `tools/audit_deps.cjs` 不涵蓋執行期動態閉包內部臨時組裝的字串鍵名與深層別名控制流推論，該部分仍由動態模擬與瀏覽器回歸測試把關。

---

## 四、可重現指令清單

```bash
# 1. 聚焦測試（含 GPT 5 組反向統計、3 組 --config 往返重現、承傷對帳、1～8 人小隊冒煙）
node --test tests/qa10-reliability.test.cjs tests/combat-characterization.test.cjs tests/balance-sim.test.cjs

# 2. 開發冒煙（8 角色 × 10 組配對種子＝160 局）
node tests/balance.cjs --ab tests/fixtures/qa10/arena-no-armor.json tests/fixtures/qa10/arena-jacket.json --suite presets --count 10 --start 1 --out test-results/qa10-smoke-10

# 3. 正式防具配對 A/B：8 角色 × 固定遭遇戰 × 200 組配對種子（無防具 vs 皮外套，3,200 局）
node tests/balance.cjs --ab tests/fixtures/qa10/arena-no-armor.json tests/fixtures/qa10/arena-jacket.json --suite presets --count 200 --start 1 --out test-results/qa10-c-ab-jacket

# 4. 進階防具與耐久耗損對照：麥琪 × 200 組配對種子（無防具 vs 防爆背心＋安全帽，400 局）
node tests/balance.cjs --ab tests/fixtures/qa10/arena-no-armor.json tests/fixtures/qa10/arena-heavy-armor.json --count 200 --start 1 --out test-results/qa10-c-ab-heavy

# 5. QTE 逐鍵成功率敏感度分析（p＝0.85／0.92／0.97，8 角色 × 50 種子＝1,200 局）
for P in 0.85 0.92 0.97; do
  node tests/balance.cjs --suite presets --mode arena --lv A --foes infected,infected --policy tactical --qte-key-p "$P" --lock-gear true --count 50 --start 1 --out "test-results/qa10-c-qte-${P/./}"
done

# 6. QTE 真實難度按鍵數放大效應對照（normal 3～4 鍵 vs real 4～6 鍵，各 100 局＝200 局）
node tests/balance.cjs --preset maggie --mode arena --lv A --foes infected,predator --policy tactical --diff normal --qte-key-p 0.92 --lock-gear true --save-seeds fail --count 100 --start 1 --out test-results/qa10-c-qte-diff-normal
node tests/balance.cjs --preset maggie --mode arena --lv A --foes infected,predator --policy tactical --diff real --qte-key-p 0.92 --lock-gear true --save-seeds fail --count 100 --start 1 --out test-results/qa10-c-qte-diff-real

# 7. 單局精確重現（先確認 index.html SHA-256 相符）
node tests/balance.cjs --config test-results/qa10-c-ab-jacket/maggie/B/repro-config.json --start 1 --count 1 --out test-results/repro-check
```
