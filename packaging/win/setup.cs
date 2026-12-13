using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Win32;

namespace RsdgSetup
{
    static class Setup
    {
        const string AppName = "我要记点事";
        const string Version = "1.0.0";
        const string UninstallKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\{B7E3D2A4-5C19-4F6E-9A83-2D4C7E5F10AA}";

        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            try
            {
                string appDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "Programs", AppName);
                Directory.CreateDirectory(appDir);
                ExtractPayload(appDir);
                EnsureWebView2();
                string exe = Path.Combine(appDir, AppName + ".exe");
                Shortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), AppName + ".lnk"), exe, appDir);
                string group = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), AppName);
                Directory.CreateDirectory(group);
                Shortcut(Path.Combine(group, AppName + ".lnk"), exe, appDir);
                Shortcut(Path.Combine(group, "卸载 " + AppName + ".lnk"), Path.Combine(appDir, "uninstall.exe"), appDir);
                using (var k = Registry.CurrentUser.CreateSubKey(UninstallKey))
                {
                    k.SetValue("DisplayName", AppName);
                    k.SetValue("DisplayVersion", Version);
                    k.SetValue("Publisher", "个人作品");
                    k.SetValue("DisplayIcon", exe);
                    k.SetValue("InstallLocation", appDir);
                    k.SetValue("UninstallString", "\"" + Path.Combine(appDir, "uninstall.exe") + "\"");
                    k.SetValue("NoModify", 1);
                    k.SetValue("NoRepair", 1);
                }
                var ask = MessageBox.Show("安装完成。\n\n是否立即运行 " + AppName + "？", AppName + " 安装",
                    MessageBoxButtons.YesNo, MessageBoxIcon.Information);
                if (ask == DialogResult.Yes) Process.Start(new ProcessStartInfo(exe) { UseShellExecute = true });
            }
            catch (Exception ex)
            {
                MessageBox.Show("安装失败：" + ex.Message, AppName + " 安装", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        static void ExtractPayload(string appDir)
        {
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"))
            using (var z = new ZipArchive(s, ZipArchiveMode.Read))
            {
                foreach (var e in z.Entries)
                {
                    string dest = Path.Combine(appDir, e.FullName.Replace('/', Path.DirectorySeparatorChar));
                    if (string.IsNullOrEmpty(e.Name))
                    {
                        Directory.CreateDirectory(dest);
                        continue;
                    }
                    Directory.CreateDirectory(Path.GetDirectoryName(dest));
                    e.ExtractToFile(dest, true);
                }
            }
        }

        static void EnsureWebView2()
        {
            if (!WebView2Missing()) return;
            string boot = Path.Combine(Path.GetTempPath(), "rsdg_webview2boot.exe");
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("bootstrapper.exe"))
            using (var f = File.Create(boot))
                s.CopyTo(f);
            var p = Process.Start(new ProcessStartInfo(boot, "/silent /install") { UseShellExecute = true });
            p.WaitForExit();
        }

        static bool WebView2Missing()
        {
            string[] roots = {
                @"SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
                @"SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
            };
            foreach (var r in roots)
            {
                using (var k = Registry.LocalMachine.OpenSubKey(r))
                {
                    var pv = k == null ? null : k.GetValue("pv") as string;
                    if (!string.IsNullOrEmpty(pv) && pv != "0.0.0.0") return false;
                }
            }
            return true;
        }

        static void Shortcut(string lnkPath, string target, string workDir)
        {
            Type t = Type.GetTypeFromProgID("WScript.Shell");
            object shell = Activator.CreateInstance(t);
            object lnk = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { lnkPath });
            Type lt = lnk.GetType();
            lt.InvokeMember("TargetPath", BindingFlags.SetProperty, null, lnk, new object[] { target });
            lt.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, lnk, new object[] { workDir });
            lt.InvokeMember("IconLocation", BindingFlags.SetProperty, null, lnk, new object[] { target + ",0" });
            lt.InvokeMember("Save", BindingFlags.InvokeMethod, null, lnk, null);
        }
    }
}