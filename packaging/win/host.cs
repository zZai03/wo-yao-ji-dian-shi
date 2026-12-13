using System;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace RsdgHost
{
    static class Program
    {
        [DllImport("user32.dll")]
        static extern bool SetProcessDPIAware();

        [DllImport("user32.dll")]
        internal static extern int GetDpiForWindow(IntPtr h);

        [STAThread]
        static void Main()
        {
            SetProcessDPIAware();
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm());
        }
    }

    class MainForm : Form
    {
        readonly WebView2 web = new WebView2();

        public MainForm()
        {
            Text = "我要记点事";
            float scale = Program.GetDpiForWindow(Handle) / 96f;
            if (scale <= 0) scale = 1;
            var wa = Screen.FromHandle(Handle).WorkingArea;
            int wCss = Math.Min(480, (int)(wa.Width / scale) - 16);
            int hCss = Math.Min(1000, (int)(wa.Height / scale) - 16);
            ClientSize = new Size((int)Math.Round(wCss * scale), (int)Math.Round(hCss * scale));
            MinimumSize = new Size((int)Math.Round(380 * scale), (int)Math.Round(620 * scale));
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(233, 239, 237);
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            web.Dock = DockStyle.Fill;
            Controls.Add(web);
            Load += async delegate { await Init(); };
        }

        async Task Init()
        {
            try
            {
                // 加载托管站点：Service Worker 首次联网后缓存整个应用，断网照常使用；
                // 云存档与网页版走同一已验证通道（平台网关只允许同源 API）。
                string dataDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "我要记点事", "WebView2");
                Directory.CreateDirectory(dataDir);
                var env = await CoreWebView2Environment.CreateAsync(null, dataDir);
                await web.EnsureCoreWebView2Async(env);
                var c = web.CoreWebView2;
                c.Settings.AreDefaultContextMenusEnabled = false;
                c.Settings.AreDevToolsEnabled = false;
                c.Settings.IsStatusBarEnabled = false;
                c.NewWindowRequested += delegate(object s, CoreWebView2NewWindowRequestedEventArgs ev)
                {
                    ev.Handled = true;
                    try
                    {
                        System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(ev.Uri) { UseShellExecute = true });
                    }
                    catch { }
                };
                c.DownloadStarting += delegate(object s, CoreWebView2DownloadStartingEventArgs ev)
                {
                    using (var dlg = new SaveFileDialog())
                    {
                        dlg.Title = "保存文件";
                        dlg.FileName = Path.GetFileName(ev.ResultFilePath);
                        dlg.Filter = "所有文件|*.*";
                        if (dlg.ShowDialog(this) == DialogResult.OK)
                        {
                            ev.ResultFilePath = dlg.FileName;
                            ev.Handled = true;
                        }
                        else
                        {
                            ev.Cancel = true;
                        }
                    }
                };
                web.NavigationCompleted += delegate(object s, CoreWebView2NavigationCompletedEventArgs ev)
                {
                    if (!ev.IsSuccess)
                    {
                        MessageBox.Show(this,
                            "无法连接网络，且本机还没有可用的离线缓存。\n\n首次使用需要联网打开一次，之后断网也可以正常使用。",
                            "我要记点事", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    }
                };
                web.Source = new Uri("https://wo-yao-ji-dian-shi-puzjit4zg4a.qoder.zone/");
            }
            catch (Exception ex)
            {
                MessageBox.Show(this,
                    "启动失败：" + ex.Message + "\n\n若提示缺少 WebView2，请安装 Microsoft Edge WebView2 Runtime 后重试。",
                    "我要记点事", MessageBoxButtons.OK, MessageBoxIcon.Error);
                Close();
            }
        }
    }
}