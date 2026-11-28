#!/usr/bin/env python3
"""重做正楷字型子集 fonts/tw-kai-game.woff2，並更新 fonts/coverage.txt（Claude 2026-11-16；src/ 支援 2026-11-29）。

什麼時候要跑：遊戲文字加了新字，tests/guard.test.cjs 的「遊戲文字沒有缺字」失敗時。
缺字會讓那幾個字改用手機內建字型，大小、粗細和旁邊的字不一樣。

用法（在倉庫根目錄）：
  pip install fonttools brotli
  python3 tools/make_font_subset.py [原始字型路徑]
原始字型 TW-Kai-98_1.ttf（全字庫正楷體，約 47 MB，不放進倉庫）；沒給路徑就從下面的網址下載到 /tmp。
收錄的字＝舊子集的字 ＋ src/ 所有原始檔（與外殼）裡的非 ASCII 字元（舊的字不會被拿掉）。
若完全沒有新增字元，預設直接跳過不重寫字型檔（避免無謂變動雜湊）；更新字型後自動執行 node tools/build_assets.cjs 同步雜湊與 index.html。
"""
import sys, os, re, json, subprocess, urllib.request
from fontTools.ttLib import TTFont
from fontTools import subset

URL = ('https://raw.githubusercontent.com/yuleshow/chinese-fonts/master/'
       '%E8%87%BA%E7%81%A3%E6%95%99%E8%82%B2%E9%83%A8%E5%AD%97%E9%AB%94/'
       '%E5%85%A8%E5%AD%97%E5%BA%AB/TW-Kai-98_1.ttf')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KAI = os.path.join(ROOT, 'fonts', 'tw-kai-game.woff2')
LATIN = os.path.join(ROOT, 'fonts', 'source-serif-4-latin.woff2')
COV = os.path.join(ROOT, 'fonts', 'coverage.txt')
SRC_MF = os.path.join(ROOT, 'src', 'manifest.json')


def collect_source_text():
    if os.path.isfile(SRC_MF):
        mf = json.load(open(SRC_MF, encoding='utf-8'))
        head = open(os.path.join(ROOT, 'src', mf['head']), encoding='utf-8').read()
        js = ''.join(open(os.path.join(ROOT, 'src', r), encoding='utf-8').read() for r in mf['scripts'])
        return head, js
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    m = re.search(r'<script>([\s\S]*?)</script>', html)
    return html[:m.start()] if m else html, m.group(1) if m else ''


def strip_comments(js):
    s = re.sub(r'/\*[\s\S]*?\*/', '', js)
    return '\n'.join(l for l in s.splitlines() if not re.match(r'^\s*//', l))


args = [a for a in sys.argv[1:] if a != '--force']
force = '--force' in sys.argv[1:]
head_text, js_text = collect_source_text()
visible = re.sub(r'<!--[\s\S]*?-->|/\*[\s\S]*?\*/', '', head_text) + '\n' + strip_comments(js_text)
visible_chars = {ord(c) for c in visible if ord(c) > 0x7F and not c.isspace()}
if os.path.isfile(COV) and not force:
    cov = {ord(c) for c in ''.join(open(COV, encoding='utf-8').read().splitlines()[1:])}
    if visible_chars.issubset(cov):
        print(f'沒有新增缺字（既有 coverage.txt {len(cov)} 字已完整涵蓋），略過重建字型。')
        sys.exit(0)

old = set(TTFont(KAI).getBestCmap()) if os.path.exists(KAI) else set()
lat = set(TTFont(LATIN).getBestCmap()) if os.path.exists(LATIN) else set()
chars = {ord(c) for c in (head_text + js_text) if ord(c) > 0x7F}

src = args[0] if args else '/tmp/TW-Kai-98_1.ttf'
if not os.path.exists(src):
    print('下載原始字型……'); urllib.request.urlretrieve(URL, src)
orig = TTFont(src)
assert any(r.nameID == 5 and 'Version 103.1' in r.toUnicode() for r in orig['name'].names), '原始字型版本不是 103.1，請確認來源'
ocmap = orig.getBestCmap()
need = old | chars
missing = sorted(c for c in need if c not in ocmap and c not in lat)

opt = subset.Options()
opt.flavor = 'woff2'; opt.layout_features = ['*']; opt.name_IDs = ['*']; opt.name_languages = ['*']
opt.notdef_outline = True; opt.glyph_names = False; opt.hinting = True
f = TTFont(src); s = subset.Subsetter(opt); s.populate(unicodes=[c for c in need if c in ocmap]); s.subset(f)
f.flavor = 'woff2'; f.save(KAI)

kai = set(TTFont(KAI).getBestCmap())
open(COV, 'w', encoding='utf-8').write(
    '# 遊戲字型收錄的字（tw-kai-game.woff2 ＋ source-serif-4-latin.woff2）。由 tools/make_font_subset.py 產生，不要手改。\n'
    + ''.join(chr(c) for c in sorted(kai | lat) if c > 0x7F) + '\n')
print(f'子集 {len(kai)} 字（原本 {len(old)}），檔案 {os.path.getsize(KAI)} bytes')
if missing: print('原始字型也沒有的字（會用裝置字型顯示）：', ''.join(chr(c) for c in missing))
if os.path.isfile(os.path.join(ROOT, 'tools', 'build_assets.cjs')):
    subprocess.run(['node', os.path.join(ROOT, 'tools', 'build_assets.cjs')], cwd=ROOT, check=True)
