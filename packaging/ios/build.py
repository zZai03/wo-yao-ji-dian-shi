# -*- coding: utf-8 -*-
"""组装 iOS 可构建工程（Capacitor 6 模板 + 本应用资源 + 自绘图标）。
Windows 上只能产出工程源码；签名 IPA 必须在 macOS + Xcode 完成（见产物内 README）。"""
import io
import json
import plistlib
import shutil
import subprocess
import sys
import tarfile
import urllib.request
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import icon_art

REPO = Path(__file__).resolve().parents[2]
WORK = Path.home() / 'AppData' / 'Local' / 'Temp' / 'rsdg_pack'
TEMPLATE = WORK / 'ios_template'
OUT = Path.home() / 'Desktop' / '我要记点事' / 'iOS'
CLI_TGZ = WORK / 'capcli.tgz'
CLI_URL = 'https://registry.npmjs.org/@capacitor/cli/-/cli-6.2.1.tgz'
APP_ITEMS = ['index.html', 'manifest.webmanifest', 'sw.js', 'version.json', 'css', 'js', 'fonts', 'icons', 'img']
BUNDLE_ID = 'com.rsdg.wyjdsh'
APP_NAME = '我要记点事'


def ensure_template():
    if (TEMPLATE / 'App' / 'Podfile').exists():
        return
    if not CLI_TGZ.exists():
        print('download', CLI_URL)
        urllib.request.urlretrieve(CLI_URL, CLI_TGZ)
    with tarfile.open(CLI_TGZ, 'r:gz') as t:
        inner = t.extractfile('package/assets/ios-pods-template.tar.gz').read()
    with tarfile.open(fileobj=io.BytesIO(inner), mode='r:gz') as t:
        t.extractall(TEMPLATE)
    if not (TEMPLATE / 'App' / 'Podfile').exists():
        raise SystemExit('模板解压失败：缺少 App/Podfile')


def copy_tree():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    shutil.copytree(TEMPLATE / 'App', OUT / 'App')
    shutil.copy2(TEMPLATE / '.gitignore', OUT / '.gitignore')


def patch_plist():
    p = OUT / 'App' / 'App' / 'Info.plist'
    with open(p, 'rb') as f:
        d = plistlib.load(f)
    d['CFBundleDisplayName'] = APP_NAME
    d['CFBundleName'] = APP_NAME
    d['UISupportedInterfaceOrientations'] = ['UIInterfaceOrientationPortrait']
    d['UISupportedInterfaceOrientations~ipad'] = ['UIInterfaceOrientationPortrait']
    d['UIRequiresFullScreen'] = True
    d['ITSAppUsesNonExemptEncryption'] = False
    with open(p, 'wb') as f:
        plistlib.dump(d, f)


def patch_pbxproj():
    p = OUT / 'App' / 'App.xcodeproj' / 'project.pbxproj'
    s = p.read_text(encoding='utf-8')
    s = s.replace('com.getcapacitor.App', BUNDLE_ID)
    s = s.replace('MARKETING_VERSION = 1.0;', 'MARKETING_VERSION = 1.0.0;')
    p.write_text(s, encoding='utf-8')


