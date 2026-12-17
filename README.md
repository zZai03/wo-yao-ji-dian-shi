# 我要记点事（人生底稿）

> 一款面向个人的工作底稿应用：便签、置顶、计划表、收藏夹、省记本、感悟集，全都装进一个纯静态、本地优先、离线可用的网页应用里。
>
> **完全免费使用，源码公开，可自由修改。**

在线使用：<https://wo-yao-ji-dian-shi.pages.dev/> ｜ 下载中心：<https://wo-yao-ji-dian-shi.pages.dev/download/index.html> ｜ GitHub 源码仓库：[zZai03/wo-yao-ji-dian-shi](https://github.com/zZai03/wo-yao-ji-dian-shi)

## 功能一览

| 模块 | 说明 |
| --- | --- |
| 便签 | 富文本便签（加粗 / 字号 / 字体 / 25 色），可弹出应用内玻璃悬浮小窗或桌面 Document PiP 小窗，与主页双向同步 |
| 置顶 | 跨功能区置顶星标，置顶区紧凑列表可长按拖拽排序，删除 / 取消自动清理 |
| 计划表 | 表格（列号、缩放、单元格富文本与低调底色）+ 流程图（缩放、多行箭头、单框底色），均可导出单页图片型 PDF |
| 收藏夹 | 树状收藏夹与条目、面包屑导航、移动到其他收藏夹（防循环） |
| 省记本 | 吃一堑（经验教训）+ 惑与解（问题与解答）两套记录 |
| 感悟集 | 随手记下的感悟卡片 |
| 皮肤系统 | 经典 6 款（青瓷 / 卡其 / 燕麦 / 陶土 / 石板 / 松墨）+ 个性 9 款（蓝天白云 / 绿色青山 / 星河宇宙 / 萌宠 / 日出印象 / 星月夜 / 黏糊小猫 / 月薪喵 / 蜡笔小新），白天 / 夜间模式，整套配色与背景艺术层 |
| 数据备份 | 一键导出 / 导入整库 JSON 备份，导入前校验并拒绝更高版本 |
| 云存档（可选） | 不登录也能完整使用；登录邮箱后以 PBKDF2 + AES-GCM 在浏览器端加密整库快照再上传，服务器只存密文；支持自动 / 主动双存档槽与冲突三选 |
| 手机网页版（PWA） | Safari / Chrome「添加到主屏幕」即用，离线外壳缓存、禁自动缩放、适配灵动岛安全区 |
| 桌面 / 安卓 | Windows 离线安装包（WebView2 内置全部资源）、Android 离线 APK（Capacitor 内置资源） |
| 其他 | 长按拖拽排序（FLIP 动画）、多选删除、图片压缩、运行时更新提醒、右下角直达下载中心 |

## 完全免费 · 自由修改

- 软件**免费使用**，无会员、无内购、无广告。
- 源码以 [MIT License](LICENSE) 公开，可自由使用、修改、分发。
- 有 bug 或想添加内容？到[下载中心](https://wo-yao-ji-dian-shi.pages.dev/download/index.html)下载「开发提示词及文件」压缩包（`【我要记点事】开发提示词及文件.zip`），解压后把整个文件夹喂给 AI（Qoder / Claude / ChatGPT 等），AI 会按包内《我要记点事-开发提示词.md》的约定（硬性约定、目录结构、测试与提交流程）自行修改并验证。

## 本地运行

- 双击 `index.html`（推荐 Chrome / Edge）即可使用，无需安装、无需联网、无需构建。
- 手机 / PWA：用任意静态服务器托管本目录后访问（`file://` 下 Service Worker 自动跳过）。
- 数据保存在浏览器本机存储（IndexedDB 优先，localStorage 兜底），刷新 / 关闭 / 重启不丢失；迁移请用应用内「备份 → 导出 / 导入」。

## 隐私与数据

- 所有内容默认只存在你自己的设备浏览器里。
- 可选云存档在离开浏览器前已在本地完成加密，服务器（Cloudflare Worker + D1）只保存密文与必要的最小账号数据，不保存密码明文。
- 下载中心免登录，安装包与源码包为公开直链。

## 测试与开发

- 打开 `tests/tests.html`，页面标题显示 `PASS` 即全部通过（当前基线 **249 项**，`file://` 与 `http://` 双环境均通过），结果对象在 `window.__TEST_RESULTS`。
- 后端 / 打包静态检查：`node dev/server-check.mjs`（当前 **110 项**）。
- 开发约定、目录结构、历史坑与发版流程全部写在 [AGENTS.md](AGENTS.md)；详细开发提示词随仓库源码与开发包一起提供。

## 目录速览

| 路径 | 职责 |
| --- | --- |
| `index.html` | 唯一入口（按顺序加载 `js/` 脚本，无打包、无 npm） |
| `js/` | 应用逻辑：`storage` `model` `richtext` `skin` `sync` `notepip` `printers` `views/` … |
| `css/` `fonts/` `icons/` `img/` | 样式、内置行楷字体、图标与皮肤素材 |
| `download/` | 免登录下载中心源目录 |
| `cloudflare/` | 自托管云存档后端（Pages Advanced Mode Worker + D1）与部署说明 |
| `packaging/` | Windows / Android / iOS / Cloudflare / 开发包打包脚本 |
| `tests/` `dev/` | 浏览器全量测试套件与本地检查脚本 |

## License

[MIT](LICENSE) © 我要记点事 contributors

源码仓库：<https://github.com/zZai03/wo-yao-ji-dian-shi>
