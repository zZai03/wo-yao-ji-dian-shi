using System;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace RsdgHost
{
    static class Program
    {
        // 只允许一个实例：再次双击时把已在运行的窗口还原并置前，而不是开新窗口。
        internal const int WM_SHOW_APP = 0x8000 + 1;
        const int SW_RESTORE = 9;

        [DllImport("user32.dll")]
        static extern bool SetProcessDPIAware();

        [DllImport("user32.dll")]
        internal static extern int GetDpiForWindow(IntPtr h);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        static extern IntPtr FindWindow(string lpClassName, string lpWindowName);

        [DllImport("user32.dll")]
        static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll")]
        static extern bool PostMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

        [DllImport("user32.dll")]
        static extern bool SetForegroundWindow(IntPtr hWnd);

        [STAThread]
        static void Main()
        {
            bool created;
            using (var mutex = new Mutex(true, @"Local\我要记点事.SingleInstance", out created))
            {
                if (!created)
                {
                    ActivateRunningInstance();
                    return;
                }
                SetProcessDPIAware();
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new MainForm());
            }
        }

        static void ActivateRunningInstance()
        {
            // 首次实例可能还在启动，找不到窗口时短暂重试。
            for (int i = 0; i < 20; i++)
            {
                IntPtr h = FindWindow(null, "我要记点事");
                if (h != IntPtr.Zero)
                {
                    ShowWindowAsync(h, SW_RESTORE);
                    PostMessage(h, WM_SHOW_APP, IntPtr.Zero, IntPtr.Zero);
                    SetForegroundWindow(h);
                    return;
                }
                System.Threading.Thread.Sleep(150);
            }
        }
    }

    enum DockSide { None, Left, Top, Right, Bottom }

    class MainForm : Form
    {
        // 宿主版本随安装包发布递增；页面据此提示安装包更新（与 js/update.js、version.json 同版本号）。
        const string HostVersion = "1.4.0";

        // 贴边停靠（QQ 消息栏式）：拖到屏幕任意边缘自动吸附并收起，只留细条；
        // 鼠标触到边缘细条再滑出，鼠标离开窗口且应用不在前台一段时间后重新收起。
        const int HotPx = 6;
        const int DockPx = 24;

        // 桌面端不需要手机那么大的界面：整页等比例缩到 75%，窗口约 330×717，接近 QQ 面板体量。
        const double UiScale = 0.75;
        const int UiWidth = 440;
        const int UiHeight = 956;
        static readonly string AppDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "我要记点事");
        static readonly string BoundsPath = Path.Combine(AppDir, "window.txt");

        readonly WebView2 web = new WebView2();
        readonly System.Windows.Forms.Timer poll = new System.Windows.Forms.Timer();
        readonly System.Windows.Forms.Timer anim = new System.Windows.Forms.Timer();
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
            int wCss = Math.Min(UiWidth, (int)(wa.Width / scale) - 16);
            int hCss = Math.Min(UiHeight, (int)(wa.Height / scale) - 16);
            ClientSize = new Size(
                (int)Math.Round(wCss * UiScale * scale),
                (int)Math.Round(hCss * UiScale * scale));
            MinimumSize = new Size(
                (int)Math.Round(300 * UiScale * scale),
                (int)Math.Round(500 * UiScale * scale));
            StartPosition = FormStartPosition.CenterScreen;
            RestoreWindowBounds(MinimumSize);
            BackColor = Color.FromArgb(233, 239, 237);
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            web.Dock = DockStyle.Fill;
            Controls.Add(web);
            poll.Interval = 120;
            poll.Tick += delegate { PollTick(); };
            anim.Interval = 16;
            anim.Tick += delegate { AnimTick(); };
            ResizeEnd += delegate { TryDock(); SaveWindowBounds(); };
            FormClosing += delegate { poll.Stop(); anim.Stop(); SaveWindowBounds(); };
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

        void SaveWindowBounds()
        {
            try
            {
                Rectangle r = dock != DockSide.None
                    ? dockExpanded
                    : (WindowState == FormWindowState.Normal ? Bounds : RestoreBounds);
                if (r.Width <= 0 || r.Height <= 0) return;
                Directory.CreateDirectory(AppDir);
                // 第一段是格式版本：2 起带缩放后的新尺寸；旧版 4 段数据在恢复时只沿用位置。
                File.WriteAllText(BoundsPath, "2," + r.X + "," + r.Y + "," + r.Width + "," + r.Height);
            }
            catch { }
        }

        void RestoreWindowBounds(Size min)
        {
            try
            {
                if (!File.Exists(BoundsPath)) return;
                string[] parts = File.ReadAllText(BoundsPath).Split(',');
                bool v2 = parts.Length == 5 && parts[0].Trim() == "2";
                int off = v2 ? 1 : 0;
                if (!v2 && parts.Length != 4) return;
                int x = int.Parse(parts[off]);
                int y = int.Parse(parts[off + 1]);
                // 旧版存的是放大后的窗口尺寸；升级后沿用位置、改用新的缩小默认尺寸。
                var r = v2
                    ? new Rectangle(x, y,
                        Math.Max(min.Width, int.Parse(parts[3])),
                        Math.Max(min.Height, int.Parse(parts[4])))
                    : new Rectangle(x, y, Size.Width, Size.Height);
                foreach (Screen s in Screen.AllScreens)
                {
                    Rectangle v = Rectangle.Intersect(r, s.WorkingArea);
                    if (v.Width >= 80 && v.Height >= 80)
                    {
                        StartPosition = FormStartPosition.Manual;
                        Bounds = r;
                        return;
                    }
                }
            }
            catch { }
        }

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == Program.WM_SHOW_APP)
            {
                if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
                if (collapsed && dock != DockSide.None) Expand();
                Activate();
            }
            base.WndProc(ref m);
        }

        async Task Init()
        {
            try
            {
                // 离线自包含：应用资源随安装包内置在安装目录 www/ 下，经 WebView2 虚拟主机
                // https://app.wyjdsh 加载（同源、无外部依赖，不联网也能完整使用）。
                // 云存档与版本检查直接跨域访问自有站点，app.wyjdsh 在服务端 CORS 白名单内。
                string dataDir = Path.Combine(AppDir, "WebView2");
                Directory.CreateDirectory(dataDir);
                var env = await CoreWebView2Environment.CreateAsync(null, dataDir);
                await web.EnsureCoreWebView2Async(env);
                var c = web.CoreWebView2;
                c.SetVirtualHostNameToFolderMapping("app.wyjdsh",
                    Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "www"),
                    CoreWebView2HostResourceAccessKind.DenyCors);
                web.ZoomFactor = UiScale;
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
                            "无法加载本机应用文件。\n\n请重新运行安装包修复安装（安装目录下的 www 文件夹是应用本体，不应删除）。",
                            "我要记点事", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    }
                };
                web.Source = new Uri("https://app.wyjdsh/index.html?shell=" + HostVersion);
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