// 本地演练：用真实 SQLite（node:sqlite）模拟 Cloudflare D1，跑 cloudflare/_worker.js 的全部路由逻辑
// （注册/登录/会话/快照存取/冲突/限流/来源校验/原生壳令牌与 CORS/静态资源透传），
// 外加「不依附原托管平台」「版本号一致」的静态守卫。
// 运行：ELECTRON_RUN_AS_NODE=1 "D:/Microsoft VS Code/Code.exe" dev/server-check.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker, { createApplication, createD1Db, SESSION_COOKIE, PBKDF2_ITERATIONS } from '../cloudflare/_worker.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

let passed = 0;
function ok(name, cond) { assert.ok(cond, name); passed += 1; console.log('ok -', name); }

// 站点地址以 js/config.js 为唯一来源
const configSrc = read('../js/config.js');
const originMatch = configSrc.match(/SITE_ORIGIN:\s*'([^']+)'/);
const ORIGIN = originMatch ? originMatch[1] : '';
ok('站点地址来自 js/config.js 且不依附原托管平台',
  /^https:\/\/[a-z0-9.-]+\.[a-z]+$/.test(ORIGIN) && !/qoder/i.test(ORIGIN));

// ---- 真实 SQLite 模拟 Cloudflare D1：prepare(sql).bind(...).all() → { results } ----
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(read('../cloudflare/schema.sql'));

function createD1Shim(db) {
  const run = (sql, args) => ({ results: db.prepare(sql).all(...args), success: true, meta: {} });
  return {
    prepare(sql) {
      return {
        bind(...args) { return { all: async () => run(sql, args) }; },
        all: async () => run(sql, []),
      };
    },
  };
}

const d1 = createD1Shim(sqlite);
const db = createD1Db(d1);
const handle = createApplication({ db });
const dump = (table) => sqlite.prepare(`SELECT * FROM ${table}`).all();

