# 我要记点事 · Cloudflare 云存档后端与站点

不依赖任何托管平台身份的自有站点：静态应用（含下载中心）由 **Cloudflare Pages** 托管，
云存档接口由 Pages 的 **Advanced Mode Worker**（根目录 `_worker.js`）处理，
账号、会话、加密快照全部存在你自己的 **Cloudflare D1**（SQLite）里。
Cloudflare 免费套餐没有使用期限，无需备案，也不需要信用卡。

## 目录

| 文件 | 作用 |
| --- | --- |
| `_worker.js` | 单文件 Worker：`/api/*` 云存档路由 + 其它路径透传静态资源；`/version.json`、`/download/releases.json` 追加 `Access-Control-Allow-Origin: *` 供离线安装包读取 |
| `schema.sql` | D1 建表语句（users / sessions / snapshots / auth_limiter；snapshots 按 `(user_id, slot)` 联合主键，每用户可存 `auto` 自动存档与 `manual` 主动存档两份） |
| `migrate-1.5.0.sql` | 已有 D1 数据库升级到双云存档的一次性迁移（旧单档快照归入 `slot='auto'`，新表 `(user_id, slot)` 联合主键） |
| `README.md` | 本说明 |

接口（与前端 `js/sync.js` 对应）：`GET /api/health`、`POST /api/register`、
`POST /api/login`、`POST /api/logout`、`GET /api/me`、`GET /api/snapshot?slot=auto|manual`、
`PUT /api/snapshot?slot=auto|manual`。`slot` 缺省视为 `auto`（兼容旧客户端），非法/重复/空值返回 400 `invalid_slot`；
两个槽各自独立做乐观并发（`baseUpdatedAt`）。下载中心页为免登录静态页，不调用 `/api`。
口令用 PBKDF2-HMAC-SHA256（100000 次，Workers 运行时上限）加盐哈希；会话只存 SHA-256 摘要；
快照只存客户端 AES-GCM 加密后的不透明密文，服务器无法读取内容。

## 一次性部署步骤（约 10 分钟，全部在网页控制台完成，不用命令行）

> **状态：首次部署已于 2026-12-17 完成并线上验收**（D1 库 `wyjdsh`、Pages 项目 `wo-yao-ji-dian-shi`、绑定 `DB`→`wyjdsh`；
> `/api/health` 返回 `{"ok":true}`，注册/上传/CAS 冲突 409/退出令牌失效/重登密文一致全部实测通过，验收临时账号数据已删除）。
> **同日已升级部署 1.5.0 并线上验收**：先在 D1 Console 执行 `migrate-1.5.0.sql`（旧快照保留归入 `slot='auto'`），
> 再创建生产部署上传新 zip；双云存档两槽（auto/manual）上传/下载/缺省槽/非法槽 400/过期基线 409/退出重登一致、
> 免登录下载中心、`version.json` 与 `releases.json` 1.5.0、Windows/Android 安装包下载均实测通过（冒烟临时账号已删，线上用户数据保留）。
> 下面步骤保留作复现/迁移参考；日常发版见「之后每次发版」。

1. 注册 / 登录 <https://dash.cloudflare.com>（免费账号）。
2. 左侧 **Storage & Databases → D1 SQL Database** → **Create**，数据库名填 `wyjdsh`，创建。
3. 进入刚建好的数据库 → **Console** 标签，把 `schema.sql` 的全部内容粘贴进去点 **Execute**（建 4 张表 + `idx_sessions_expires` 索引）。
   **已有库升级到 1.5.0（双云存档）**：部署新版 zip 之前，先在同一个 D1 Console 执行一次 `migrate-1.5.0.sql`
   （旧快照表改为 `(user_id, slot)` 联合主键、旧数据归入 `slot='auto'`；新 Worker 查询 `slot` 列，未迁移会 503）。
