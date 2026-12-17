# 人生底稿 · 项目说明（AGENTS.md）

> 任何人（包括 AI 助手）在修改本项目之前，必须先读本文件并遵守「硬性约定」。

## 这是什么

面向个人的工作底稿应用：便签、置顶、计划表（表格+流程图）、收藏夹、省记本（吃一堑+惑与解）、感悟集。
**纯静态网页应用**：本地优先，所有数据保存在本机浏览器（IndexedDB 优先，localStorage 兜底），刷新/关闭/重启不丢失。不登录也能完整使用；仅在 https 托管版提供**可选**云存档（邮箱登录 + 客户端加密整库快照，服务器只存密文）。

## 快速开始

- 运行：双击 `index.html`（推荐 Chrome / Edge）
- 手机 / PWA：`python -m http.server` 等静态托管后访问（`file://` 下 Service Worker 自动跳过）
- 测试：打开 `tests/tests.html`，页面标题显示 `PASS` 即全部通过；当前基线 **245 项**；结果对象在 `window.__TEST_RESULTS`
- 应用实例暴露在 `window.__APP`（db、save、saveNow、go、home…），供自动化脚本操作

## 硬性约定（违反会导致 file:// 打不开或数据丢失）

1. 禁止 ES module；一律 `window.RS` 命名空间 + 经典 `<script>` 按 index.html 中的顺序加载
2. 无构建步骤、无 npm / Node 依赖；只允许原生 HTML / CSS / JS
3. 修改任何功能后必须运行**全部**测试并全部通过；禁止删除测试、跳过测试或降低断言
4. 每个新功能/新测试文件必须加入 `tests/tests.html` 的加载列表
5. 数据在浏览器存储里，不在项目文件夹；迁移一律走 app 内「备份 → 导出/导入」
6. 项目文件夹不要移动/改名（快捷方式与浏览器数据都依赖它）
7. 桌面端以 Windows 为主；手机端走 PWA 托管版与离线 Android 壳（资源内置），iOS 原生签名仍需 macOS

## 目录结构

| 路径 | 职责 |
| --- | --- |
| `index.html` | 唯一入口，按顺序加载 23 个脚本（第一个是 `js/config.js`，随后 `js/util.js` …） |
| `js/config.js` | `RS.config`：站点地址唯一来源 `SITE_ORIGIN: 'https://wo-yao-ji-dian-shi.pages.dev'`（云存档 `/api`、更新检查 `/version.json`、下载中心 `/download/index.html` 全部由它派生；换域名只改这一处） |
| `css/style.css` | 全部样式（设计变量 `:root`，界面固定 440 × 956 竖屏） |
| `js/util.js` | `RS.util`：el / uid / fmtTime / downloadText / snippet / colLabel / pad2 |
| `js/richtext.js` | `RS.richtext`：白名单净化、旧纯文本兼容渲染、字体（含内置行楷）/字号/加粗/25 色圆点色盘/恢复默认样式工具条、contenteditable 编辑器；折叠光标样式统一写入单个 marker span |
| `js/storage.js` | 默认数据、`normalizeDb` 修复、三种后端（memory/localStorage/indexeddb）、`loadDb`、`createAutoSaver`（防抖保存 + 镜像 + `flush(dbIfIdle)` 兜底） |
| `js/model.js` | 全部数据操作：表格/流程图/收藏树/省记本/感悟集/置顶（`AREA_KINDS` 白名单、`resolvePin`/`cleanupPins`） |
| `js/backup.js` | `makeBackupJson` / `backupFilename` / `parseBackup`（含校验与自动修复） |
| `js/flowgeom.js` | 连线裁剪（Liang-Barsky）、文本换行（打印 SVG 用） |
| `js/images.js` | 图片压缩（canvas → JPEG，长边 1600，GIF 透传） |
| `js/ui.js` | 底部弹窗、confirm/prompt/textarea 对话框、toast、页头、更多菜单 |
| `js/update.js` | `RS.update`：启动 1.5s 后从 `RS.config.SITE_ORIGIN + '/version.json?ts='`（no-store）拉取版本，数字段比较；`platform()` 区分 windows（带 `?shell=`）/android/ios（`window.Capacitor.getPlatform()`）/web：Windows 壳只比 `installerVersion`（弹「立即下载」打开 `installerHref` 补全的绝对地址），安卓/苹果壳比 `appVersion` 弹「去下载」打开 `SITE_ORIGIN + '/download/index.html'`，网页版比 `appVersion` 弹「立即更新」；稍后可选「一天内不提醒」（`rsdg_update` 存 24h）或「下次启动再提醒」 |
| `js/download.js` | `RS.download`：在 `#phone` 右下角挂载 30px 圆钮 `#download-fab`（标题与 aria-label「跳转到官网」，SVG 图标 = 跳转外链图标：缺口方框 + 指向右上方的箭头），新窗口打开 `RS.config.SITE_ORIGIN + '/download/index.html'`；重复挂载只保留一个 |
| `js/skin.js` | `RS.skin`：皮肤系统。经典 6 款（青瓷默认/卡其/燕麦/陶土/石板/松墨）+ 个性 9 款（蓝天白云/绿色青山/星河宇宙/萌宠/日出印象/星月夜/黏糊小猫/月薪喵/蜡笔小新）；**白天/夜间共用同一套经典/个性网格**：白天全部皮肤开放，夜间仅 `NIGHT_SKINS`（星河宇宙/星月夜）开放、其余卡片封锁（`.locked` + 挂锁徽标，disabled 不可点）；点「夜间」直接纯夜间，夜间再点已选星空卡回到纯夜间；每款整套 CSS 变量覆盖 + 四功能区渐变按键；背景艺术层：日出·印象为用户参考整画 `monet-full.jpg` 放大上移取景（`.skin-monet-bg`：太阳到页头、双人小船落到功能区按键之下、右下角水印裁出画面）；星月夜同法用用户整画 `vangogh-full.jpg` 取景（`.skin-vg-bg`：月亮到页头空白、村庄房子落底部空白带、右下角豆包水印裁出画面）；月薪喵保留房间背景 SVG，四只小猫为用户原图像素的 alpha 抠图（`kit-heart/kit-nose/kit-blow/kit-blow-puff/kit-loaf.png`，沿描边泛洪抠底、去红框与纸纹、闭运算封描边缺口；kit-nose 为点赞动效原图猫的平色底抠图），只调位置比例：`.skin-kit-*` 固定盒 wrapper 内嵌 `img.skin-actor`，吹气团 `.skin-kit-puff` 悬于吹气猫头顶；黏糊小猫/蜡笔小新为场景 SVG + 底部抠图人物（`sceneActor`，角色像素不改）；萌宠为原创手绘 SVG（底部仓鼠抱瓜子+毛线球、标题右侧空白一串浅爪印 `.skin-paw-head`、面板缩略图三宠头像含 `.skin-thumb-hamster`）；场景皮肤标记 `scene:true` 挂 `skin-art-composed`；状态存 `rsdg_skin`（UI 偏好，不入 db/备份）；`applyTo(el,state)` 供 PiP 窗口同步主题 |
| `img/skins/` | 皮肤素材：5 张 jpg 缩略图（monet/nianhu/salary-cat/shinchan/vangogh，自用户截图与整画裁切；星月夜缩略图 `vangogh.jpg` 为真实画作横幅、避开顶部灵动岛与豆包水印）+ `monet-full.jpg`（日出·印象整幅参考画 870×1894）+ `vangogh-full.jpg`（星月夜整幅参考画 1088×2368，背景取景用）+ 抠图 PNG（nianhu-cut/shinchan-cut 人物，色键抠底透明；kit-heart/kit-nose/kit-blow/kit-blow-puff/kit-loaf 为月薪喵原图抠图，kit-nose 209×214 出自点赞动效猫）；`IMG_BASE` 按是否在 tests/ 目录加 `../` 前缀；sw 必须缓存 |
| `js/printers.js` | 导出 PDF：表格/流程图绘制成图片并封装为单页 PDF（先预览、可取消或下载；文件名只用文档名，不含时间/地址等额外信息） |
| `js/components.js` | 置顶星标 `pinToggle`、区内置顶 `areaPinToggle`、缩放控件 `zoomControls`、各区列表共用行 `docRow`、详情标题绑定 `bindTitle`、多选、附件编辑器、`normUrl` |
| `js/sync.js` | `RS.sync`：可选云存档（仅 https 生效，file:// 不可用；网页版同源走 `__Host-` Cookie，离线壳跨域走 Bearer 令牌）；`API_BASE = RS.config.SITE_ORIGIN + '/api'`；邮箱注册/登录（响应回传 `sessionToken` 存入 `rsdg_sync.token`，有 token 时请求带 `Authorization: Bearer`；退出清空）、PBKDF2(310k)+AES-GCM 客户端加密整库快照；**双云存档槽**（`?slot=auto` 自动上传存档 / `?slot=manual` 主动上传存档，两槽各自维护云端时间戳基线，接口缺失 slot 默认 auto）：`doPush(app,{slot})` 无 opts 默认写 manual、`doPush(app,{auto:true})` 写 auto；面板「上传本机数据到主动存档」「下载自动存档到本机（覆盖）」「下载主动存档到本机（下载前自动备份到自动存档）」；`doPull(app,{slot})` 下载 manual 槽前先把当前本机数据加密上传到 auto 槽（备份失败或异常则中止恢复返回 `backup_failed`，备份 409 用云端当前时间戳强制重试一次）；自动上传 3s 防抖可开关；时间戳冲突三选（取消/拉取云端/覆盖云端）按槽显示；状态存 `rsdg_sync` `{email,token,cloudUpdatedAt,lastPushAt,cloudManualUpdatedAt,lastManualPushAt,auto}`，密码仅内存不落盘 |
| `js/notepip.js` | 便签悬浮窗：应用内 fixed 玻璃小窗（透明度滑杆、固定/拖动/拉伸长宽、与主页双向同步；状态存 `rsdg_note_float`）+ Document PiP 桌面窗口（可拖到桌面、原生缩放、可回页面；不支持时 window.open 回退） |
| `js/sortable.js` | 列表长按拖拽排序（区内置顶分组锁定；FLIP 弹性换位动画与青色选中描边） |
| `js/views/home.js` | 主页（便签富文本与悬浮入口、置顶区可拖拽排序、四入口含 SVG 图标）、页头「皮肤」按钮（在「备份」左侧）+ 备份弹窗、置顶跳转 |
| `js/views/plans.js` | 计划表列表、表格编辑器（列号/缩放/单元格富文本/单元格低调底色）、流程图编辑器（缩放/多行箭头/单框低调底色） |
| `js/views/favorites.js` | 收藏夹列表/条目/面包屑（根区域不可置顶；「更多操作」支持移动到其他收藏夹，防循环） |
| `js/views/study.js` | 省记本：吃一堑 + 惑与解 |
| `js/views/feelings.js` | 感悟集 |
| `js/app.js` | 路由表、启动流程、`window.__APP` |
| `tests/` | `mini-test.js` + `tests.html`（先加载 `../js/config.js` 再按 index.html 顺序加载应用脚本，之后 24 个测试套件 + sw.js 页面内加载与 fetch 监听捕获） |
| `cloudflare/` | 自托管后端与部署说明：`_worker.js`（单文件 Cloudflare Pages Advanced Mode Worker：`/api/*` 云存档路由 health/register/login/logout/me/snapshot，其余路径透传 `env.ASSETS`；`/version.json`、`/download/releases.json` 追加 `Access-Control-Allow-Origin: *` + `no-store`；`createD1Db(env.DB)` 适配 D1，标识符白名单+值绑定；同源 Cookie 与 Bearer 双认证；写请求 Origin 校验，`APP_ORIGINS` 含 `https://app.wyjdsh`/`capacitor://localhost`/`ionic://localhost`/`http(s)://localhost`；PBKDF2 100000 次=Workers 上限、会话只存 SHA-256 摘要、快照乐观并发 CAS、`auth_limiter` 持久化限流；快照按 `(user_id, slot)` 联合主键存 auto/manual 两槽，`?slot=` 白名单校验（缺失默认 auto、非法/重复/空值 400 `invalid_slot`））+ `schema.sql`（users/sessions/snapshots/auth_limiter 四表，snapshots `PRIMARY KEY (user_id, slot)`）+ `migrate-1.5.0.sql`（已有 D1 一次性迁移：旧单档快照归入 slot='auto'）+ `README.md`（一次性部署步骤与免费额度） |
| `dev/` | `server-check.mjs` 105 项：用 `node:sqlite` 真 SQLite 垫片模拟 D1（`prepare(sql).bind(...args).all()` → `{results}`）跑 Worker 全路由（含双云存档槽 auto/manual、非法 slot、迁移脚本演练）+ 原生壳令牌/CORS + Worker 入口透传 + D1 注入守卫 + 去 Qoder 静态守卫（含下载中心免登录、手机网页版 viewport 禁缩放）+ Win/Android/iOS 离线打包与 Cloudflare 交付守卫 + 版本号一致性；用 VS Code Electron 当 Node 跑
| `css/font-xingkai.css` `fonts/` | 内置行楷字体（马善政楷书，家族名 `RSXingkai`，SIL OFL；92 个 unicode-range 分片按需加载，file:// 可用） |
| `manifest.webmanifest` `sw.js` `icons/` | PWA（仅 http(s) 生效；sw 缓存版本改动资源后必须递增；字体分片走运行时缓存） |
| `download/` | 下载中心源目录：免登录静态页（无登录表单、不调用任何 `/api`，页面加载直接读 `releases.json` 展示三端版本与二维码，安装包为公开直链并在页脚如实披露）、`releases.json`（latest/updatedAt/三端 items，url 相对 download/）、两张二维码（`qr-iphone.png` → `SITE_ORIGIN/`、`qr-site.png` → `SITE_ORIGIN/download/index.html`）、Windows 安装包与 Android APK 二进制（`*.exe`/`*.apk` 被 git 忽略，由打包流程放入：win build.py 拷 `.exe`，APK 手动拷贝） |
| `packaging/` | 打包脚本：`win/`（WebView2 宿主+自编译安装/卸载，安装包内置 www）、`ios/`（Capacitor 工程组装，资源含 version.json 与 img）、`android/`（Capacitor 安卓工程组装，资源内置不配 server.url）、`cloudflare/`（重建 dist/ 并打 cloudflare-pages.zip）、`icon_art.py`（图标绘制） |
| `dist/` | Cloudflare Pages 发布输出（由 `python packaging/cloudflare/build.py` 全量重建：应用资源 + `download/`（含安装包/APK）+ `_worker.js`，git 忽略；改资源后重新运行该脚本再上传新 zip） |

