using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
using Microsoft.Win32;

namespace RsdgUninstall
{
    static class Uninstall
    {
        const string AppName = "我要记点事";
        const string UninstallKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\{B7E3D2A4-5C19-4F6E-9A83-2D4C7E5F10AA}";

        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            string appDir = Path.GetDirectoryName(Application.ExecutablePath);
            var ask = MessageBox.Show("确定卸载 " + AppName + "？\n\n应用内数据保留在本机用户目录，不会被删除。",
                AppName + " 卸载", MessageBoxButtons.YesNo, MessageBoxIcon.Question);
            if (ask != DialogResult.Yes) return;
            try
            {
                Registry.CurrentUser.DeleteSubKeyTree(UninstallKey, false);
                string desktop = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), AppName + ".lnk");
                if (File.Exists(desktop)) File.Delete(desktop);
                string group = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), AppName);
                if (Directory.Exists(group)) Directory.Delete(group, true);
                Process.Start(new ProcessStartInfo("cmd.exe",
                    "/c ping -n 2 127.0.0.1 >nul & rmdir /s /q \"" + appDir + "\"")
                { UseShellExecute = false, CreateNoWindow = true });
            }
            catch (Exception ex)
            {
                MessageBox.Show("卸载失败：" + ex.Message, AppName + " 卸载", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }
}