function req(path, { method = 'GET', body, cookie, auth, origin = ORIGIN } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (origin) headers.origin = origin;
  if (cookie) headers.cookie = cookie;
  if (auth) headers.authorization = auth;
  return new Request(ORIGIN + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const call = (path, opts) => handle(req(path, opts));
const bodyOf = async (res) => JSON.parse(await res.text());
const cookieOf = (res) => {
  const raw = res.headers.get('set-cookie') || '';
  const m = raw.match(new RegExp(SESSION_COOKIE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '=([^;]*)'));
  return m && m[1] ? SESSION_COOKIE + '=' + m[1] : null;
};

const PASS = 'correct-horse-battery-1';

// 健康检查
{
  const res = await call('/api/health');
  ok('health 200', res.status === 200 && (await bodyOf(res)).ok === true);
}

// 注册
let cookieA;
{
  const res = await call('/api/register', { method: 'POST', body: { email: '  User@Example.COM ', password: PASS } });
  const body = await bodyOf(res);
  ok('注册 201 且邮箱规范化', res.status === 201 && body.user.email === 'user@example.com');
  const rawCookie = res.headers.get('set-cookie') || '';
  ok('注册下发 __Host- 会话 Cookie（HttpOnly/Secure/SameSite=Lax）',
    rawCookie.startsWith(SESSION_COOKIE + '=') && /HttpOnly/.test(rawCookie) && /Secure/.test(rawCookie) && /SameSite=Lax/.test(rawCookie) && /Path=\//.test(rawCookie));
  cookieA = cookieOf(res);
  ok('注册下发会话 Cookie', !!cookieA);
  const users = dump('users');
  ok('库中无明文口令', users.length === 1 && !JSON.stringify(users).includes(PASS));
  ok('口令迭代次数为 Workers 上限内（' + PBKDF2_ITERATIONS + '）', users[0].password_iterations === 100000 && PBKDF2_ITERATIONS <= 100000);
  const sessions = dump('sessions');
  ok('会话表只存摘要', sessions.length === 1 && /^[0-9a-f]{64}$/.test(sessions[0].token_digest));
}
{
  const res = await call('/api/register', { method: 'POST', body: { email: 'user@example.com', password: PASS } });
  ok('重复注册 409 email_taken', res.status === 409 && (await bodyOf(res)).error === 'email_taken');
}
{
  const r1 = await call('/api/register', { method: 'POST', body: { email: 'not-an-email', password: PASS } });
  ok('非法邮箱 400', r1.status === 400);
  const r2 = await call('/api/register', { method: 'POST', body: { email: 'a@b.co', password: 'short' } });
  ok('过短密码 400', r2.status === 400);
}

// 登录与失败路径
{
  const r1 = await call('/api/login', { method: 'POST', body: { email: 'user@example.com', password: 'wrong-password-xx' } });
  ok('错误密码 401 invalid_credentials', r1.status === 401 && (await bodyOf(r1)).error === 'invalid_credentials');
  const r2 = await call('/api/login', { method: 'POST', body: { email: 'nobody@example.com', password: PASS } });
  ok('不存在账号同码 401', r2.status === 401 && (await bodyOf(r2)).error === 'invalid_credentials');
  const r3 = await call('/api/login', { method: 'POST', body: { email: 'user@example.com', password: PASS } });
  ok('正确登录 200', r3.status === 200);
  cookieA = cookieOf(r3);
}

// 会话与当前用户
{
  const r1 = await call('/api/me');
  ok('未登录 me 401', r1.status === 401 && (await bodyOf(r1)).error === 'login_required');
  const r2 = await call('/api/me', { cookie: cookieA });
  ok('已登录 me 返回邮箱', r2.status === 200 && (await bodyOf(r2)).user.email === 'user@example.com');
  const r3 = await call('/api/me', { cookie: SESSION_COOKIE + '=' + 'x'.repeat(43) });
  ok('伪造 Cookie 401 并清除', r3.status === 401 && (r3.headers.get('set-cookie') || '').includes('Max-Age=0'));
}

// 快照：未登录 / 空 / 首传 / 更新 / 冲突
{
  const r0 = await call('/api/snapshot');
  ok('未登录读快照 401', r0.status === 401);
  const r1 = await call('/api/snapshot', { cookie: cookieA });
  ok('无存档返回 null', r1.status === 200 && (await bodyOf(r1)).snapshot === null);

  const snap1 = { ciphertext: 'QUJDRAEFGH', schemaVersion: 1, updatedAt: 1000, baseUpdatedAt: null };
  const r2 = await call('/api/snapshot', { method: 'PUT', cookie: cookieA, body: snap1 });
  ok('首传 201', r2.status === 201 && (await bodyOf(r2)).updatedAt === 1000);
  const r3 = await call('/api/snapshot', { cookie: cookieA });
  const got = (await bodyOf(r3)).snapshot;
  ok('读回密文与时间戳', got.ciphertext === snap1.ciphertext && got.updatedAt === 1000 && got.schemaVersion === 1);
  ok('快照表只存密文（客户端加密后原样落库）', dump('snapshots')[0].ciphertext === 'QUJDRAEFGH' && typeof dump('snapshots')[0].updated_at === 'number');

  const snap2 = { ciphertext: 'ZZZZYYYY', schemaVersion: 1, updatedAt: 2000, baseUpdatedAt: 1000 };
  const r4 = await call('/api/snapshot', { method: 'PUT', cookie: cookieA, body: snap2 });
  ok('基于正确时间戳更新 200', r4.status === 200);

  const stale = { ciphertext: 'STALE', schemaVersion: 1, updatedAt: 3000, baseUpdatedAt: 1000 };
  const r5 = await call('/api/snapshot', { method: 'PUT', cookie: cookieA, body: stale });
  const b5 = await bodyOf(r5);
  ok('过期基线 409 冲突且带当前时间戳', r5.status === 409 && b5.error === 'snapshot_conflict' && b5.currentUpdatedAt === 2000);
  const r6 = await call('/api/snapshot', { cookie: cookieA });
  ok('冲突后数据未被覆盖', (await bodyOf(r6)).snapshot.ciphertext === 'ZZZZYYYY');

  const r7 = await call('/api/snapshot', { method: 'PUT', cookie: cookieA, body: { ...snap2, baseUpdatedAt: null } });
  ok('已有存档时 baseUpdatedAt=null 409', r7.status === 409);

  const r8 = await call('/api/snapshot', { method: 'PUT', cookie: cookieA, body: { ciphertext: 'bad chars!', schemaVersion: 1, updatedAt: 4000, baseUpdatedAt: 2000 } });
  ok('非法密文字符 400', r8.status === 400);
  const r9 = await call('/api/snapshot', { method: 'PUT', cookie: cookieA, body: { ciphertext: 'QUJD', schemaVersion: 0, updatedAt: 4000, baseUpdatedAt: 2000 } });
  ok('非法 schemaVersion 400', r9.status === 400);
  const r10 = await handle(new Request(ORIGIN + '/api/snapshot', {
    method: 'PUT',
    headers: { 'content-type': 'text/plain', origin: ORIGIN, cookie: cookieA },
    body: '{"ciphertext":"QUJD"}',
  }));
  ok('非 JSON 请求头 400', r10.status === 400);
}

// 双云存档槽：auto（自动上传）/ manual（主动上传）相互独立；不带 slot 的旧客户端默认 auto
{
  const uid = dump('users').find((u) => u.email === 'user@example.com').id;
  const r1 = await call('/api/snapshot?slot=manual', { cookie: cookieA });
  ok('未上传时主动存档为空（与已有自动存档互不影响）', r1.status === 200 && (await bodyOf(r1)).snapshot === null);
  const r2 = await call('/api/snapshot?slot=auto', { cookie: cookieA });
  const b2 = await bodyOf(r2);
  ok('显式 slot=auto 读到自动存档', r2.status === 200 && !!b2.snapshot && b2.snapshot.ciphertext === 'ZZZZYYYY' && b2.snapshot.updatedAt === 2000);

  const snapM = { ciphertext: 'TUFTVUFM', schemaVersion: 1, updatedAt: 2500, baseUpdatedAt: null };
  const r3 = await call('/api/snapshot?slot=manual', { method: 'PUT', cookie: cookieA, body: snapM });
  ok('主动存档首传 201', r3.status === 201 && (await bodyOf(r3)).updatedAt === 2500);
  const r4 = await call('/api/snapshot?slot=manual', { cookie: cookieA });
  const gotM = (await bodyOf(r4)).snapshot;
  ok('读回主动存档密文与时间戳', !!gotM && gotM.ciphertext === 'TUFTVUFM' && gotM.updatedAt === 2500 && gotM.schemaVersion === 1);
  const r5 = await call('/api/snapshot', { cookie: cookieA });
  const gotA = (await bodyOf(r5)).snapshot;
  ok('主动存档写入不覆盖自动存档', !!gotA && gotA.ciphertext === 'ZZZZYYYY' && gotA.updatedAt === 2000);
  const mine = dump('snapshots').filter((x) => x.user_id === uid);
  ok('快照表按 (user_id, slot) 各存一行', mine.length === 2
    && mine.filter((x) => x.slot === 'auto').length === 1 && mine.filter((x) => x.slot === 'manual').length === 1);

  const r6 = await call('/api/snapshot?slot=manual', { method: 'PUT', cookie: cookieA, body: { ciphertext: 'TUFTVVBG', schemaVersion: 1, updatedAt: 2600, baseUpdatedAt: 2500 } });
  ok('主动存档基于正确时间戳更新 200', r6.status === 200);
  const r7 = await call('/api/snapshot?slot=manual', { method: 'PUT', cookie: cookieA, body: { ciphertext: 'TUFTV0xE', schemaVersion: 1, updatedAt: 2700, baseUpdatedAt: 2500 } });
  const b7 = await bodyOf(r7);
  ok('主动存档过期基线 409 且当前时间戳为 2600', r7.status === 409 && b7.error === 'snapshot_conflict' && b7.currentUpdatedAt === 2600);
  const r8 = await call('/api/snapshot?slot=manual', { method: 'PUT', cookie: cookieA, body: { ciphertext: 'TUFTV0xE', schemaVersion: 1, updatedAt: 2700, baseUpdatedAt: null } });
  ok('主动存档已有数据时 baseUpdatedAt=null 409', r8.status === 409);
  const r9 = await call('/api/snapshot?slot=auto', { method: 'PUT', cookie: cookieA, body: { ciphertext: 'QQQQQQQQ', schemaVersion: 1, updatedAt: 2800, baseUpdatedAt: 2000 } });
  ok('自动存档仍可按自己的基线更新（两槽基线独立）', r9.status === 200);

  const r10 = await call('/api/snapshot?slot=evil', { cookie: cookieA });
  ok('非法 slot 读 400 invalid_slot', r10.status === 400 && (await bodyOf(r10)).error === 'invalid_slot');
  const r11 = await call('/api/snapshot?slot=evil', { method: 'PUT', cookie: cookieA, body: snapM });
  ok('非法 slot 写 400 且不落库', r11.status === 400 && dump('snapshots').every((x) => x.slot === 'auto' || x.slot === 'manual'));
  const r12 = await call('/api/snapshot?slot=manual&slot=auto', { cookie: cookieA });
  ok('重复 slot 参数 400', r12.status === 400);
  const r13 = await call('/api/snapshot?slot=', { cookie: cookieA });
  ok('空 slot 参数 400', r13.status === 400);
}

// 迁移脚本：旧单档库（user_id 单主键）执行 migrate-1.5.0.sql 后旧快照归入自动存档槽
{
  const oldDb = new DatabaseSync(':memory:');
  oldDb.exec('CREATE TABLE snapshots (user_id TEXT PRIMARY KEY, ciphertext TEXT NOT NULL, schema_version INTEGER NOT NULL, updated_at INTEGER NOT NULL);');
  oldDb.prepare('INSERT INTO snapshots (user_id, ciphertext, schema_version, updated_at) VALUES (?, ?, ?, ?)').run('u-legacy', 'TEVHQUNZ', 1, 1234);
  oldDb.exec(read('../cloudflare/migrate-1.5.0.sql'));
  const migrated = oldDb.prepare('SELECT * FROM snapshots').all();
  ok('迁移脚本：旧快照归入自动存档槽（slot=auto）并保留密文与时间戳',
    migrated.length === 1 && migrated[0].user_id === 'u-legacy' && migrated[0].slot === 'auto'
    && migrated[0].ciphertext === 'TEVHQUNZ' && migrated[0].updated_at === 1234);
  oldDb.prepare('INSERT INTO snapshots (user_id, slot, ciphertext, schema_version, updated_at) VALUES (?, ?, ?, ?, ?)').run('u-legacy', 'manual', 'TUFOVUFM', 1, 2345);
  const both = oldDb.prepare('SELECT slot FROM snapshots WHERE user_id = ? ORDER BY slot').all('u-legacy');
  ok('迁移后同一用户可并存自动/主动两份存档', both.length === 2 && both[0].slot === 'auto' && both[1].slot === 'manual');
  const cols = (d, t) => d.prepare('PRAGMA table_info(' + t + ')').all().map((c) => c.name + (c.pk ? '*' + c.pk : '')).join(',');
  ok('迁移后的表结构与 schema.sql 新建表一致', cols(oldDb, 'snapshots') === cols(sqlite, 'snapshots') && cols(oldDb, 'snapshots').includes('slot*'));
  ok('迁移脚本无残留临时表', oldDb.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().every((t) => t.name === 'snapshots'));
}

// 用户隔离
{
  const res = await call('/api/register', { method: 'POST', body: { email: 'other@example.com', password: PASS } });
  const cookieB = cookieOf(res);
  const r1 = await call('/api/snapshot', { cookie: cookieB });
  ok('另一用户看不到他人快照', r1.status === 200 && (await bodyOf(r1)).snapshot === null);
  const r2 = await call('/api/snapshot', { method: 'PUT', cookie: cookieB, body: { ciphertext: 'T1RIRVI', schemaVersion: 1, updatedAt: 5000, baseUpdatedAt: 1000 } });
  ok('另一用户带他人基线首传按冲突处理', r2.status === 409 && (await bodyOf(r2)).currentUpdatedAt === null);
}

// 退出
{
  const r1 = await call('/api/logout', { method: 'POST', cookie: cookieA });
  ok('退出 200 且清 Cookie', r1.status === 200 && (r1.headers.get('set-cookie') || '').includes('Max-Age=0'));
  const r2 = await call('/api/me', { cookie: cookieA });
  ok('退出后旧会话失效', r2.status === 401);
}

// 来源与方法校验
{
  const r1 = await call('/api/login', { method: 'POST', origin: null, body: { email: 'user@example.com', password: PASS } });
  ok('无 Origin 的写请求 403', r1.status === 403);
  const r2 = await call('/api/login', { method: 'POST', origin: 'https://evil.example', body: { email: 'user@example.com', password: PASS } });
  ok('跨站 Origin 403 且不返回 CORS 放行头', r2.status === 403 && r2.headers.get('access-control-allow-origin') === null);
  const r3 = await call('/api/register');
  ok('GET register 405', r3.status === 405);
  const r4 = await call('/api/nothing');
  ok('未知路径 404', r4.status === 404);
  const r5 = await call('/api/login', { method: 'POST', body: { email: 'user@example.com', password: PASS } });
  ok('同源写请求带本页 CORS 回显', r5.status === 200 && r5.headers.get('access-control-allow-origin') === ORIGIN);
}

// 限流：同邮箱连续失败登录到上限
{
  let last;
  for (let i = 0; i < 10; i += 1) {
    last = await call('/api/login', { method: 'POST', body: { email: 'limit@example.com', password: 'wrong-password-xx' } });
  }
  ok('第 10 次失败仍 401（配额内）', last.status === 401);
  const r = await call('/api/login', { method: 'POST', body: { email: 'limit@example.com', password: 'wrong-password-xx' } });
  const b = await bodyOf(r);
  ok('超出窗口配额 429 且带 retry-after', r.status === 429 && b.error === 'rate_limited' && Number(r.headers.get('retry-after')) > 0);
  ok('限流计数持久化在 auth_limiter 表', dump('auth_limiter').some((row) => row.key === 'login:limit@example.com' && row.attempt_count >= 10));
}

// 原生壳：令牌认证与 CORS 白名单
{
  const reg = await call('/api/register', { method: 'POST', body: { email: 'token@example.com', password: PASS } });
  const regBody = await bodyOf(reg);
  const token = regBody.sessionToken;
  ok('注册返回 43 位会话令牌', reg.status === 201 && /^[A-Za-z0-9_-]{43}$/.test(token || ''));
  const bearer = 'Bearer ' + token;

  const r1 = await call('/api/me', { auth: bearer, origin: 'https://app.wyjdsh' });
  ok('Windows 虚拟主机来源 Bearer me 200', r1.status === 200 && (await bodyOf(r1)).user.email === 'token@example.com');
  ok('跨域响应带 CORS 头', r1.headers.get('access-control-allow-origin') === 'https://app.wyjdsh');

  const r2 = await call('/api/snapshot', { method: 'PUT', auth: bearer, origin: 'capacitor://localhost', body: { ciphertext: 'VE9LRU4', schemaVersion: 1, updatedAt: 9000, baseUpdatedAt: null } });
  ok('Capacitor 来源 Bearer 首传 201', r2.status === 201);
  const r3 = await call('/api/snapshot', { auth: bearer, origin: 'ionic://localhost' });
  ok('iOS 来源 Bearer 读回快照', r3.status === 200 && (await bodyOf(r3)).snapshot.ciphertext === 'VE9LRU4');

  const r4 = await call('/api/snapshot', { method: 'OPTIONS', origin: 'capacitor://localhost' });
  ok('预检 204 且允许 authorization 头', r4.status === 204 && (r4.headers.get('access-control-allow-headers') || '').includes('authorization'));
  const r5 = await call('/api/snapshot', { method: 'OPTIONS', origin: 'https://evil.example' });
  ok('非白名单预检 403', r5.status === 403);

  const r6 = await call('/api/snapshot', { method: 'PUT', origin: 'https://app.wyjdsh', body: { ciphertext: 'QUJD', schemaVersion: 1, updatedAt: 9100, baseUpdatedAt: 9000 } });
  ok('白名单来源无令牌写 401', r6.status === 401);
  const r7 = await call('/api/me', { auth: 'Bearer ' + 'x'.repeat(43), origin: 'https://app.wyjdsh' });
  ok('伪造令牌 401', r7.status === 401);
  const r8 = await call('/api/me', { auth: 'Basic abc', origin: 'https://app.wyjdsh' });
  ok('非 Bearer 认证头 400', r8.status === 400);
  const r9 = await call('/api/me', { auth: bearer, cookie: SESSION_COOKIE + '=' + 'x'.repeat(43), origin: 'https://app.wyjdsh' });
  ok('Bearer 优先于 Cookie', r9.status === 200);

  const r10 = await call('/api/logout', { method: 'POST', auth: bearer, origin: 'https://app.wyjdsh' });
  ok('Bearer 退出 200', r10.status === 200);
  const r11 = await call('/api/me', { auth: bearer, origin: 'https://app.wyjdsh' });
  ok('退出后令牌失效', r11.status === 401);

  const login = await call('/api/login', { method: 'POST', body: { email: 'token@example.com', password: PASS } });
  ok('登录也返回会话令牌', login.status === 200 && /^[A-Za-z0-9_-]{43}$/.test((await bodyOf(login)).sessionToken || ''));
}

// Worker 入口：/api 走路由，其余交给静态资源；version.json 与 releases.json 开放跨域可读
{
  const ASSETS = {
    async fetch(request) {
      const u = new URL(request.url);
      return new Response('asset:' + u.pathname, { status: 200, headers: { 'content-type': 'text/plain' } });
    },
  };
  const env = { DB: d1, ASSETS };
  const w1 = await worker.fetch(new Request(ORIGIN + '/api/health'), env);
  ok('Worker 入口：/api/health 由路由处理', w1.status === 200 && (await bodyOf(w1)).ok === true);
  const w2 = await worker.fetch(new Request(ORIGIN + '/index.html'), env);
  ok('Worker 入口：静态资源原样透传', w2.status === 200 && (await w2.text()) === 'asset:/index.html' && w2.headers.get('access-control-allow-origin') === null);
  const w3 = await worker.fetch(new Request(ORIGIN + '/version.json?ts=1'), env);
  ok('Worker 入口：version.json 带 CORS * 且 no-store', w3.status === 200
    && w3.headers.get('access-control-allow-origin') === '*'
    && (w3.headers.get('cache-control') || '').includes('no-store'));
  const w4 = await worker.fetch(new Request(ORIGIN + '/download/releases.json?ts=1'), env);
  ok('Worker 入口：releases.json 带 CORS * 且 no-store', w4.status === 200
    && w4.headers.get('access-control-allow-origin') === '*'
    && (w4.headers.get('cache-control') || '').includes('no-store'));
  const w5 = await worker.fetch(new Request(ORIGIN + '/api/nothing'), env);
  ok('Worker 入口：未知 API 404', w5.status === 404);
}

// D1 适配层：标识符白名单（表名/列名不可注入），写操作必须带条件
{
  assert.throws(() => db.from('users; DROP TABLE users'), /invalid_table/, '非法表名必须抛错');
  assert.throws(() => db.from('users').select('*').eq('id; --', 'x'), /invalid_column/, '非法列名必须抛错');
  const badSelect = await db.from('users').select('id; DROP TABLE users').limit(1);
  ok('非法选择列返回错误结果而不是执行 SQL', badSelect.data === null && !!badSelect.error && dump('users').length >= 1);
  const noFilter = await db.from('users').update({ email: 'x@y.co' });
  ok('无条件 UPDATE 被拒绝', noFilter.data === null && !!noFilter.error && dump('users').some((u) => u.email === 'user@example.com'));
  const noFilterDel = await db.from('sessions').delete();
  ok('无条件 DELETE 被拒绝', noFilterDel.data === null && !!noFilterDel.error && dump('sessions').length >= 1);
}

// 去 Qoder 依附：前端源码不得再引用原托管平台地址或 /functions 网关
{
  const files = ['../js/config.js', '../js/sync.js', '../js/update.js', '../js/download.js', '../sw.js',
    '../index.html', '../download/page.js', '../download/index.html', '../cloudflare/_worker.js'];
  const dirty = files.filter((f) => /qoder\.zone|puzjit4zg4a|\/functions\/v1/i.test(read(f)));
  ok('应用与后端源码不含原托管平台地址（' + files.length + ' 个文件）', dirty.length === 0);

  const syncSrc = read('../js/sync.js');
  ok('云存档接口由 RS.config 派生的自有 /api', syncSrc.includes("RS.config.SITE_ORIGIN + '/api'") && syncSrc.includes("'Authorization'") && syncSrc.includes('Bearer '));
  const updSrc = read('../js/update.js');
  ok('更新检查读取自有站点 version.json', updSrc.includes("RS.config.SITE_ORIGIN + '/version.json") && updSrc.includes("RS.config.SITE_ORIGIN + '/download/index.html'"));
  const dlIndex = read('../download/index.html');
  const dlPage = read('../download/page.js');
  const dlCss = read('../download/page.css');
  ok('下载中心免登录：无登录表单与会员栏，页面加载直接读取 releases.json',
    !/login-view|member-view|type="password"|btn-login|btn-register|btn-logout|who-email/.test(dlIndex)
    && !/\/api\b|API_BASE|\/login|\/register|\/logout|\/me\b|checkSession/.test(dlPage)
    && dlPage.includes("fetch('releases.json?ts='") && dlPage.includes('loadReleases();')
    && dlIndex.includes('id="platforms"') && dlIndex.includes('id="latest-version"'));
  ok('下载中心免登录：登录样式已清理且页面如实披露公开直链',
    !/\.login-card|\.field|\.who\b|\.msg\b|--danger/.test(dlCss)
    && dlIndex.includes('免登录') && dlIndex.includes('公开直链') && dlPage.includes('download>'));
  const kitZipPath = new URL('../download/【我要记点事】开发提示词及文件.zip', import.meta.url);
  ok('下载中心提供「开发提示词及文件」压缩包，并标明解压后喂给 AI 自行修改',
    existsSync(kitZipPath) && statSync(kitZipPath).size > 100000
    && dlIndex.includes('href="【我要记点事】开发提示词及文件.zip"')
    && dlIndex.includes('喂给 AI') && dlIndex.includes('自行修改'));
  const swSrc = read('../sw.js');
  ok('sw 跳过 /api 响应且外壳含 config.js', swSrc.includes("url.pathname === '/api' || url.pathname.startsWith('/api/')") && swSrc.includes("'./js/config.js'"));
  const indexHtml = read('../index.html');
  ok('手机网页版禁止自动缩放页面（viewport maximum-scale=1 + user-scalable=no）',
    /name="viewport"[^>]*maximum-scale=1/.test(indexHtml) && /name="viewport"[^>]*user-scalable=no/.test(indexHtml));
  ok('PWA start_url 不指向 index.html（Pages 对 /index.html 308 → /，Safari 拒绝 sw 返回重定向响应）',
    /"start_url"\s*:\s*"\.\/"/.test(read('../manifest.webmanifest')));
  ok('旧平台 Deno 后端目录已移除', !existsSync(new URL('../server', import.meta.url)) && !existsSync(new URL('./fake-db.mjs', import.meta.url)));
  ok('Cloudflare 后端文件齐备（_worker.js / schema.sql / migrate-1.5.0.sql / README.md）',
    existsSync(new URL('../cloudflare/_worker.js', import.meta.url))
    && existsSync(new URL('../cloudflare/schema.sql', import.meta.url))
    && existsSync(new URL('../cloudflare/migrate-1.5.0.sql', import.meta.url))
    && existsSync(new URL('../cloudflare/README.md', import.meta.url)));
  const workerSrc = read('../cloudflare/_worker.js');
  ok('云存档双槽：schema 按 (user_id, slot) 联合主键，Worker 校验 slot 白名单',
    read('../cloudflare/schema.sql').includes('PRIMARY KEY (user_id, slot)')
    && workerSrc.includes("SNAPSHOT_SLOTS = ['auto', 'manual']")
    && workerSrc.includes('invalid_slot'));
  ok('云存档双槽：前端按 slot 读写，下载主动存档前先备份到自动存档、失败中止恢复',
    syncSrc.includes("'/snapshot?slot=' + slot")
    && syncSrc.includes('backupToAuto')
    && syncSrc.includes("code: 'backup_failed'")
    && syncSrc.includes('cloudManualUpdatedAt'));

  // Windows 离线自包含：宿主走 WebView2 虚拟主机加载内置 www/，安装包内嵌全部站点资源
  const hostSrc = read('../packaging/win/host.cs');
  const winBuild = read('../packaging/win/build.py');
  ok('Windows 宿主用虚拟主机 app.wyjdsh 加载内置 www',
    hostSrc.includes('SetVirtualHostNameToFolderMapping("app.wyjdsh"')
    && hostSrc.includes('Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "www")')
    && hostSrc.includes('new Uri("https://app.wyjdsh/index.html?shell=" + HostVersion)'));
  ok('Windows 宿主不再加载外部站点首页，也不再提示「首次使用需联网」',
    !/\.qoder\.zone/i.test(hostSrc) && !hostSrc.includes('首次使用需要联网'));
  ok('Windows 安装包内置全部应用资源并注入安装器版本号',
    winBuild.includes('copy_www()')
    && ['index.html', 'manifest.webmanifest', 'sw.js', 'version.json', 'css', 'js', 'fonts', 'icons', 'img']
      .every((n) => winBuild.includes("'" + n + "'"))
    && winBuild.includes('const string Version = "1.0.0";'));
  ok('Windows 壳来源 app.wyjdsh 在服务端 CORS 白名单内', read('../cloudflare/_worker.js').includes("'https://app.wyjdsh'"));

  // Android / iOS 工程同样内置全部应用资源，断网自包含（只有云存档联网）
  const allItems = ['index.html', 'manifest.webmanifest', 'sw.js', 'version.json', 'css', 'js', 'fonts', 'icons', 'img'];
  const andBuild = read('../packaging/android/build.py');
  ok('Android 工程内置全部应用资源，不再配置外部站点地址',
    andBuild.includes('copy_web()')
    && allItems.every((n) => andBuild.includes("'" + n + "'"))
    && !/qoder\.zone|puzjit4zg4a/i.test(andBuild)
    && !andBuild.includes('SITE_URL')
    && andBuild.includes("'androidScheme': 'https'"));
  ok('Android 壳本地来源 https://localhost 在服务端 CORS 白名单内', read('../cloudflare/_worker.js').includes("'https://localhost'"));
  const iosBuild = read('../packaging/ios/build.py');
  ok('iOS 工程内置全部应用资源（含 version.json 与皮肤素材 img）',
    iosBuild.includes('copy_web()') && allItems.every((n) => iosBuild.includes("'" + n + "'")));

  // Cloudflare Pages 交付：打包脚本把应用资源、下载中心、_worker.js 组装为 dist 并压成 cloudflare-pages.zip
  const cfBuildPath = new URL('../packaging/cloudflare/build.py', import.meta.url);
  const cfBuild = existsSync(cfBuildPath) ? readFileSync(cfBuildPath, 'utf8') : '';
  ok('Cloudflare 打包脚本齐备（应用资源 / Worker / 下载中心 / zip 输出）',
    cfBuild !== ''
    && allItems.every((n) => cfBuild.includes("'" + n + "'"))
    && cfBuild.includes("'cloudflare' / '_worker.js'")
    && cfBuild.includes('cloudflare-pages.zip')
    && cfBuild.includes("'migrate-1.5.0.sql'")
    && cfBuild.includes("'download' / 'releases.json'"));
  ok('Windows 构建把安装包同步到 download/（下载中心与 Cloudflare 打包共用源目录）',
    winBuild.includes("REPO / 'download'") && !/dist.{0,20}download/.test(winBuild));
  const kitPyPath = new URL('../packaging/make-dev-kit.py', import.meta.url);
  const kitPy = existsSync(kitPyPath) ? readFileSync(kitPyPath, 'utf8') : '';
  ok('开发包脚本把开发提示词与完整源码打进 zip、排除安装包/构建产物，Cloudflare 打包随 download/ 发布',
    kitPy !== '' && kitPy.includes('我要记点事-开发提示词.md') && kitPy.includes('我要记点事修改网站版')
    && ["'.git'", "'.exe'", "'.apk'", "'.zip'"].every((s) => kitPy.includes(s))
    && cfBuild.includes('【我要记点事】开发提示词及文件.zip'));

  // 开源上架材料：README 标注功能与免费声明，附 MIT LICENSE
  const readmePath = new URL('../README.md', import.meta.url);
  const readme = existsSync(readmePath) ? readFileSync(readmePath, 'utf8') : '';
  const licensePath = new URL('../LICENSE', import.meta.url);
  const license = existsSync(licensePath) ? readFileSync(licensePath, 'utf8') : '';
  ok('README 标注功能清单与免费声明，并附在线地址 / 下载中心 / 开发包链接',
    readme !== ''
    && ['便签', '置顶', '计划表', '收藏夹', '省记本', '感悟集', '皮肤系统', '云存档', 'PWA'].every((s) => readme.includes(s))
    && readme.includes('免费使用') && readme.includes('自由修改')
    && readme.includes(ORIGIN + '/') && readme.includes(ORIGIN + '/download/index.html')
    && readme.includes('【我要记点事】开发提示词及文件.zip') && readme.includes('MIT'));
  ok('仓库以 MIT License 开源（LICENSE 齐备并与 README 一致）',
    license !== '' && license.includes('MIT License') && license.includes('Permission is hereby granted')
    && readme.includes('[MIT License](LICENSE)') && readme.includes('[MIT](LICENSE)'));
}

// 版本号一致性：发版时四处必须同步，否则更新提示会错乱。
{
  const vj = JSON.parse(read('../version.json'));
  const upd = read('../js/update.js').match(/currentVersion = '([0-9.]+)'/);
  const py = read('../packaging/win/build.py').match(/VERSION = '([0-9.]+)'/);
  const cs = read('../packaging/win/host.cs').match(/HostVersion = "([0-9.]+)"/);
  ok('版本号一致（version.json / update.js / build.py / host.cs）', !!upd && !!py && !!cs
    && vj.appVersion === upd[1] && vj.appVersion === py[1] && vj.appVersion === cs[1]
    && vj.installerVersion === py[1]);
  ok('安装包地址为 1.5.0 新版（download/wyjdsh-setup-1.5.0.exe）',
    vj.installerUrl === 'download/wyjdsh-setup-' + vj.installerVersion + '.exe' && vj.installerVersion === '1.5.0');
  const rel = JSON.parse(read('../download/releases.json'));
  ok('releases.json 最新版本与 version.json 一致且链接不依附原平台',
    rel.latest === vj.appVersion && Array.isArray(rel.items) && rel.items.every((it) => typeof it.url === 'string' && !/qoder/i.test(it.url)));
  const winIt = rel.items.find((it) => it.id === 'windows');
  const andIt = rel.items.find((it) => it.id === 'android');
  ok('下载中心安装包文件名由版本号派生（wyjdsh-setup / wyjdsh.apk）',
    !!winIt && !!andIt
    && winIt.url === 'wyjdsh-setup-' + vj.installerVersion + '.exe'
    && andIt.url === 'wyjdsh-' + vj.appVersion + '.apk');
}

console.log(`\n全部通过：${passed} 项`);
