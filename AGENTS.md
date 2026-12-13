# 人生底稿 · 项目说明（AGENTS.md）

> 任何人（包括 AI 助手）在修改本项目之前，必须先读本文件并遵守「硬性约定」。

## 这是什么

面向个人的工作底稿应用：便签、置顶、计划表（表格+流程图）、收藏夹、省记本（吃一堑+惑与解）、感悟集。
**纯静态网页应用**：无登录、无网络请求、无云端；所有数据保存在本机浏览器（IndexedDB 优先，localStorage 兜底），刷新/关闭/重启不丢失。

## 快速开始

- 运行：双击 `index.html`（推荐 Chrome / Edge）
- 手机 / PWA：`python -m http.server` 等静态托管后访问（`file://` 下 Service Worker 自动跳过）
- 测试：打开 `tests/tests.html`，页面标题显示 `PASS` 即全部通过；当前基线 **183 项**；结果对象在 `window.__TEST_RESULTS`
- 应用实例暴露在 `window.__APP`（db、save、saveNow、go、home…），供自动化脚本操作

## 硬性约定（违反会导致 file:// 打不开或数据丢失）

1. 禁止 ES module；一律 `window.RS` 命名空间 + 经典 `<script>` 按 index.html 中的顺序加载
2. 无构建步骤、无 npm / Node 依赖；只允许原生 HTML / CSS / JS
3. 修改任何功能后必须运行**全部**测试并全部通过；禁止删除测试、跳过测试或降低断言
4. 每个新功能/新测试文件必须加入 `tests/tests.html` 的加载列表
5. 数据在浏览器存储里，不在项目文件夹；迁移一律走 app 内「备份 → 导出/导入」
6. 项目文件夹不要移动/改名（快捷方式与浏览器数据都依赖它）
7. 现阶段专注 Windows 双击使用；iPhone 适配暂缓

## 目录结构

| 路径 | 职责 |
| --- | --- |
| `index.html` | 唯一入口，按顺序加载 18 个脚本 |
| `css/style.css` | 全部样式（设计变量 `:root`，界面固定 440 × 956 竖屏） |
| `js/util.js` | `RS.util`：el / uid / fmtTime / downloadText / snippet / colLabel / pad2 |
| `js/richtext.js` | `RS.richtext`：白名单净化、旧纯文本兼容渲染、字体（含内置行楷）/字号/加粗/25 色圆点色盘/恢复默认样式工具条、contenteditable 编辑器；折叠光标样式统一写入单个 marker span |
| `js/storage.js` | 默认数据、`normalizeDb` 修复、三种后端（memory/localStorage/indexeddb）、`loadDb`、`createAutoSaver`（防抖保存 + 镜像 + `flush(dbIfIdle)` 兜底） |
| `js/model.js` | 全部数据操作：表格/流程图/收藏树/省记本/感悟集/置顶（`AREA_KINDS` 白名单、`resolvePin`/`cleanupPins`） |
| `js/backup.js` | `makeBackupJson` / `backupFilename` / `parseBackup`（含校验与自动修复） |
| `js/flowgeom.js` | 连线裁剪（Liang-Barsky）、文本换行（打印 SVG 用） |
| `js/images.js` | 图片压缩（canvas → JPEG，长边 1600，GIF 透传） |
| `js/ui.js` | 底部弹窗、confirm/prompt/textarea 对话框、toast、页头、更多菜单 |
| `js/printers.js` | 导出 PDF：表格/流程图绘制成图片并封装为单页 PDF（先预览、可取消或下载；文件名只用文档名，不含时间/地址等额外信息） |
| `js/components.js` | 置顶星标 `pinToggle`、区内置顶 `areaPinToggle`、缩放控件 `zoomControls`、附件编辑器、`normUrl` |
| `js/notepip.js` | 便签悬浮窗：应用内 fixed 玻璃小窗（透明度滑杆、固定/拖动/拉伸长宽、与主页双向同步；状态存 `rsdg_note_float`）+ Document PiP 桌面窗口（可拖到桌面、原生缩放、可回页面；不支持时 window.open 回退） |
| `js/sortable.js` | 列表长按拖拽排序（区内置顶分组锁定；FLIP 弹性换位动画与青色选中描边） |
| `js/views/home.js` | 主页（便签富文本与悬浮入口、置顶区可拖拽排序、四入口）、备份弹窗、置顶跳转 |
| `js/views/plans.js` | 计划表列表、表格编辑器（列号/缩放/单元格富文本/单元格低调底色）、流程图编辑器（缩放/多行箭头/单框低调底色） |
| `js/views/favorites.js` | 收藏夹列表/条目/面包屑（根区域不可置顶；「更多操作」支持移动到其他收藏夹，防循环） |
| `js/views/study.js` | 省记本：吃一堑 + 惑与解 |
| `js/views/feelings.js` | 感悟集 |
| `js/app.js` | 路由表、启动流程、`window.__APP` |
| `tests/` | `mini-test.js` + 19 个测试套件 + `tests.html` |
| `css/font-xingkai.css` `fonts/` | 内置行楷字体（马善政楷书，家族名 `RSXingkai`，SIL OFL；92 个 unicode-range 分片按需加载，file:// 可用） |
| `manifest.webmanifest` `sw.js` `icons/` | PWA（仅 http(s) 生效；sw 缓存版本改动资源后必须递增；字体分片走运行时缓存） |