def make_icons():
    icon = icon_art.draw_icon(full_bleed=True, content_scale=0.86)
    icon_art.save(icon, 1024, OUT / 'App' / 'App' / 'Assets.xcassets' / 'AppIcon.appiconset' / 'AppIcon-512@2x.png')
    splash_dir = OUT / 'App' / 'App' / 'Assets.xcassets' / 'Splash.imageset'
    n = 2732
    img = Image.new('RGBA', (n, n), icon_art.PAPER)
    cl = icon_art.content_layer(n / 1024 * 0.55)
    img.alpha_composite(cl, ((n - cl.width) // 2, (n - cl.height) // 2))
    for name in ('splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'):
        img.save(splash_dir / name)


def copy_web():
    for target in (OUT / 'www', OUT / 'App' / 'App' / 'public'):
        target.mkdir(parents=True, exist_ok=True)
        for item in APP_ITEMS:
            src = REPO / item
            dst = target / item
            if src.is_dir():
                shutil.copytree(src, dst, dirs_exist_ok=True)
            else:
                shutil.copy2(src, dst)


def write_config():
    (OUT / 'capacitor.config.json').write_text(json.dumps({
        'appId': BUNDLE_ID,
        'appName': APP_NAME,
        'webDir': 'www',
        'bundledWebRuntime': False,
        'ios': {'contentInset': 'never'}
    }, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (OUT / 'package.json').write_text(json.dumps({
        'name': 'wyjdsh',
        'version': '1.0.0',
        'private': True,
        'dependencies': {
            '@capacitor/core': '^6.2.1',
            '@capacitor/ios': '^6.2.1'
        },
        'devDependencies': {
            '@capacitor/cli': '^6.2.1'
        }
    }, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


README = """# 我要记点事 · iOS 工程说明

本目录是 **可直接用 Xcode 打开构建的完整工程**（Capacitor 6 外壳 + 应用全部网页资源 + 自绘图标）。
应用本体与 Windows / 浏览器版完全同源：`www/` 与 `App/App/public/` 内容一致。

## 为什么这里没有 .ipa

iOS 的安装包（.ipa）必须经 Apple 签名，签名只能在 **macOS + Xcode** 上完成，
Windows 无法产出可安装的 IPA。因此交付物为工程源码 + 本说明；
在 Mac 上按下面步骤即可得到装进 iPhone 的应用。

## 在 Mac 上构建（约 10 分钟）

准备：macOS + Xcode 15+、Node 18+、CocoaPods（`sudo gem install cocoapods`）、
免费 Apple ID 即可真机调试（7 天有效期）；上架 / TestFlight 需付费开发者账号。

```bash
cd iOS
npm install
npx cap sync ios          # 把 www/ 同步进 App/App/public 并安装 pods 依赖声明
cd App
pod install
open App.xcworkspace      # 必须打开 .xcworkspace 而不是 .xcodeproj
```

Xcode 中：
1. 选中 App target → Signing & Capabilities → Team 选你的 Apple ID；
   Bundle Identifier 已设为 `com.rsdg.wyjdsh`（如冲突可改后缀）。
2. 顶部选你的 iPhone（或模拟器）→ Run，即安装到手机。
3. 需要分发包时：Product → Archive → Distribute App → 按向导导出 .ipa。

## 已完成的本地化配置

- 应用名：我要记点事（Info.plist CFBundleDisplayName）
- 仅竖屏；iPad 要求全屏（UIRequiresFullScreen）
- 图标：1024×1024 自绘图标（与 Windows / PWA 同一设计）
- 启动图：2732×2732 米纸底 + 居中笔记图形
- ITSAppUsesNonExemptEncryption = false（免出口合规问卷）
- 部署目标 iOS 13+（Capacitor 6 默认）

## 数据与迁移

- iOS 端数据存于应用沙盒（WKWebView 本地存储），与浏览器 / Windows 端互不相通。
- 迁移：旧端主页「备份 → 导出」json → 本端「备份 → 导入」。
- 卸载应用会一并删除沙盒数据，请先导出备份。

## 不想用 Mac 的替代方案

把项目用任意 https 静态托管（或本机 `python -m http.server` 配 https 反代）后，
iPhone Safari 打开 → 分享 → 「添加到主屏幕」，即得以假乱真的 PWA 应用图标与全屏体验；
功能与本工程一致（本工程本质也是同一套网页资源）。
"""


def main():
    ensure_template()
    copy_tree()
    patch_plist()
    patch_pbxproj()
    make_icons()
    copy_web()
    write_config()
    (OUT / 'README.md').write_text(README, encoding='utf-8')
    print('OK ->', OUT)


if __name__ == '__main__':
    main()