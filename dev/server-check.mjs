// 本地演练：用假数据库跑真实路由逻辑（注册/登录/会话/快照存取/冲突/限流/来源校验）。
// 运行：ELECTRON_RUN_AS_NODE=1 "D:/Microsoft VS Code/Code.exe" dev/server-check.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFakeDb } from './fake-db.mjs';
import { createApplication } from '../server/router.mjs';
import { SESSION_COOKIE } from '../server/sessions.mjs';

const ORIGIN = 'https://wo-yao-ji-dian-shi-puzjit4zg4a.qoder.zone';
const db = createFakeDb();
const handle = createApplication({ db, origin: () => ORIGIN });

function req(path, { method = 'GET', body, cookie, auth, origin = ORIGIN } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (origin) headers.origin = origin;
  if (cookie) headers.cookie = cookie;
  if (auth) headers.authorization = auth;
  return new Request(ORIGIN + '/functions/v1/app' + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const call = (path, opts) => handle({ request: req(path, opts) });
const bodyOf = async (res) => JSON.parse(await res.text());
const cookieOf = (res) => {
  const raw = res.headers.get('set-cookie') || '';
  const m = raw.match(new RegExp(SESSION_COOKIE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '=([^;]*)'));
  return m && m[1] ? SESSION_COOKIE + '=' + m[1] : null;
};

const PASS = 'correct-horse-battery-1';
let passed = 0;
function ok(name, cond) { assert.ok(cond, name); passed += 1; console.log('ok -', name); }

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
  cookieA = cookieOf(res);
  ok('注册下发会话 Cookie', !!cookieA);
  const users = db.dump('users');
  ok('库中无明文口令', users.length === 1 && !JSON.stringify(users).includes(PASS));
  const sessions = db.dump('sessions');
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
  ok('跨站 Origin 403', r2.status === 403);
  const r3 = await call('/api/register');
  ok('GET register 405', r3.status === 405);
  const r4 = await call('/api/nothing');
  ok('未知路径 404', r4.status === 404);
}

// 限流：同邮箱连续失败登录到上限
{
  let last;
  for (let i = 0; i < 10; i += 1) {
    last = await call('/api/login', { method: 'POST', body: { email: 'limit@example.com', password: 'wrong-password-xx' } });
  }
  ok('第 10 次失败仍 401（配额内）', last.status === 401);
  const r = await call('/api/login', { method: 'POST', body: { email: 'limit@example.com', password: 'wrong-password-xx' } });
  ok('超出窗口配额 429', r.status === 429 && (await bodyOf(r)).error === 'rate_limited');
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

// 版本号一致性：发版时四处必须同步，否则更新提示会错乱。
{
  const read = function (p) { return readFileSync(new URL(p, import.meta.url), 'utf8'); };
  const vj = JSON.parse(read('../version.json'));
  const upd = read('../js/update.js').match(/currentVersion = '([0-9.]+)'/);
  const py = read('../packaging/win/build.py').match(/VERSION = '([0-9.]+)'/);
  const cs = read('../packaging/win/host.cs').match(/HostVersion = "([0-9.]+)"/);
  ok('版本号一致（version.json / update.js / build.py / host.cs）', !!upd && !!py && !!cs
    && vj.appVersion === upd[1] && vj.appVersion === py[1] && vj.appVersion === cs[1]
    && vj.installerVersion === py[1]);
}

console.log(`\n全部通过：${passed} 项`);