## 数据与存储要点

- db 结构：`version`（数据契约版本，当前 1）、`note`、`pins[{area,kind,docId}]`、`plans{tables,flowcharts}`、`favorites{rootId,nodes}`、`study{lessons,qas}`、`feelings[]`；`normalizeDb` 末尾统一盖版本戳；`parseBackup` 拒绝更高版本备份（防静默降级丢数据），旧备份无 version 视为 0 兼容导入
- 表格底色：`plans.tables[].cellBg` 按 `"行:列"` 存 6 位 `#rrggbb`（`setCellBg`/`getCellBg` 校验）；删行删列时越界键清理；非法或越界键在 `normalizeTable` 载入时丢弃
- 流程图框底色：`plans.flowcharts[].nodes[].bg` 存 6 位 `#rrggbb`（`setNodeBg`/`getNodeBg` 校验）；非法值在 `normalizeFlowchart` 载入时丢弃；编辑区选中框的「底色」色盘与表格一致，导出 PDF 时按框铺色
- 富文本字段（`note`、`topic`、`question`、`answer`、表格 `cells`）可能保存净化后的 HTML；旧纯文本无需迁移，渲染层自动转义并保留换行
- 净化白名单：`b/strong/i/em/u/s/span/div/br`；仅保留 `color`、`font-size(9–40px)`、`font-weight`、`font-family(白名单)`、`font-style`、`text-decoration`；脚本、事件属性、图片等一律移除
- 自动保存：300ms 防抖；同步写 localStorage 镜像 `rsdg_mirror`；pagehide / visibilitychange 时 `saver.flush(app.db)` 兜底
- 悬浮窗状态：`localStorage['rsdg_note_float']` 保存 `{fixed,left,top,alpha,width,height}`；固定后刷新/重载自动恢复（应用内固定无法置顶其他 Windows 应用；桌面化使用 Document PiP，窗口带浏览器信息条）
- 皮肤状态：`localStorage['rsdg_skin']` 保存 `{skin:'<id>',mode:'day'|'night',nightSkin:''|'galaxy'|'vangogh-night'}`，属 UI 偏好（与 `rsdg_note_float`/`rsdg_sync` 同类），**不入 db、不进备份**；面板白天/夜间同一界面（经典/个性两 tab 常驻）：白天全部开放，夜间仅 `NIGHT_SKINS` 开放其余挂锁；点「夜间」= 直接纯夜间（nightSkin 清空）；纯夜间（nightSkin 空）停用皮肤变量与艺术层；夜间选了星空皮肤时 `data-skin`/`data-group` 照常生效（夜景用同一套变量，不另调色）；白天选择与夜空选择互相独立，选白天皮肤自动退出夜间但保留夜景选择；非法 id/mode/nightSkin 回退 `qingci`/`day`/`''
- 导入备份流程：`parseBackup` → 确认框 → 原地清空 `app.db` 并 `Object.assign` → `saveNow()` → 回主页
- 删除文档必须级联清理置顶（`removePinsFor` / `deleteFavNode` 递归）
- 云存档：`localStorage['rsdg_sync']` 存 `{email,token,cloudUpdatedAt,lastPushAt,cloudManualUpdatedAt,lastManualPushAt,auto}`；接口 = `RS.config.SITE_ORIGIN + '/api/snapshot?slot=auto|manual'`（网页版同源 Cookie；离线壳跨域带 `Authorization: Bearer <token>`，登录/注册响应里的 `sessionToken` 存进 `token`，退出清空）；加密信封 = salt(16)+iv(12)+AES-GCM 密文，base64url；上传带 `baseUpdatedAt` 做乐观并发（auto 槽基线 `cloudUpdatedAt`、manual 槽基线 `cloudManualUpdatedAt`），409 冲突手动三选、自动模式只暂停不重试；**下载主动存档（manual）时先把下载前的本机数据加密上传到自动存档（auto）槽，再清空覆盖本机**，备份失败则中止恢复不改本机；下载自动存档不触发备份；恢复走与备份导入相同的清空+覆盖+`saveNow` 流程

## 测试与调试约定

- 测试跑在真实浏览器（file://），用 browser-use 自动化；改完代码 → 打开 tests.html → 等 `window.__TEST_RESULTS` → 全过才算完成
- 已验证环境：file:// 与 http:// 下 localStorage 与 IndexedDB 均可用；ES module 不可用
- `tests.html` 不加载 `css/style.css`；样式类断言必须放 `layout.test.js` 的 `styledSandbox`（shadow root 加载真实 CSS，并把 `:root` 变量注入 `:host`，否则 `var(--accent)` 等全部落空）
- 历史坑（防止回退）：
  - 对话框 action 必须**先** `done(value)` **再** `close()`，否则 onClose 的默认值会抢先结算 Promise
  - `saver.flush()` 在无待写内容时若传入当前 db 也要强制写入（备份导入/页面关闭兜底依赖此行为）
  - MCP 自动化点击对非按钮元素不稳定，测试脚本里用 DOM 事件派发代替
  - 富文本编辑中不要整体重写 contenteditable 的 DOM（会丢光标）；只在非聚焦时做外部同步
  - 加粗按钮状态：折叠光标用 `effectiveBold`（选中节点的 `getComputedStyle().fontWeight`），选中文本才用 `queryCommandState('bold')`；嵌套 `<span style="font-weight:normal">` 会让 queryCommandState 失真，导致粗细切换卡死
  - 自动化环境无 OS 焦点时，程序化 `.focus()` 不触发 focus 事件（`activeElement` 仍更新）；依赖 focus 的逻辑测试要用 pointerdown/事件派发代替
  - 富文本折叠光标：改字体/字号/加粗/颜色时必须把四项样式一次性写入同一个 marker span（`applyCaretStyle`），只改单项会丢失其余样式或退默认
  - 行楷依赖内置 `RSXingkai`（`fonts/` 分片），系统没有 STXingkai；不要把行楷选项改回系统字体名（PiP 窗口会尽力注入同一个样式表链接）
  - 置顶区拖拽用 `hold: 1e9` 关闭触屏长按拖拽，保留原有 550ms 长按菜单；鼠标路径“按下后移动 >8px”才进入拖拽
  - 悬浮窗是应用内 fixed 面板，自动化环境无法完整验证拖动/固定/桌面 PiP，需在真实 Chrome/Edge 手测；真正置顶其他程序需 Electron/Tauri
  - WinForms 宿主高 DPI：`Form.DeviceDpi` 可能误报 96，必须用 `GetDpiForWindow(Handle)` 换算窗口尺寸并嵌 PerMonitorV2 manifest（`packaging/win/app.manifest`），否则 440 界面被裁切；初始尺寸按屏幕工作区 clamp
  - csc 报 CS0016 写不出 exe = 旧宿主进程占用文件，先 `Stop-Process -Name '我要记点事'` 再编译
  - 仓库无 git 用户配置：提交必须 `git -c user.name="人生底稿开发" -c user.email="rsdg@local" commit`，不改全局配置
  - 本机 PATH 无 node/npm：用 `ELECTRON_RUN_AS_NODE=1 "/d/Microsoft VS Code/Code.exe" script.mjs` 当 Node（v24）跑脚本/`--check` 语法检查；node-repl MCP 仅限浏览器自动化用途
  - headless Edge `--virtual-time-budget`/`--timeout` 等不到真实 PBKDF2/crypto 异步完成，含 sync 测试的全量跑会输出空结果；**全量验收必须用 browser-use 真实浏览器**等 `window.__TEST_RESULTS`
  - headless CDP `Page.captureScreenshot` 在星月夜整画页 clip scale≥2（dsf2×2=4x 设备像素）会软件光栅数分钟并阻塞渲染主线程（后续 evaluate 也超时）；monet 整画页同参数正常。**验收截图用 clip scale 1**（dsf2 下即 2x 像素，实测 ~324ms），局部特写用 PIL 从整屏裁切放大；真机正常 2x 渲染不受影响。挂起的 headless Edge 渲染进程会空转，收尾按 profile 名（`rsdg-hl*`）过滤 `msedge.exe`  kill（powershell 过滤须加 Name 条件，否则连自身一起杀）
  - 弹窗叠弹窗：打开新弹窗前必须先 `close()` 旧弹窗（sync 面板 /me 401 路径曾漏关加载弹窗导致叠层）
  - **sw 绝不拦截/缓存 `/api` 云存档接口**（原 `/functions/`）：曾把上传前的 `{"snapshot":null}` 缓存固化，导致云端永远「暂无存档」；/api/me 被缓存还会换账号后返回旧身份。sw.test.js 有回归守卫（`/api/snapshot`、`/api` 根、`/api/me?x=1`）；sw 跳过 `url.pathname === '/api' || url.pathname.startsWith('/api/')`；改 sw 必须递增 CACHE_NAME 清掉已污染缓存（当前 v43）
  - file:// 下 `new URL('/path', location.href)` 解析到盘符根（`C:/path`）；构造同源绝对路径用 `location.origin + '/path'`；反过来 `new URL(相对路径, RS.config.SITE_ORIGIN + '/')` 用于把相对地址补全成绝对地址（壳内页面不在站点上）
  - http 测试偶发「旧文案 / 缺少新测试 / total 少几项」：Chromium 对无 `Cache-Control` 的脚本做启发式缓存，可能直接复用历史版本；http 验收用带 `Cache-Control: no-store` 的临时服务器并换新端口，或先确认页面 `RS` 里存在最新代码
  - `version.json` 必须显式跳过 sw 缓存（`url.pathname.endsWith('/version.json')` 直接 return），否则版本检测被缓存固化、永远提示旧版本；sw.test.js 有回归守卫
  - **Cloudflare Worker 限制**：Workers 运行时 PBKDF2 迭代上限 100000（再高抛 NotSupportedError），`cloudflare/_worker.js` 的 `PBKDF2_ITERATIONS = 100000`（前端本地加密仍 310000，两者独立）；D1 访问只经 `env.DB.prepare(sql).bind(...).all()`；`createD1Db` 的标识符（表名/列名）必须过 `IDENT_RE`，值一律绑定，UPDATE/DELETE 必须带条件（server-check 有注入守卫）
  - **双云存档需要先迁移线上 D1 再部署新 Worker**：旧表 `snapshots(user_id PRIMARY KEY)` 无 `slot` 列，新 Worker 查询 `.eq('slot',…)` 会 503；部署前先在 D1 Console 执行 `cloudflare/migrate-1.5.0.sql`（旧快照归入 slot='auto'，新表 `PRIMARY KEY (user_id, slot)`）；旧 Worker 兼容新表，顺序只能是先迁移后部署；migrate 脚本不要加 BEGIN/COMMIT（D1 单语句自动提交更稳），只需执行一次
  - **离线壳跨域认证只走 Bearer 令牌**：Windows 壳 `https://app.wyjdsh` 与安卓壳 `https://localhost` 调 `/api` 不带 Cookie；Worker `APP_ORIGINS` 必须包含这两个来源；静态响应 `/version.json` 与 `/download/releases.json` 必须带 `Access-Control-Allow-Origin: *` + `no-store`，否则离线壳的版本检查与下载地址读取被 CORS 拦下；原托管平台网关「只放行同源 Functions」的通道已整体弃用（server/ 与 `dev/fake-db.mjs` 已删）
  - 安卓 Capacitor 6 模板缺 `values/colors.xml`（styles.xml 引用 @color），组装脚本必须补；Gradle 依赖 `node_modules/@capacitor/android`。本机复现：解压缓存的 `%TEMP%\rsdg_toolchain\capacitor-android.tgz` 到 `<桌面>\我要记点事\Android\node_modules\@capacitor\android`（`tar --strip-components=1`，解出 `capacitor/` 与 `package.json`），写 `android\local.properties` 的 `sdk.dir=C:/Users/zZ/AppData/Local/Temp/rsdg_toolchain/sdk`（正斜杠），然后以 `JAVA_HOME=%TEMP%\rsdg_toolchain\jdk\jdk17.0.21_1`、`GRADLE_USER_HOME=%TEMP%\rsdg_toolchain\gradle-home`、`ANDROID_HOME=%TEMP%\rsdg_toolchain\sdk` 运行 `gradle.bat --console=plain --no-daemon assembleDebug`（约 35s）；产物 `app\build\outputs\apk\debug\app-debug.apk`，用 `build-tools\34.0.0\aapt2.exe dump badging` 与解包 `assets/public` 校验 versionCode/versionName/资源齐备
  - 安卓工程放在含中文的路径时 AGP 会以非 ASCII 路径直接失败，需在 `android/gradle.properties` 加 `android.overridePathCheck=true`（aapt2 实测可正常打包）；`packaging/android/build.py` 会自动写
  - 安卓壳离线：`capacitor.config.json` 不配 `server.url`（只留 `server: {androidScheme:'https', cleartext:false}`），Capacitor 默认以本地源 `https://localhost` 加载 `assets/public/` 内置资源；`manifest.webmanifest` 之外，`version.json` 与 `img/` 等 `APP_ITEMS` 全量进 `www/` 与 `assets/public/`，缺了皮肤素材或更新检查就失效
  - `/download/` 必须跳过 sw：它是独立静态页，若走缓存优先且导航离线回落 `index.html`，会把下载站变成应用首页；sw.test.js 有回归守卫
  - 所有下载中心入口（应用小圆钮、`.url`、文档、二维码、更新弹框）必须写全 `/download/index.html`（裸目录不保证映射）
  - 交付文件夹里的 `.url` 必须**无 BOM**（UTF-8 BOM 会让 Windows 认不出 `[InternetShortcut]`，双击提示「快捷方式无效」）；改写时按 ASCII/无 BOM + CRLF 写（桌面交付根目录 `我要记点事.url`、`下载中心.url` 不在打包脚本内，换域名后手动重写）
  - 下载中心 1.5.0 起免登录开放：静态页无登录表单、不调用 `/api`，加载即读 `releases.json`；安装包是公开直链，页面须如实披露，云存档账号与下载无关（`server-check` 有免登录回归守卫，禁止再加回登录门禁）
  - Cloudflare Pages 控制台自动化：`创建部署`页的文件 input 是 hidden，先 `evaluateScript` 去掉 `hidden` 并显式样式再 `uploadFile`（`accept=".zip"` 的那个）；解压文件数进度会从 55 慢慢到 149，等「保存并部署」按钮不带 `disabled` 再点；D1 Console 多语句 DELETE 会执行但只回显首条结果，清理后必须单独 `SELECT COUNT(*)` 验证；**线上 D1 已有用户真实账号数据**（旧快照已由 migrate-1.5.0.sql 保留为 slot='auto'），清理冒烟数据只能按临时账号的 uid/email 精确条件删，绝不能全表 DELETE
  - `packaging/win/build.py`：`compile_host()` 开头 `shutil.rmtree(BUILD)` 清空 `%TEMP%\rsdg_pack\build`（否则旧 `app/` 残留进 payload）；`copy_www()` 紧随其后把 `APP_ITEMS` 拷到 `BUILD/www`；`compile_setup()` 读 `packaging/win/setup.cs` 把 `const string Version = "1.0.0";` 替换成本次 `VERSION` 写入 `setup.gen.cs` 再编译（注册表 DisplayVersion 才等于安装包版本）；安装包同步到 `download/wyjdsh-setup-<VERSION>.exe`
  - Windows 宿主（1.4.0 起）用 WebView2 虚拟主机：`SetVirtualHostNameToFolderMapping("app.wyjdsh", BaseDirectory\www, DenyCors)` + `web.Source = https://app.wyjdsh/index.html?shell=<HostVersion>`；`location.protocol === 'https:'` 让壳内云存档与版本检查可用；安装目录 `www/` 是应用本体，不能删
  - 桌面宿主窗口截图：Python 调 `GetWindowRect` 前必须 `ctypes.windll.shcore.SetProcessDpiAwareness(2)`（本机 150% DPI，逻辑与物理坐标混用会裁错位）
  - 二维码生成：`qrcode` 取模块矩阵 → PIL 按 `edges = [round(i*size/total)]` 画方块（`qr-site.png` 存 mode '1'，border=2），两张分别编码 `SITE_ORIGIN/`（qr-iphone）与 `SITE_ORIGIN/download/index.html`（qr-site）；生成后用 `cv2.QRCodeDetector` 解码验证；换域名必须重生成
  - `download/` 是下载中心与打包的源目录：`releases.json` 的 url 是相对 `/download/` 的文件名；`packaging/cloudflare/build.py` 读取 `releases.json` 校验 `download/` 里对应 `.exe`/`.apk` 存在并一起复制进 `dist/download/`；win build.py 负责把 `.exe` 放进 `download/`，APK 由打包流程拷进 `download/`（二进制 git 忽略）
  - **Cloudflare 绑定只在下次部署生效**：Pages 设置里加 D1 绑定后当前部署仍拿不到 `env.DB`（`/api/login` 返回 `{"error":"database_unavailable"}` 503）；新版控制台**没有 Retry deployment**（部署行/详情页「管理部署」只有禁用的「删除部署」），要在项目页「更多操作 → 创建部署」选「生产」重新上传同一份 zip（资产哈希已缓存，149 文件秒传）再「保存并部署」
  - Cloudflare Pages 会把 `/index.html`、`/download/index.html` **308 重定向**到规范路径 `/`、`/download/`（内容一致，浏览器自动跟随）；用 curl 校验资源哈希必须加 `-L`，否则拿到空 body 误判为不一致
  - Cloudflare 边缘会按 UA 拦非浏览器请求：Python `urllib`/curl 默认 UA 打 `/api/register` 返回 **403 error code 1010**（浏览器签名被封），冒烟脚本必须带正常 Chrome `User-Agent`；真实应用（浏览器/WebView2/Capacitor）不受影响
  - Git Bash 里 curl 的 `/xxx` 参数会被 MSYS 路径转换污染（URL 与 `-o` 目标都可能变形）：跑线上校验前 `export MSYS_NO_PATHCONV=1`，且 `-o` 用 `C:/...` 形式 Windows 路径
  - in-app browser 新建标签页未 `activate()` 时 `window.innerWidth/innerHeight` 为 **0**，`html/body` 塌成 0×0，弹窗层（`#modal-layer` fixed left/right 0）宽度算成 0、皮肤卡片只有 26px 宽——这是自动化视口假象不是站点 bug；量几何/截图前先 `await tab.activate()`（截图还要求 Browser 面板可见）
  - Cloudflare 控制台 D1 Console 执行多语句时只回显第一条的结果（`DELETE ...; SELECT ...` 显示「此查询未返回数据」），要确认结果就单独再跑一条 SELECT；资源绑定列表会被 react-tooltip 悬浮描述挡住点击（报 Element is covered），先 hover 到对话框标题移开鼠标再点
  - 皮肤变量必须写在 `document.documentElement`（不是 `#phone`），否则弹窗/toast/悬浮窗等 `#phone` 之外的层不继承主题；`applyTo` 切换前先清空全部 MANAGED 变量名，避免个性→经典/夜间残留 `--a1..--a4`
  - 皮肤 CSS 选择器用裸属性 `[data-group="personal"] .x` / `[data-mode="night"] .x`（不要写 `html[...]`），才能在 `styledSandbox` 的 shadow root 内（属性挂在沙箱 `#phone` 上）同样命中
  - 皮肤对比度守卫：正文 ink/ink-2/accent-ink 对「卡片叠加纸张」合成色、白字对最浅功能区渐变停靠色，WCAG 比值必须 ≥4.5（`skin.test.js` 断言）；调浅渐变停靠色会触发失败，需加深
  - `--accent-ring` 默认值必须保持 `rgba(47,163,155,0.55)`（`layout.test.js` 断言拖拽描边含 `47, 163, 155`）；`richtext.themeInk()` 读 `--ink`，tests.html 无 style.css 时为空须回退 `#26332f`（保 rgb(38,51,47) 断言）
  - 纯夜间移除 `.skin-art` 艺术层并清 `data-skin`/`data-group`；夜间栏选星空皮肤（`nightSkin`∈`NIGHT_SKINS`）时照常设 `data-skin`/`data-group` 并挂载背景画（`effectiveSkin` 统一判定，`varsFor/applyTo/mountArt` 都走它）；个性皮肤卡片用半透明 `--card` + backdrop-filter 让艺术层透出，经典不透明无艺术层
  - 个性缩略图：带 `skin.img` 的皮肤用 `.skin-thumb-img` 背景图（monet/nianhu/salary-cat/shinchan 的 jpg 仅作缩略图，不再整图铺背景）；素材路径经 `IMG_BASE`（tests/ 下加 `../`）；新增素材必须加入 sw SHELL 并递增 CACHE_NAME
  - 场景皮肤（`skin.scene`）：`mountArt` 挂 `skin-art-composed`；场景 SVG 用 `class="skin-scene"`，素材为 `img.skin-actor`（`sceneActor(file, cls)` 可加部位类）；盒尺寸写死在 `[data-skin="<id>"] .skin-actor` / 部位类，宽高定值，不依赖图片加载，测试可量几何；月薪喵的四只小猫（抱爱心/吹气/捂鼻子/趴地）为原图抠图 `img.skin-actor`，装在 `.skin-kit-*` 固定盒 wrapper 里（CSS 定死 left/top/width/height，吹气团 `.skin-kit-puff` 相对 wrapper 悬头顶），几何守卫量 wrapper 矩形且通用 actor 循环跳过该皮肤；日出·印象例外：整幅参考画 `img.skin-monet-bg`（CSS 定死 672×1463、left −88、top −309，不依赖加载即可量几何；太阳≈画高 0.252、小船≈0.723–0.86、水印≈(0.85,0.965) 的比例守卫在 `skin.test.js`）；星月夜同法：`img.skin-vg-bg`（CSS 定死 501×1090、left −1、top −102；月亮≈(0.4936,0.1444)、村屋顶≈0.847/底≈0.947、豆包水印≈(0.868,0.978) 的比例守卫；教堂尖顶≈0.723 从不透明功能区按键后穿过，属可接受取景）；顶边必须 ≥ 功能区网格底（≈748，`top-zone` 固定 420 保证不变），并避开右下 30px 下载圆钮（x≈400–430）；`tests/skin.test.js` 有几何守卫断言；抠图替换后必须同步改 CSS 宽高与 sw 缓存
  - 皮肤封锁：白天/夜间共用同一套经典/个性网格，白天全部开放、夜间仅 `NIGHT_SKINS`（星河宇宙/星月夜）开放其余 `disabled` + `.skin-lock` 挂锁；点「夜间」直接纯夜间、夜间再点已选星空卡回纯夜间；改开放范围只改 `NIGHT_SKINS` 并同步面板测试断言