4. 左侧 **Compute (Workers) → Workers & Pages → Create → Pages → Upload assets（Direct Upload）**。
   项目名填 `wo-yao-ji-dian-shi`（决定站点地址 `https://wo-yao-ji-dian-shi.pages.dev`），
   把部署包 `cloudflare-pages.zip`（仓库根目录，由 `python packaging/cloudflare/build.py` 生成，
   同时复制到桌面 `我要记点事\Cloudflare\`；解压后根目录就是 `index.html`、`_worker.js`、`download/` 等）
   拖进去上传，点 **Deploy site**。
5. 进入该 Pages 项目 → **Settings → Bindings（或 Functions → D1 database bindings）→ Add**：
   选 D1 数据库 `wyjdsh`，**Variable name 必须填 `DB`**；Production 与 Preview 都加上。
6. **绑定只在下次部署生效**：新版控制台已无 **Retry deployment**（部署行「管理部署」只有禁用的「删除部署」）。
   要在项目页 **更多操作（⋯）→ 创建部署 / Create deployment**，选 **生产 / Production**，重新上传同一份 zip
   （资产哈希已缓存，149 文件秒传），点 **保存并部署**。绑定生效前 `/api/login` 会返回 `{"error":"database_unavailable"}`（503）。
7. 验证：浏览器打开 `https://wo-yao-ji-dian-shi.pages.dev/api/health` 应返回 `{"ok":true}`；
   打开 `https://wo-yao-ji-dian-shi.pages.dev/` 即应用；`/download/index.html` 即下载中心（用云存档账号登录）。

## 之后每次发版

1. 在仓库根目录运行 `python packaging/cloudflare/build.py`：把应用资源、下载中心（含 `download/` 里当前版本的
   Windows 安装包与安卓 APK）、`_worker.js` 同步到 `dist/`，生成新的 `cloudflare-pages.zip`
   （同时复制到桌面 `我要记点事\Cloudflare\`，连同 `README.md`、`schema.sql`、`migrate-1.5.0.sql`）。
   其中 Windows 安装包由 `python packaging/win/build.py` 放进 `download/`，安卓 APK 由打包流程放进 `download/`。
2. 若本次改了 D1 表结构（如 1.5.0 双云存档），先在 D1 Console 执行对应迁移 SQL，再上传新 zip。
3. 打开上面的 Pages 项目 → **更多操作（⋯）→ 创建部署 / Create deployment** → 选 **生产 / Production** → 上传新 zip → **保存并部署**。
   静态资源与接口一起更新（Service Worker 版本号同步递增，手机端下次打开自动更新）。

## 换自定义域名（可选，仍不依附任何平台）

Pages 项目 → **Custom domains** → 添加你自己的域名（需已托管在 Cloudflare DNS）。
若更换了站点地址，只需改仓库里 `js/config.js` 的 `SITE_ORIGIN` 一处并重新打包即可
（前端云存档、更新检查、下载入口全部由它派生）。

## 免费额度（2026 年，个人使用绰绰有余）

- Pages：静态请求与流量不限量（免费项目上限 500 次构建/月，本项目用直传，几乎不消耗构建次数）。
- Workers（Functions）：100,000 次请求/天，单次 CPU 10ms（PBKDF2 100000 次约数毫秒）。
- D1：每天 100,000 行读、10,000 行写，5 GB 存储（个人快照每个仅几十 KB～数 MB）。

## 安全模型

- 只存 salt / 口令派生结果 / 迭代次数，绝不保存或记录明文口令。
- 会话令牌 32 字节随机、只存 SHA-256 摘要，30 天过期，退出即撤销。
- 网页版走 `__Host-` HttpOnly + SameSite=Lax Cookie；离线安装包（`https://app.wyjdsh`、`capacitor://localhost` 等白名单来源）
  跨域无 Cookie，走 `Authorization: Bearer <sessionToken>`，白名单之外不放行 CORS。
- 写请求校验 Origin（站点自身或原生壳白名单），跨站请求 403。
- 登录 / 注册按邮箱在 `auth_limiter` 表持久化限流（登录 10 次/15 分钟、注册 5 次/小时）。
- 快照上传做乐观并发（`baseUpdatedAt`），不匹配返回 409，绝不静默覆盖。
