# -*- coding: utf-8 -*-
"""构建 Windows 安装包：csc 编译 WebView2 宿主 + 自编译安装器（内嵌 payload）。"""
import shutil
import subprocess
import tempfile
import urllib.request
import zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
WORK = Path(tempfile.gettempdir()) / 'rsdg_pack'
BUILD = WORK / 'build'
OUT = Path.home() / 'Desktop' / '我要记点事' / 'Windows'
CSC = Path('C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe')
NUPKG_URL = 'https://www.nuget.org/api/v2/package/Microsoft.Web.WebView2/1.0.2903.40'
APP_ITEMS = ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'fonts', 'icons']
SDK_DLLS = ['Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll']
VERSION = '1.0.0'


def run(cmd):
    print('>', ' '.join(str(c) for c in cmd))
    subprocess.run([str(c) for c in cmd], check=True)


def ensure_sdk():
    if all((WORK / n).exists() for n in SDK_DLLS):
        return
    pkg = WORK / 'webview2.nupkg'
    if not pkg.exists():
        urllib.request.urlretrieve(NUPKG_URL, pkg)
    with zipfile.ZipFile(pkg) as z:
        for n in z.namelist():
            base = n.split('/')[-1]
            if base in SDK_DLLS and (n.startswith('lib/net462/') or n.startswith('runtimes/win-x64/native/')):
                (WORK / base).write_bytes(z.read(n))


def make_icon():
    from PIL import Image
    src = Image.open(REPO / 'icons' / 'icon-512.png').convert('RGBA')
    sizes = [256, 128, 64, 48, 32, 16]
    imgs = [src.resize((s, s), Image.LANCZOS) for s in sizes]
    ico = WORK / 'app.ico'
    imgs[0].save(ico, format='ICO', sizes=[(s, s) for s in sizes], append_images=imgs[1:])
    return ico


def copy_app():
    app = BUILD / 'app'
    if app.exists():
        shutil.rmtree(app)
    app.mkdir()
    for item in APP_ITEMS:
        s = REPO / item
        d = app / item
        if s.is_dir():
            shutil.copytree(s, d)
        else:
            shutil.copy2(s, d)


def compile_host(ico):
    BUILD.mkdir(parents=True, exist_ok=True)
    exe = BUILD / '我要记点事.exe'
    run([CSC, '/nologo', '/target:winexe', '/platform:x64',
         '/win32icon:' + str(ico),
         '/win32manifest:' + str(REPO / 'packaging' / 'win' / 'app.manifest'),
         '/out:' + str(exe),
         '/r:' + str(WORK / 'Microsoft.Web.WebView2.Core.dll'),
         '/r:' + str(WORK / 'Microsoft.Web.WebView2.WinForms.dll'),
         '/r:System.dll', '/r:System.Core.dll', '/r:System.Drawing.dll', '/r:System.Windows.Forms.dll',
         REPO / 'packaging' / 'win' / 'host.cs'])
    for n in SDK_DLLS:
        shutil.copy2(WORK / n, BUILD / n)
    copy_app()
    return exe


def compile_uninstall(ico):
    exe = BUILD / 'uninstall.exe'
    run([CSC, '/nologo', '/target:winexe', '/platform:x64',
         '/win32icon:' + str(ico), '/out:' + str(exe),
         '/r:System.dll', '/r:System.Windows.Forms.dll',
         REPO / 'packaging' / 'win' / 'uninstall.cs'])
    return exe


def make_payload():
    payload = WORK / 'payload.zip'
    with zipfile.ZipFile(payload, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in sorted(BUILD.rglob('*')):
            if f.is_file():
                z.write(f, f.relative_to(BUILD).as_posix())
    return payload


def compile_setup(ico, payload):
    OUT.mkdir(parents=True, exist_ok=True)
    boot = WORK / 'webview2bootstrapper.exe'
    if not boot.exists():
        urllib.request.urlretrieve('https://go.microsoft.com/fwlink/p/?LinkId=2124703', boot)
    out = OUT / ('我要记点事-Setup-' + VERSION + '.exe')
    run([CSC, '/nologo', '/target:winexe', '/platform:x64',
         '/win32icon:' + str(ico), '/out:' + str(out),
         '/r:System.dll', '/r:System.Core.dll', '/r:System.Windows.Forms.dll',
         '/r:System.IO.Compression.dll', '/r:System.IO.Compression.FileSystem.dll',
         '/resource:' + str(payload) + ',payload.zip',
         '/resource:' + str(boot) + ',bootstrapper.exe',
         REPO / 'packaging' / 'win' / 'setup.cs'])
    return out


def main():
    WORK.mkdir(parents=True, exist_ok=True)
    ensure_sdk()
    ico = make_icon()
    compile_host(ico)
    compile_uninstall(ico)
    payload = make_payload()
    out = compile_setup(ico, payload)
    print('OK ->', out)


if __name__ == '__main__':
    main()