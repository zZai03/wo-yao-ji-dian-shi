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

    enum DockSide { None, Left, Top, Right, Bottom }

    class MainForm : Form
    {
        // 贴边停靠（QQ 消息栏式）：拖到屏幕任一边缘自动吸附并收起，只留细条；
        // 鼠标触到边缘细条再滑出，鼠标离开窗口且应用不在前台一段时间后重新收起。
        const int HotPx = 6;
        const int DockPx = 24;

        readonly WebView2 web = new WebView2();
        readonly Timer poll = new Timer();
        readonly Timer anim = new Timer();
        DockSide dock = DockSide.None;
        bool collapsed;
        bool animating;
        Rectangle dockExpanded;
        Rectangle animTarget;
        DateTime outsideSince = DateTime.MinValue;
        FormWindowState lastState = FormWindowState.Normal;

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
            poll.Interval = 120;
            poll.Tick += delegate { PollTick(); };
            anim.Interval = 16;
            anim.Tick += delegate { AnimTick(); };
            ResizeEnd += delegate { TryDock(); };
            Move += delegate
            {
                // 用户按住标题栏把窗口从停靠位拖走：立即取消停靠，恢复普通窗口。
                if (!collapsed && dock != DockSide.None && !animating && Control.MouseButtons != MouseButtons.None) Undock();
            };
            Resize += delegate
            {
                // 从最小化还原时若仍处于收起状态，先展开，避免任务栏还原后只剩一条细线。
                if (lastState == FormWindowState.Minimized && WindowState == FormWindowState.Normal && collapsed) Expand();
                lastState = WindowState;
            };
            Load += async delegate { await Init(); poll.Start(); };
        }

        Rectangle WorkArea { get { return Screen.FromControl(this).WorkingArea; } }

        void TryDock()
        {
            if (collapsed || animating || WindowState != FormWindowState.Normal || dock != DockSide.None) return;
            Rectangle wa = WorkArea;
            Rectangle b = Bounds;
            DockSide side;
            if (Math.Abs(b.Left - wa.Left) <= DockPx) side = DockSide.Left;
            else if (Math.Abs(b.Right - wa.Right) <= DockPx) side = DockSide.Right;
            else if (Math.Abs(b.Top - wa.Top) <= DockPx) side = DockSide.Top;
            else if (Math.Abs(b.Bottom - wa.Bottom) <= DockPx) side = DockSide.Bottom;
            else return;
            Rectangle t = b;
            switch (side)
            {
                case DockSide.Left:
                    t.X = wa.Left;
                    t.Y = Math.Max(wa.Top, Math.Min(t.Y, wa.Bottom - t.Height));
                    break;
                case DockSide.Right:
                    t.X = wa.Right - t.Width;
                    t.Y = Math.Max(wa.Top, Math.Min(t.Y, wa.Bottom - t.Height));
                    break;
                case DockSide.Top:
                    t.Y = wa.Top;
                    t.X = Math.Max(wa.Left, Math.Min(t.X, wa.Right - t.Width));
                    break;
                default:
                    t.Y = wa.Bottom - t.Height;
                    t.X = Math.Max(wa.Left, Math.Min(t.X, wa.Right - t.Width));
                    break;
            }
            dock = side;
            dockExpanded = t;
            Bounds = t;
            Collapse();
        }

        Rectangle CollapsedBounds()
        {
            Rectangle wa = WorkArea;
            Rectangle r = dockExpanded;
            switch (dock)
            {
                case DockSide.Left: r.X = wa.Left - r.Width + HotPx; break;
                case DockSide.Right: r.X = wa.Right - HotPx; break;
                case DockSide.Top: r.Y = wa.Top - r.Height + HotPx; break;
                case DockSide.Bottom: r.Y = wa.Bottom - HotPx; break;
            }
            return r;
        }

        void Collapse()
        {
            if (collapsed || dock == DockSide.None) return;
            collapsed = true;
            outsideSince = DateTime.MinValue;
            AnimateTo(CollapsedBounds());
        }

        void Expand()
        {
            if (!collapsed) return;
            collapsed = false;
            outsideSince = DateTime.MinValue;
            AnimateTo(dockExpanded);
        }

        void Undock()
        {
            dock = DockSide.None;
            collapsed = false;
            outsideSince = DateTime.MinValue;
            anim.Stop();
            animating = false;
        }

        void AnimateTo(Rectangle target)
        {
            animTarget = target;
            animating = true;
            if (!anim.Enabled) anim.Start();
        }

        void AnimTick()
        {
            Rectangle b = Bounds;
            int dx = animTarget.X - b.X;
            int dy = animTarget.Y - b.Y;
            if (Math.Abs(dx) <= 2 && Math.Abs(dy) <= 2)
            {
                Bounds = animTarget;
                anim.Stop();
                animating = false;
                return;
            }
            int stepX = dx == 0 ? 0 : Math.Sign(dx) * Math.Max(10, Math.Abs(dx) / 3);
            int stepY = dy == 0 ? 0 : Math.Sign(dy) * Math.Max(10, Math.Abs(dy) / 3);
            Location = new Point(b.X + stepX, b.Y + stepY);
        }

        bool InHotStrip(Point p)
        {
            Rectangle wa = WorkArea;
            switch (dock)
            {
                case DockSide.Left:
                    return p.X <= wa.Left + 8 && p.Y >= dockExpanded.Top && p.Y <= dockExpanded.Bottom;
                case DockSide.Right:
                    return p.X >= wa.Right - 8 && p.Y >= dockExpanded.Top && p.Y <= dockExpanded.Bottom;
                case DockSide.Top:
                    return p.Y <= wa.Top + 8 && p.X >= dockExpanded.Left && p.X <= dockExpanded.Right;
                case DockSide.Bottom:
                    return p.Y >= wa.Bottom - 8 && p.X >= dockExpanded.Left && p.X <= dockExpanded.Right;
            }
            return false;
        }

        void PollTick()
        {
            if (dock == DockSide.None || animating || WindowState != FormWindowState.Normal) return;
            Point p = Cursor.Position;
            if (collapsed)
            {
                if (InHotStrip(p)) Expand();
                return;
            }
            if (Bounds.Contains(p))
            {
                outsideSince = DateTime.MinValue;
                return;
            }
            if (outsideSince == DateTime.MinValue)
            {
                // 鼠标刚离开时若仍按住按键（可能正在拖拽），不开始计时。
                if (Control.MouseButtons == MouseButtons.None) outsideSince = DateTime.Now;
                return;
            }
            // 应用在前台时（含正在输入）不收起；切走前台后鼠标离开 1.2 秒即收起。
            double secs = (DateTime.Now - outsideSince).TotalSeconds;
            bool foreground = ContainsFocus || GetForegroundWindow() == Handle;
            if (!foreground && secs > 1.2) Collapse();
        }

        [DllImport("user32.dll")]
        static extern IntPtr GetForegroundWindow();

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