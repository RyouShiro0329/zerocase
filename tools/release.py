#!/usr/bin/env python3
"""零號病例：升版工具（所有 AI 共用）
用法（在倉庫根目錄）：python3 tools/release.py patch|minor|major
  patch：修正、數值、文字　minor：新系統、新內容　major：存檔不相容、整體架構改變
會做的事：
  1. 更新唯一版本來源 src/version.json（版本照等級加一、Build 加一、時間寫現在 Asia/Taipei）
  2. 呼叫 node tools/build_assets.cjs 核對字型／素材雜湊，並由 src/ 重建根目錄 index.html
  3. 印出新版本、Build、時間和 index.html 的 SHA-256（回報、更新說明用這個）
  4. 呼叫 node tools/handoff-sync.cjs 同步 docs/HANDOFF.md（目前版本、配號、結案搬移；主人 2026-12-07 定案）
不會做的事：不寫 CHANGELOG、不動劇情或規則。下一次跑 node tools/build.cjs 仍保持此新版本，不會倒退。"""
import sys, json, hashlib, datetime, pathlib, subprocess

lvl = sys.argv[1] if len(sys.argv) > 1 else ''
assert lvl in ('patch', 'minor', 'major'), __doc__
root = pathlib.Path(__file__).resolve().parent.parent
ver_path = root / 'src' / 'version.json'
assert ver_path.is_file(), '找不到 src/version.json'

old = json.loads(ver_path.read_text(encoding='utf-8'))
a = [int(x) for x in old['v'].split('.')]
v = {'patch': [a[0], a[1], a[2] + 1], 'minor': [a[0], a[1] + 1, 0], 'major': [a[0] + 1, 0, 0]}[lvl]
now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).replace(microsecond=0).isoformat()
new = {'v': '.'.join(map(str, v)), 'b': old['b'] + 1, 't': now}
ver_path.write_text(json.dumps(new, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

subprocess.run(['node', str(root / 'tools' / 'build_assets.cjs')], cwd=root, check=True)
subprocess.run(['node', str(root / 'tools' / 'build.cjs'), '--check'], cwd=root, check=True)
subprocess.run(['node', str(root / 'tools' / 'handoff-sync.cjs')], cwd=root, check=True)

font = hashlib.sha256((root / 'fonts' / 'tw-kai-game.woff2').read_bytes()).hexdigest()[:8]
index_sha = hashlib.sha256((root / 'index.html').read_bytes()).hexdigest()
print(f"v{old['v']}／Build {old['b']} → v{new['v']}／Build {new['b']}　{now}（Asia/Taipei）")
print('字型 ?v=', font)
print('index.html SHA-256', index_sha)
