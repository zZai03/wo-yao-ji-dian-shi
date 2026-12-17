# -*- coding: utf-8 -*-
"""组装 Cloudflare Pages 发布目录 dist/ 并打成 cloudflare-pages.zip。

zip 解压后根目录即整站（上传到 Cloudflare Pages 的 Direct Upload 即生效，见 cloudflare/README.md）：
  index.html / manifest.webmanifest / sw.js / version.json / css / js / fonts / icons / img
  download/   下载中心（静态页 + releases.json + 二维码 + 当前版本安装包，取自仓库 download/）
  _worker.js  Pages Advanced Mode Worker（/api 云存档后端 + 静态资源透传），取自 cloudflare/_worker.js

安装包来源：Windows 安装包由 packaging/win/build.py 放进 download/，安卓 APK 由打包流程放进 download/，
本脚本只读取 download/releases.json 列出的文件，缺失时报错提示。"""
import json
import shutil
import zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
DIST = REPO / 'dist'
ZIP_PATH = REPO / 'cloudflare-pages.zip'
DESKTOP_OUT = Path.home() / 'Desktop' / '我要记点事' / 'Cloudflare'
APP_ITEMS = ['index.html', 'manifest.webmanifest', 'sw.js', 'version.json', 'css', 'js', 'fonts', 'icons', 'img']
DOWNLOAD_STATIC = ['index.html', 'page.css', 'page.js', 'releases.json', 'qr-iphone.png', 'qr-site.png',
                   '【我要记点事】开发提示词及文件.zip']


def release_binaries():
    data = json.loads((REPO / 'download' / 'releases.json').read_text(encoding='utf-8'))
    return [it['url'] for it in data['items']
            if isinstance(it.get('url'), str) and it['url'] and not it['url'].startswith('../')]


def main():
    bins = release_binaries()
    missing = [n for n in DOWNLOAD_STATIC + bins if not (REPO / 'download' / n).exists()]
    if missing:
        raise SystemExit('download/ 缺少文件：' + ', '.join(missing))

    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir(parents=True)
    for name in APP_ITEMS:
        src = REPO / name
        dst = DIST / name
        if src.is_dir():
            shutil.copytree(src, dst)
        else:
            shutil.copy2(src, dst)
    shutil.copy2(REPO / 'cloudflare' / '_worker.js', DIST / '_worker.js')

    dl = DIST / 'download'
    dl.mkdir(parents=True)
    for name in DOWNLOAD_STATIC + bins:
        shutil.copy2(REPO / 'download' / name, dl / name)

    if ZIP_PATH.exists():
        ZIP_PATH.unlink()
    with zipfile.ZipFile(ZIP_PATH, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in sorted(DIST.rglob('*')):
            if f.is_file():
                z.write(f, f.relative_to(DIST).as_posix())

    DESKTOP_OUT.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ZIP_PATH, DESKTOP_OUT / 'cloudflare-pages.zip')
    for name in ('README.md', 'schema.sql', 'migrate-1.5.0.sql'):
        shutil.copy2(REPO / 'cloudflare' / name, DESKTOP_OUT / name)
    print('OK ->', ZIP_PATH, '(%d 文件)' % sum(1 for f in DIST.rglob('*') if f.is_file()))
    print('OK ->', DESKTOP_OUT)


if __name__ == '__main__':
    main()
