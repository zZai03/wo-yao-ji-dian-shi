# -*- coding: utf-8 -*-
"""把《我要记点事-开发提示词.md》与完整项目源码打成开发包放进 download/。

压缩包名：【我要记点事】开发提示词及文件.zip
解压后结构：
  【我要记点事】开发提示词及文件/
    我要记点事-开发提示词.md   ← 桌面上的开发提示词（可用第一个参数覆盖路径）
    我要记点事修改网站版/      ← 本仓库源码（排除 .git / dist / 安装包 / 构建产物）
下载中心 download/index.html 提供下载入口：有 bug 或想加功能，解压后整包喂给 AI 自行修改。"""
import sys
import zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
PROMPT_DEFAULT = Path.home() / 'Desktop' / '我要记点事-开发提示词.md'
KIT_NAME = '【我要记点事】开发提示词及文件'
APP_NAME = '我要记点事修改网站版'
ZIP_PATH = REPO / 'download' / (KIT_NAME + '.zip')
EXCLUDE_DIRS = {'.git', 'dist', '__pycache__', 'node_modules'}
EXCLUDE_SUFFIXES = {'.exe', '.apk', '.zip', '.pyc'}
EXCLUDE_FILES = {'.我要记点事.qoder.site', '.gitignore'}


def iter_repo_files():
    for p in sorted(REPO.rglob('*')):
        if not p.is_file():
            continue
        rel = p.relative_to(REPO)
        if any(part in EXCLUDE_DIRS for part in rel.parts):
            continue
        if p.name in EXCLUDE_FILES or p.suffix.lower() in EXCLUDE_SUFFIXES:
            continue
        yield p, rel


def main():
    prompt = Path(sys.argv[1]) if len(sys.argv) > 1 else PROMPT_DEFAULT
    if not prompt.exists():
        raise SystemExit('缺少开发提示词：' + str(prompt))
    files = list(iter_repo_files())
    if ZIP_PATH.exists():
        ZIP_PATH.unlink()
    with zipfile.ZipFile(ZIP_PATH, 'w', zipfile.ZIP_DEFLATED) as z:
        z.write(prompt, KIT_NAME + '/我要记点事-开发提示词.md')
        for p, rel in files:
            z.write(p, KIT_NAME + '/' + APP_NAME + '/' + rel.as_posix())
    print('OK ->', ZIP_PATH, '(%d 文件, %d 字节)' % (len(files) + 1, ZIP_PATH.stat().st_size))


if __name__ == '__main__':
    main()