## 打包与托管（2026-12-17：Cloudflare 自托管 + 离线自包含，1.4.0）

- **托管要求（用户确认）**：软件本体不需要联网（Windows / 安卓安装包内置全部应用资源，断网可用且不出现平台徽标），只有上传/下载云存档时才联网。路线：**Cloudflare 免费（免备案，无期限、无信用卡）**——Pages（Direct Upload，项目名 `wo-yao-ji-dian-shi` → `https://wo-yao-ji-dian-shi.pages.dev`）托管静态站点 + `_worker.js`（Pages Advanced Mode）处理 `/api/*` 云存档 + D1 数据库（库名 `wyjdsh`，绑定变量名必须 `DB`）；部署步骤见 `cloudflare/README.md`（D1 Console 执行 `schema.sql` → 上传 zip → 绑定 `DB` → 再部署一次 → `/api/health` 返回 `{"ok":true}`）。**已于 2026-12-17 完成首次部署并线上验收**：D1 库 `wyjdsh`（4 表 + `idx_sessions_expires`）、Pages 项目 `wo-yao-ji-dian-shi`（Direct Upload，149 文件）、绑定 `DB`→`wyjdsh`；线上实测 `/api/health` `{"ok":true}`、注册 201 / 上传 201 / CAS 更新 200 / 冲突 409 / 退出后令牌 401 / 重登密文一致，首页 23 脚本 + SW 控制 + `RS.sync.available()` true，下载中心登录门禁正常，两张二维码解码为新域名，关键资源 sha256 与仓库一致（冒烟测试账号数据已从 D1 删除，四表 0 行）
- 站点地址唯一来源：仓库 `js/config.js` 的 `RS.config.SITE_ORIGIN`（云存档 `/api`、更新检查 `/version.json`、下载中心 `/download/index.html`、二维码、`.url` 全部由它派生；换域名只改这一处并重新打包/重生成二维码）
- Cloudflare 免费套餐无使用期限（用户要求「网站使用期限改为永久」的落点）；额度：Workers 100k 请求/天、D1 每天 100k 读/10k 写/5GB、Pages 直传不限流量
- **重新打包站点**：`python packaging/cloudflare/build.py` → 全量重建 `dist/`（应用资源 + `download/` 含 `releases.json`/二维码/当前安装包 + `_worker.js`）并生成仓库根 `cloudflare-pages.zip`（149 文件 ≈22.8 MB），同时把 zip + `README.md` + `schema.sql` + `migrate-1.5.0.sql` 拷到桌面 `我要记点事\Cloudflare\`；上传新 zip 到 Pages 即更新（sw 缓存版本同时递增）
- **Windows 安装包（1.4.0 起离线自包含，当前 1.5.0）**：`python packaging/win/build.py` → 桌面 `我要记点事\Windows\我要记点事-Setup-1.5.0.exe`（8,029,184 字节），同时拷贝到 `download/wyjdsh-setup-1.5.0.exe`（下载中心源目录）；安装包 payload 内置 `www/`（全部应用资源），宿主用 WebView2 虚拟主机 `https://app.wyjdsh` → `<安装目录>\www`，加载 `https://app.wyjdsh/index.html?shell=<HostVersion>`；安装后断网可用（原托管平台在线页注入的「Made with Qoder」徽标不再出现）；数据在 `%LOCALAPPDATA%\我要记点事\WebView2`，与浏览器互不相通，靠云存档在网页 / 软件 / iOS / Android 间同步
- Windows 宿主（1.5.0，壳功能与 1.3.0 相同）：单实例（再次双击还原并置前）、窗口位置/尺寸持久化、四边吸附停靠（拖到边缘自动收成细条、触边滑出、拖离取消）、`?shell=<HostVersion>`；版本号在 `version.json`、`js/update.js`、`packaging/win/build.py`、`packaging/win/host.cs` 四处必须一致（`dev/server-check.mjs` 自动校验）；壳内更新只比 `installerVersion`，弹「立即下载」打开 `new URL(installerUrl, SITE_ORIGIN + '/')` 绝对地址
- **Android 工程（1.4.0 起离线自包含）**：`python packaging/android/build.py` → 桌面 `我要记点事\Android\`（Capacitor 6 工程，`capacitor.config.json` 不配 `server.url`、只留 `server: {androidScheme:'https', cleartext:false}`，Capacitor 默认以 `https://localhost` 加载内置 `www/` + `android/app/src/main/assets/public/`）；已交付 `我要记点事-1.5.0.apk`（9,708,066 字节 ≈9.26 MB，versionCode 10500 = major*10000+minor*100+patch，debug 签名可直装，`assets/public` 含 `version.json` 与 `img/` 皮肤素材），同文件同步 `download/wyjdsh-1.5.0.apk` 与 `dist/download/`；构建用便携工具链 `%TEMP%\rsdg_toolchain`（jdk17 + cmdline-tools/SDK 34/build-tools 34.0.0 + gradle-8.2.1 + `capacitor-android.tgz`），步骤见历史坑；应用内更新提示「去下载」打开下载中心（资源内置后新版需重新打包上架）
- iOS 工程：`python packaging/ios/build.py` → 桌面 `我要记点事\iOS\`（Capacitor 6 Xcode 工程，资源清单 `APP_ITEMS` 含 `version.json` 与 `img`）；签名 IPA 只能 macOS+Xcode 产出，免费 Apple ID 签名 7 天有效
- 苹果网页版（PWA）：即站点本身 `https://wo-yao-ji-dian-shi.pages.dev/`（iPhone Safari → 分享 →「添加到主屏幕」）；与云存档、下载中心同站，部署 zip 后即上线并永久有效
- 下载中心：站点路径 `/download/index.html`（所有入口必须写全 `/download/index.html`），1.5.0 起免登录（无登录表单与会员栏、不调用 `/api`，加载即读 `releases.json`；安装包公开直链），展示三端版本（苹果版 PWA / Windows 安装包 / Android APK）与二维码（`qr-iphone.png` 编码 `SITE_ORIGIN/`、`qr-site.png` 编码 `SITE_ORIGIN/download/index.html`）；每个端侧应用右下角小圆钮直达；桌面交付根目录放 `.url` 快捷方式（`我要记点事.url`、`下载中心.url`，无 BOM + CRLF）
- 桌面交付目录 `C:\Users\zZ\Desktop\我要记点事\`：`使用说明.md`、`.url` ×2、`Windows\`（Setup exe）、`Android\`（APK + 工程 + README）、`Cloudflare\`（`cloudflare-pages.zip` + `schema.sql` + `migrate-1.5.0.sql` + `README.md`）
- 发版流程：改功能 → 升 `version.json` 的 `appVersion`（若壳有变同时升 `installerVersion` 并重建安装包）→ 同步 `js/update.js`/`host.cs`/`build.py` 常量 → 更新 `download/releases.json` → `server-check` 校验（105 项）→ `python packaging/win/build.py` → 安卓重新组装 + gradle 构建 APK 拷入 `download/` → `python packaging/cloudflare/build.py` → 上传新 zip 到 Cloudflare Pages；用户下次打开即弹更新提示
- 云存档后端（Cloudflare Worker + D1）：`cloudflare/_worker.js` 单文件，4 表 users/sessions/snapshots/auth_limiter（**只存密文与哈希**；原平台 `server/` Deno 后端已删除）；写请求校验 Origin（站点自身或 `APP_ORIGINS`）；网页版走 `__Host-app_auth.session` Cookie，离线壳跨域走 `Authorization: Bearer <sessionToken>`；改后端需用新 `_worker.js` 重新打 zip 并上传

## 当前状态（2026-12-17）

- 9 个开发阶段 + 五轮用户评测修复 + 打包托管 + 云存档 + 皮肤系统 + 1.4.0 去平台化/离线自包含 + 1.5.0 最终版全部完成（①跳转图标与文案 ②双云存档 ③下载中心免登录 ④1.5.0 打包发版，sw v42）+ 手机网页版体验修复（禁自动缩放/禁长按选中/背景整屏/标题贴灵动岛，sw v43）；**245 项测试**在 file:// 与 http:// 双环境全部通过；`dev/server-check.mjs` 105 项全过；稳定基线标签 `v1.0.0`
- 已交付：四功能区（固定高度内部滚动、区内置顶、拖拽排序含弹性换位动画与青色选中描边、多选删除、富文本含加粗实时状态）+ 七类文件类型色（图标与置顶词条一致）+ 便签（富文本 + 应用内玻璃悬浮小窗：透明度/固定/拖动/拉伸 + Document PiP 桌面小窗）+ 置顶区（紧凑列表内部滚动/右键与长按取消/长按拖动排序）+ 计划表缩放与列号 + 单元格与流程图单框低调底色 + 表/图图标 + 多行箭头 + 收藏夹移动整理 + 备份导出/导入 + 图片型 PDF 导出（预览后可选下载）+ PWA 外壳 + Windows 安装包 + iOS/Android 可构建工程 + 公开托管（原托管站点已弃用，1.4.0 起改为 Cloudflare Pages，见「打包与托管」）
- 本轮改动：数据契约 version=1 + 导入拒绝未来版本；云存档后端（邮箱密码认证、加密快照、乐观并发、限流）与前端（备份面板入口、可选登录、上传/恢复/冲突三选/自动上传）；sw 不再缓存 `/functions/` API 响应；Windows 宿主 1.1.0 改为加载托管站点（离线+云存档全端一致）
- 2026-12-13 批次：Windows 宿主 1.2.0（边缘停靠/单实例/位置记忆/0.75 缩放对标 QQ 面板）；手机窄屏触屏整页固定并避开灵动岛安全区；新版本提醒（立即/稍后→一天内或下次启动，`rsdg_update`）；壳版本提示下载新安装包；版本号一致性检查；Android 工程组装与 1.2.0 APK；全端右下角下载入口；下载中心（登录/版本/二维码）；sw v27；下载中心入口统一 `/download/index.html`（裸目录被网关回落应用首页）
- 皮肤系统批次（仅本地网站测试，**尚未发布站点 / 未重建 Windows/Android/iOS 包**）：页头「皮肤」按钮（备份左侧）；经典 6 款 + 个性 9 款双 tab 面板；白天/夜间模式（夜间自动停用皮肤）；个性皮肤同时改背景艺术层与四功能区渐变按键（含 SVG 图标）；卡片磨砂半透明；对比度守卫 ≥4.5；`rsdg_skin` 持久化；PiP/富文本主题同步；新增 `js/skin.js` + `tests/skin.test.js`（12 项），基线 214→226
- 皮肤素材批次：按用户要求删除网易云红/向日葵，月薪喵/蜡笔小新改用用户提供的真实素材裁切图（角色不改），新增日出·印象（莫奈，公有领域）与黏糊小猫；四款图片皮肤按图取色生成协调变量与渐变；`img/skins/` 4 张 jpg 入 sw 缓存；sw v29；基线仍 226
- 场景皮肤批次（2026-12-14，仅本地测试，**未发布站点 / 未重建各端包**）：用户反馈四个图片皮肤「按键挡住人物」，改为元素拆解重组——月薪喵/黏糊小猫/蜡笔小新从素材中色键抠出人物（transparent PNG，角色像素不改），照片上的花纹与陈设二创重绘为场景 SVG（月薪喵：条纹墙/木地板/窗/挂画/搁架绿植/沙发/毛线球/鱼骨；黏糊小猫：草绿涂鸦云/爱心星星/描边草坡；蜡笔小新：天蓝波点/蜡笔太阳彩虹爱心/白云），角色经 `[data-skin] .skin-actor` 固定在底部空白带（顶边 ≥748，功能区按键与顶部卡片均不遮挡，`skin.test.js` 几何守卫）；莫奈保持整图；新增 3 张 `-cut.png` 入 sw SHELL，sw v30；新增 1 项几何测试，基线 226→227；`AGENTS.md` 增补场景皮肤约定
- 皮肤整备批次（2026-12-14，仅本地测试，**未发布站点 / 未重建各端包**）：按用户反馈①日出·印象弃用整图，改为全 SVG 重绘同题小品——太阳在顶部、水面短笔触铺满功能区/辅助区、左右岸边芦苇框景、底部两艘摇橹小船完整露出，不裁切不挡按键；②萌宠重绘为多只小巧宠物（垂耳小狗/圆脸小猫/枝头蓝鸟/面包睡猫/蝴蝶+毛线球），删除原大胖猫；③月薪喵底部改版：点赞特效照片（`salary-like.jpg`）居中加白框，周围摆趴地小猫（`salary-loaf.png`）、零食（`salary-green.png`）、可乐（`salary-cola.png`）抠图与重绘毛绒云枕，删除原人物站姿抠图与鱼骨/毛线球；④星河宇宙/星月夜加入夜间栏（`NIGHT_SKINS` + `nightSkin` 状态，夜间面板三卡：纯夜间/星河宇宙/星月夜，白天 tab 隐藏；夜景复用白天变量不调色），白天选择与原状一致；`rsdg_skin` 增 `nightSkin` 字段；sw v31（新增 4 素材、移除 salary-cat-cut）；`skin.test.js` 更新持久化/变量/应用/挂载/几何/面板断言并新增夜间星空测试（12→13 项），基线 227→228
- 皮肤二作批次（2026-12-14，仅本地测试，**未发布站点 / 未重建各端包**）：①日出·印象按用户新参考图再次全 SVG 重绘——顶部暖阳、粉橘天空、雾蓝工业天际线、薰衣草水面与橙色倒影柱、左下双人小船完整露出（全手绘无水印不裁切）；②月薪喵按红框参考图重做：去掉点赞照片/零食/可乐/毛绒云枕，房间背景不变，四只简笔小猫（棕毛白身蓝泪眼红舌、粗棕描边）全部改为场景 SVG 手绘融入——抱爱心小猫在「我要记点事」右侧、吹气小猫缩小卡在置顶卡片右下与背景之间（压在磨砂卡片边缘）、捂鼻子小猫 1.9× 在底部，趴地小猫同风格重绘在旁（原 salary-loaf 截图裁切因带底色有截图感而删除）；③白天两 tab 仅日出印象/月薪喵可选（`OPEN_IDS`，其余卡片挂锁禁用），夜间星空栏照旧；sw v32（移除 salary-like/green/cola/loaf 四素材）；面板测试改封锁语义并新增封锁断言；基线仍 228
- 皮肤修复批次（2026-12-14，仅本地测试，**未发布站点 / 未重建各端包**）：按用户反馈修复面板封锁 BUG——删除 `OPEN_IDS` 与夜间专属栏，白天/夜间共用同一套经典/个性网格：白天全部开放、夜间仅星河宇宙/星月夜开放其余挂锁，点「夜间」直接纯夜间、再点已选星空卡回纯夜间（`renderGrid` 统一渲染，CSS 不再隐藏夜间 tabs）；日出·印象弃用 SVG 小品改为用户参考整画 `monet-full.jpg` 取景重构（672×1463、left −88、top −309：太阳≈(258,60) 在便签卡之上、双人小船 y≈749–949 完整落在功能区按键之下、右下角水印裁出画面），页头座右铭改深色保可读（`[data-skin="monet"] .motto` 用 `--ink`，`--muted` 加深）；月薪喵四猫按参考红框忠实重绘（连贯白色身体+棕毛帽+粉内耳改为素棕耳+蓝竖线眼+腮红短线+粗棕描边+蓬松尾），吹气猫改为右侧缝隙内朝上吹气的小姿（translate 431,520 scale .5，气团在头顶、尾巴 tucked 卡片后），爱心猫标题右、捂鼻猫 1.9× 底部、趴地猫在旁比例不变；萌宠恢复可选并截图确认完整；sw v33（SHELL 增 monet-full.jpg）；`skin.test.js` 面板测试改统一网格语义、背景画/几何测试改 monet 整画比例守卫；基线仍 228（file:// 与 http 双环境全过）
- 月薪喵原图批次（2026-12-14，仅本地测试，**未发布站点 / 未重建各端包**）：按用户「为什么自己造图」的反馈弃用 SVG 重绘，四只小猫全部改回用户原图像素——参考图红框三只（抱爱心/吹气/捂鼻子）+ 房间照趴地猫，沿深色描边泛洪抠底（去纸纹/红框/地板，红框反锯齿粉边按中性粉判定放行，描边缺口用闭运算封合），透明 PNG 只调位置比例：爱心猫标题右（236,26 64.3×68）、吹气猫右侧 17px 缝隙探头（415.8,463 52.7×60，气团悬头顶）、捂鼻猫底部放大（55,750 186.7×200）、趴地猫在旁（252,900 86×40.9）；`.skin-kit-*` wrapper 固定盒 + `img.skin-actor`，kit 素材关闭 bob 动画与 drop-shadow 保几何稳定；sw v34（SHELL 增 5 张 kit PNG）；`skin.test.js` 背景画/几何测试改 wrapper + 5 抠图断言、通用 actor 循环跳过月薪喵；基线仍 228（file:// 与 http 双环境全过，截图确认无抠图感/截图感、不挡按键）
- 皮肤四改批次（2026-12-14，仅本地测试，**未发布站点 / 未重建各端包**）：按用户四项反馈——①萌宠毛线球右边的面包猫改手绘小仓鼠（圆耳鼓腮抱瓜子，`.skin-hamster`），毛线球保留，标题「我要记点事」右侧空白加一串三枚浅爪印（`.skin-paw-head`，opacity 0.1、scale 0.62），面板缩略图换三宠头像+毛线球手绘（`.skin-thumb-hamster` 守卫）；②月薪喵底部捂鼻大猫等比例换用户图点赞动效上的猫：平米色底泛洪抠图 209×214 覆盖 `kit-nose.png`，wrapper 195.3×200（55,750 位置不变），趴地猫紧邻关系不变；③星月夜弃 SVG 改用户整画 `vangogh-full.jpg` 取景（501×1090、left −1、top −102：月亮 (246,55) 在页头空白、村屋顶 821/底 930 落底部空白带、豆包水印 (434,964) 裁出画面），`scene:true`、夜间同画；④sw v35（SHELL 增 vangogh-full.jpg）；`skin.test.js` 背景画/几何守卫加 vangogh 整画分支、夜间测试改整画断言、新增萌宠测试 1 项（仓鼠/爪印/缩略图），基线 228→229（file:// 与 http 双环境全过；截图确认四处改动，星月夜截图用 scale 1 见历史坑）
- 冗余精简批次（2026-12-14，仅本地测试，**未发布站点 / 未重建各端包**）：功能与界面零变化前提下清理重复与死代码——`js/components.js` 新增 `docRow`（各区列表行：类型图标+名称/摘要+置顶/更多菜单）与 `bindTitle`（详情标题实时写回+失焦空名回退），plans/favorites/study/feelings 四个 views 删除各自重复实现改走共用；删除 `printers.js` 死函数 `linesText`、死 CSS（`.note-input`、`.skin-star.tw2`、`.skin-swirl` token）、8 个零引用导出（model.removePinsFor、notepip.setFixed、sync.doPull、update.currentVersion/shellVersion、skin.setSkin/setMode/reset）；sw v36；229 项测试 file:// 与 http 双环境全过；开发提示词存档同步重写
- 1.3.0 发版批次（2026-12-14）：全项目升 1.3.0（`version.json`/`js/update.js`/`build.py`/`host.cs` 四处一致，installerVersion 同步，server-check 49 项全过）；`dist/` 全量重同步——补上此前从未发布过的 `img/`（皮肤素材）与 `js/skin.js`，sw v36；Windows `我要记点事-Setup-1.3.0.exe` 重建并拷入 `dist/download/`；安卓 `我要记点事-1.3.0.apk` 重建（9.6 MB，versionCode 10300，含 img 资源；组装后补 local.properties 再 gradle）；`download/releases.json` 与桌面 `说明.md` 更新；**站点已重新发布**（苹果版 PWA 线上即 1.3.0，`/download/index.html` 可下载新版，version.json/sw/skin.js/皮肤素材/安装包均实测 200）
- 1.4.0 去平台化批次（2026-12-16～17，用户 7 项修改清单，逐项测试 + 提交）：①星月夜皮肤面板缩略图弃 SVG 漩涡示意，改用户整画裁剪横幅 `img/skins/vangogh.jpg`（避开顶部灵动岛与豆包水印，与日出·印象同用 `.skin-thumb-img`），sw v37、新增皮肤缩略图测试（230 项）②右下角入口新图标：向下箭头+托盘（下载）+ 实心铅笔（修改），30px 圆钮几何不变，download.test 加图标构成断言（231 项）③便签工具栏窄屏不换行（`.note-editor` 内 nowrap、选择框可收缩，修安卓 360px 下「恢复默认 ↺」被挤到第二行，其它富文本工具栏不变），layout.test 五档宽度 360/375/390/412/440 同行几何断言，sw v38（232 项）④云存档与下载中心脱离原托管平台：新增 `js/config.js`（`SITE_ORIGIN` 唯一来源）+ `cloudflare/_worker.js`/`schema.sql`/`README.md`（Pages Worker + D1，Bearer 令牌 + CORS 白名单、PBKDF2 100000），`js/sync.js` 加 token/Bearer、`js/update.js` 平台识别（Windows 壳只比 installerVersion、安卓/苹果壳「去下载」、网页版「立即更新」、installerHref 绝对地址）、`js/download.js` 与 `download/page.js` 走自有站、二维码重生成（编码 `https://wo-yao-ji-dian-shi.pages.dev/` 与 `/download/index.html`）、sw 跳过 `/api`、删 `server/` 与 `dev/fake-db.mjs`、`dev/server-check.mjs` 改 node:sqlite 真 SQLite 垫片跑 Worker（72→77 项）；托管选型 Cloudflare 免费（免备案、无期限）⑤Windows 版 1.4.0 离线自包含：宿主 WebView2 虚拟主机 `app.wyjdsh` 加载内置 `www/`，安装包内嵌全部应用资源，断网可用且不再出现平台徽标；`packaging/win/build.py` 加 `copy_www()` 与 setup 版本注入；`download/releases.json` 升 1.4.0；Windows 1.4.0 安装包重建并安装验证（78→80 项）⑥Android 离线自包含：`packaging/android/build.py` 去 `server.url`（内置 www、`https://localhost`、Bearer 跨域），README 改离线说明；ios build.py 补 `version.json`+`img`；server-check 加安卓/iOS 离线守卫；便携工具链重建 APK 1.4.0（9.26 MB，versionCode 10400）⑦Cloudflare Pages 交付打包：`packaging/cloudflare/build.py` 重建 `dist/` 并打 `cloudflare-pages.zip`（149 文件，拷桌面 Cloudflare 目录 + README/schema.sql），win build.py 改把安装包放进 `download/`，桌面交付根目录加 `使用说明.md` 与两个无 BOM `.url`；server-check 83 项；sw 当前 v39；236 项测试 file:// 与 http 双环境全过
- 1.5.0 最终版批次（2026-12-17，用户 4 项，逐项测试 + 提交）：①右下角入口换「跳转」图标（缺口方框 + 右上箭头）与文案「跳转到官网」（`title`/`aria-label`），30px 圆钮几何与点击行为不变，download.test 图标构成断言同步更新；layout.test 工具栏「同一行」判定改按垂直中心线（`align-items:center` 下 `<select>` 高随 DPR 24/26px 居中于 28px 按钮行，原 `top` 比较在 dpr1.5 误报 2px），sw v40 ②双云存档：D1 `snapshots` 改 `(user_id, slot)` 联合主键（slot ∈ auto/manual），`cloudflare/migrate-1.5.0.sql` 迁移旧单档→slot='auto'；`_worker.js` 支持 `?slot=`（缺省 auto、非法/重复/空 400 `invalid_slot`），两槽各自 CAS 乐观并发；`js/sync.js` 状态加 `cloudManualUpdatedAt`/`lastManualPushAt`，`doPush` 默认写 manual、`{auto:true}` 写 auto，`doPull(app,{slot})` 下载 manual 槽前先把下载前本机数据备份上传到 auto 槽（失败中止恢复 `backup_failed`，409 用云端当前时间戳强制重试一次），面板两条存档状态行 + 三个按钮（上传到主动存档/下载自动存档/下载主动存档并自动备份）；`tests/sync.test.js` 改 3 项 + 新增 7 项（双槽独立、自动备份、备份失败中止、备份冲突重试、自动槽不备份、空档按槽提示、冲突对话框按槽 + 拉取联动），基线 236→243；`dev/server-check.mjs` 83→103 项（双槽路由/隔离/非法 slot/迁移演练/静态守卫），`packaging/cloudflare/build.py` 拷 `migrate-1.5.0.sql` 到桌面；sw v41；线上部署前须先在 D1 Console 执行 `migrate-1.5.0.sql`（第 4 项发版时做）③下载中心免登录：`download/index.html` 删登录表单与会员栏、`download/page.js` 删 `API_BASE`/`api()`/登录逻辑，加载即读 `releases.json` 直显三端版本与二维码（安装包公开直链并在页脚如实披露），`download/page.css` 清登录样式与 `--danger`；`dev/server-check.mjs` 的「下载中心页调用自有 /api」守卫改为 2 项免登录回归守卫（无登录表单/无 `/api`/加载即读/样式已清/如实披露），103→104 项；sw 无需递增（`/download/` 本就跳过缓存）；真实浏览器验证下载页无登录直显且仅请求 `page.css`/`page.js`/`releases.json`/两张二维码 ④1.5.0 最终版打包发版：四处版本同步 1.5.0（`version.json`/`js/update.js`/`packaging/win/build.py`/`packaging/win/host.cs`）、`download/releases.json` 三端 1.5.0、sw v42、`dev/server-check.mjs` 安装包断言升 1.5.0（104 项全过）；Windows `我要记点事-Setup-1.5.0.exe`（8,029,184 字节）与 `download/wyjdsh-setup-1.5.0.exe`、Android `我要记点事-1.5.0.apk`（9,708,066 字节，versionCode 10500，`assets/public` 140 文件）与 `download/wyjdsh-1.5.0.apk` 重建；`packaging/cloudflare/build.py` 重建 `dist/`（149 文件）+ `cloudflare-pages.zip`（22,768,201 字节，桌面 `Cloudflare\` 含 `migrate-1.5.0.sql`）；**线上部署**：D1 Console 先执行 `migrate-1.5.0.sql`（旧快照保留归入 slot='auto'，PRAGMA 确认联合主键），Pages 生产创建部署上传新 zip 成功；线上验收 27 项 API/静态全过（health、version/releases 1.5.0、免登录下载页、sw v42、update 1.5.0、Bearer 注册/登录/退出、auto/manual 独立 PUT/GET/缺省 auto/过期基线 409/正确基线 200/互不影响、`slot=evil`/重复/空 400 `invalid_slot`、重登后两槽密文一致）+ 两安装包 GET sha256 与本地一致；冒烟临时账号数据已清理（`users`/`snapshots` 仅剩用户真实账号 1 用户 3 会话 1 auto 快照（迁移保留）2 限流行，`email LIKE '%smoke150%'`=0）；桌面 `使用说明.md`/开发提示词同步 1.5.0，旧 1.4.0 安装包清理；sw v42，243 项测试 file:// 与 http 双环境全过
- 手机网页版体验修复批次（2026-12-17，仅触屏窄屏媒体查询与 viewport，桌面/Windows 壳外观不变，**未发布站点 / 未重建各端包**）：按用户 iPhone 网页版反馈——①viewport 加 `maximum-scale=1, user-scalable=no` 禁止点按/输入/选择时 iOS 自动缩放页面，body `touch-action: manipulation` 禁双击缩放；②布局高度 `100dvh` 改 `100lvh`（大视口），键盘弹出不再压缩页面；③触屏下全局 `user-select: none` + `-webkit-touch-callout: none` 禁长按选中/系统菜单，`input/textarea/select/[contenteditable="true"]` 单独恢复 `user-select: text`；④安全区留白从 body 移到 `#phone` padding-top（`--safe-top: max(env(safe-area-inset-top),8px)`），背景与皮肤画层铺满整屏含灵动岛下方，主页标题紧贴灵动岛下沿（`.home-view` padding-top 6px、`.home-head` padding-top 0）；⑤顶部锚定皮肤画随安全区补偿（monet/vangogh 整画与月薪喵四猫 wrapper 的 top 加 `var(--safe-top)`），保持与标题/按键构图对齐；layout.test 原「手机全屏」测试更新 + 新增禁选中/标题与皮肤画补偿 2 项（243→245），server-check 增 viewport 禁缩放静态守卫（104→105）；sw v43；245 项 file:// 与 http 双环境全过、105 项全过；iOS 真机手感待用户手测
- 待办候选：Android APK 真机安装验收（1.5.0 离线；云存档跨域 Bearer 真机走一遍）；悬浮窗真实浏览器手测；iOS 原生版待 Mac 签名；Windows 1.5.0 真机验收（停靠/单实例/更新提示/断网可用→云存档联网）；手机网页版禁缩放/禁长按选中/背景整屏需 iPhone 真机手测确认；用户内容修改批次（Cloudflare 站点首次部署已于 2026-12-17 完成，见「打包与托管」）
- 桌面快捷方式：用户可按需自建 `msedge --app=file:///...index.html` 快捷方式（图标用 `icons/` 内 PNG）；开发提示词存档在桌面 `我要记点事-开发提示词.md`