## 数据与存储要点

- db 结构：`note`、`pins[{area,kind,docId}]`、`plans{tables,flowcharts}`、`favorites{rootId,nodes}`、`study{lessons,qas}`、`feelings[]`
- 表格底色：`plans.tables[].cellBg` 按 `"行:列"` 存 6 位 `#rrggbb`（`setCellBg`/`getCellBg` 校验）；删行删列时越界键清理；非法或越界键在 `normalizeTable` 载入时丢弃
- 流程图框底色：`plans.flowcharts[].nodes[].bg` 存 6 位 `#rrggbb`（`setNodeBg`/`getNodeBg` 校验）；非法值在 `normalizeFlowchart` 载入时丢弃；编辑区选中框的「底色」色盘与表格一致，导出 PDF 时按框铺色
- 富文本字段（`note`、`topic`、`question`、`answer`、表格 `cells`）可能保存净化后的 HTML；旧纯文本无需迁移，渲染层自动转义并保留换行
- 净化白名单：`b/strong/i/em/u/s/span/div/br`；仅保留 `color`、`font-size(9–40px)`、`font-weight`、`font-family(白名单)`、`font-style`、`text-decoration`；脚本、事件属性、图片等一律移除
- 自动保存：300ms 防抖；同步写 localStorage 镜像 `rsdg_mirror`；pagehide / visibilitychange 时 `saver.flush(app.db)` 兜底
- 悬浮窗状态：`localStorage['rsdg_note_float']` 保存 `{fixed,left,top,alpha,width,height}`；固定后刷新/重载自动恢复（应用内固定无法置顶其他 Windows 应用；桌面化使用 Document PiP，窗口带浏览器信息条）
- 导入备份流程：`parseBackup` → 确认框 → 原地清空 `app.db` 并 `Object.assign` → `saveNow()` → 回主页
- 删除文档必须级联清理置顶（`removePinsFor` / `deleteFavNode` 递归）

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

## 当前状态（2026-12-13）

- 9 个开发阶段 + 五轮用户评测修复全部完成；183 项测试在 file:// 与 http:// 双环境全部通过
- 已交付：四功能区（固定高度内部滚动、区内置顶、拖拽排序含弹性换位动画与青色选中描边、多选删除、富文本含加粗实时状态）+ 七类文件类型色（图标与置顶词条一致）+ 便签（富文本 + 应用内玻璃悬浮小窗：透明度/固定/拖动/拉伸 + Document PiP 桌面小窗）+ 置顶区（紧凑列表内部滚动/右键与长按取消/长按拖动排序）+ 计划表缩放与列号 + 单元格与流程图单框低调底色 + 表/图图标 + 多行箭头 + 收藏夹移动整理 + 备份导出/导入 + 图片型 PDF 导出（预览后可选下载）+ PWA 外壳
- 本轮改动：闻道录更名为感悟集（标题、图标「悟」、新建默认名同步，旧数据文件名保留）；表格/流程图导出改为图片型 PDF，仅以文档名作文件名；便签占位文案改为「记录当前需时刻提醒自己的事……」；四个功能区新建改为命名弹窗，可取消放弃或完成后回到功能区页面；流程图每个框可选择底色，编辑与导出同步
- 待办候选：悬浮窗在真实浏览器手动验收；拖拽动画若不满意可回退提交 `3dffe6b`；需要时再做独立 exe（Electron/Tauri，可真正置顶其他应用）；iPhone 阶段（暂缓）
- 桌面快捷方式：用户可按需自建 `msedge --app=file:///...index.html` 快捷方式（图标用 `icons/` 内 PNG）
