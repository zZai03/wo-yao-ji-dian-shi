# 人生底稿 · 项目说明（AGENTS.md）

> 任何人（包括 AI 助手）在修改本项目之前，必须先读本文件并遵守「硬性约定」。

## 这是什么

面向个人的工作底稿应用：便签、置顶速达、计划表（表格+流程图）、收藏夹、学与思（感悟教训+问答）、感与得。
**纯静态网页应用**：无登录、无网络请求、无云端；所有数据保存在本机浏览器（IndexedDB 优先，localStorage 兜底），刷新/关闭/重启不丢失。

## 快速开始

- 运行：双击 `index.html`（推荐 Chrome / Edge）
- 手机 / PWA：`python -m http.server` 等静态托管后访问（`file://` 下 Service Worker 自动跳过）
- 测试：打开 `tests/tests.html`，页面标题显示 `PASS` 即全部通过；当前基线 **83 项**；结果对象在 `window.__TEST_RESULTS`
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
| `index.html` | 唯一入口，按顺序加载 15 个脚本 |
| `css/style.css` | 全部样式（设计变量 `:root`，手机竖屏 430px 宽） |
| `js/util.js` | `RS.util`：el / uid / fmtTime / downloadText / snippet / pad2 |
| `js/storage.js` | 默认数据、`normalizeDb` 修复、三种后端（memory/localStorage/indexeddb）、`loadDb`、`createAutoSaver`（防抖保存 + 镜像 + `flush(dbIfIdle)` 兜底） |
| `js/model.js` | 全部数据操作：表格/流程图/收藏树/学与思/感与得/置顶（`AREA_KINDS` 白名单、`resolvePin`/`cleanupPins`） |
| `js/backup.js` | `makeBackupJson` / `backupFilename` / `parseBackup`（含校验与自动修复） |
| `js/flowgeom.js` | 连线裁剪（Liang-Barsky）、文本换行（打印 SVG 用） |
| `js/images.js` | 图片压缩（canvas → JPEG，长边 1600，GIF 透传） |
| `js/ui.js` | 底部弹窗、confirm/prompt/textarea 对话框、toast、页头、更多菜单 |
| `js/printers.js` | PDF 导出：`buildPrintTable` / `buildPrintFlowchart` + `#print-sheet` + `window.print()` |
| `js/components.js` | 置顶星标 `pinToggle`、附件编辑器 `attachmentsEditor`、`normUrl` |
| `js/views/home.js` | 主页（便签/置顶速达/四入口）、备份弹窗、置顶跳转 |
| `js/views/plans.js` | 计划表列表、表格编辑器、流程图编辑器 |
| `js/views/favorites.js` | 收藏夹列表/条目/面包屑 |
| `js/views/study.js` | 感悟教训 + 问答 |
| `js/views/feelings.js` | 感与得 |
| `js/app.js` | 路由表、启动流程、`window.__APP` |
| `tests/` | `mini-test.js` + 9 个测试套件 + `tests.html` |
| `manifest.webmanifest` `sw.js` `icons/` | PWA（仅 http(s) 生效） |

## 数据与存储要点

- db 结构：`note`、`pins[{area,kind,docId}]`、`plans{tables,flowcharts}`、`favorites{rootId,nodes}`、`study{lessons,qas}`、`feelings[]`
- 自动保存：300ms 防抖；同步写 localStorage 镜像 `rsdg_mirror`；pagehide / visibilitychange 时 `saver.flush(app.db)` 兜底
- 导入备份流程：`parseBackup` → 确认框 → 原地清空 `app.db` 并 `Object.assign` → `saveNow()` → 回主页
- 删除文档必须级联清理置顶（`removePinsFor` / `deleteFavNode` 递归）

## 测试与调试约定

- 测试跑在真实浏览器（file://），用 browser-use 自动化；改完代码 → 打开 tests.html → 等 `window.__TEST_RESULTS` → 全过才算完成
- 已验证环境：file:// 下 localStorage 与 IndexedDB 均可用；ES module 不可用
- 历史坑（防止回退）：
  - 对话框 action 必须**先** `done(value)` **再** `close()`，否则 onClose 的默认值会抢先结算 Promise
  - `saver.flush()` 在无待写内容时若传入当前 db 也要强制写入（备份导入/页面关闭兜底依赖此行为）
  - MCP 自动化点击对非按钮元素不稳定，测试脚本里用 DOM 事件派发代替

## 当前状态（2026-12-09）

- 9 个开发阶段全部完成；83 项测试在 file:// 与 http:// 双环境全部通过
- 已交付：四功能区 + 便签 + 置顶速达 + 备份导出/导入 + PDF 导出 + PWA 外壳（manifest/sw/图标）
- 待办候选：用户评测问题逐条修复；需要时再做独立 exe（Electron/Tauri，需安装工具链）；iPhone 阶段（暂缓）
- 桌面快捷方式：用户可按需自建 `msedge --app=file:///...index.html` 快捷方式（图标用 `icons/` 内 PNG）
