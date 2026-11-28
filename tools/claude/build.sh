#!/bin/bash
# 相容入口：無參數時直接執行新共用建置器 node tools/build.cjs；
# 有傳入舊切檔資料夾參數時（供歷史 commit 還原驗證），維持原本串接與 cmp 比對行為。
set -euo pipefail
REPO=$(cd "$(dirname "$0")/../.." && pwd)
if [ $# -eq 0 ]; then
  exec node "$REPO/tools/build.cjs"
fi
WORKDIR=$1
cd "$WORKDIR"
{ cat head.html; echo '<script>'; grep -m1 '^const ZC_VER=' "$REPO/index.html"; cat items.js chars.js story.js story2.js story3.js story4.js engine_a.js engine_b.js engine_c.js engine_d.js qte.js net.js ui.js scr.js; echo '</script>'; } > zerocase.html
mkdir -p web
{ echo '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#060605"><meta name="mobile-web-app-capable" content="yes"></head><body>'; cat zerocase.html; echo '</body></html>'; } > web/index.html
cmp "$REPO/index.html" web/index.html
