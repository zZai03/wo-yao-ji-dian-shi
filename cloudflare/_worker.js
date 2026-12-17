// 我要记点事 · 云存档后端（Cloudflare Pages Advanced Mode Worker + D1）。
// 部署：把本文件放在 Pages 输出目录根部（dist/_worker.js），在 Pages 项目
// Settings → Bindings 里绑定 D1 数据库、变量名 DB（建表语句见 cloudflare/schema.sql）。
// 路由：/api/* 由本 Worker 处理；其余路径交给静态资源 env.ASSETS；/version.json 与
// /download/releases.json 追加跨域可读头，供离线安装包（app.wyjdsh / capacitor）读取。
// 账号与会话完全自持：PBKDF2 存盐哈希、会话只存 SHA-256 摘要、快照只存客户端密文，
// 绝不读取任何平台身份、Host 头或浏览器提交的归属字段。

// ---------------- 常量与错误 ----------------

export const SESSION_COOKIE = '__Host-app_auth.session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
// Workers 的 WebCrypto 对 PBKDF2 迭代次数上限为 100000（免费套餐 CPU 也够用）。
export const PBKDF2_ITERATIONS = 100000;
export const BODY_LIMIT_BYTES = 8192;
// 整库加密快照（含图片附件）可能达到数 MB；上限按字符数计（base64url 全 ASCII）。
export const SNAPSHOT_MAX_CHARS = 8 * 1024 * 1024;
// 双云存档槽：auto = 自动上传存档，manual = 主动上传存档；不带 slot 参数的旧客户端一律视为 auto。
export const SNAPSHOT_SLOTS = ['auto', 'manual'];
export const EMAIL_MAX_CHARS = 254;
export const PASSWORD_MIN_CHARS = 8;
export const PASSWORD_MAX_BYTES = 256;

// 原生壳来源白名单：Windows WebView2 虚拟主机、Capacitor（iOS/安卓）。
// 这些来源跨域调用时不带 Cookie（无 Access-Control-Allow-Credentials），
// 只能走 Authorization 令牌认证，因此放开写请求不构成 CSRF 通道。
export const APP_ORIGINS = [
  'https://app.wyjdsh',
  'capacitor://localhost',
  'ionic://localhost',
  'http://localhost',
  'https://localhost',
];

export const LIMITS = {
  login: { maxAttempts: 10, windowMs: 15 * 60 * 1000 },
  register: { maxAttempts: 5, windowMs: 60 * 60 * 1000 },
};

export class AppError extends Error {
  constructor(code, status) {
    super(code);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
  }
}

class SessionRequired extends Error {
  constructor(state) {
    super('login_required');
    this.state = state;
  }
}

const NO_STORE = { 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer' };

function json(value, status = 200, extra = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...NO_STORE, ...extra },
  });
}

function errorJson(code, status, extra = {}) {
  return json({ error: code }, status, extra);
}

// ---------------- CORS 与来源校验 ----------------

export function corsOriginFor(request, siteOrigin) {
  const origin = request.headers.get('origin');
  if (!origin) return null;
  return origin === siteOrigin || APP_ORIGINS.includes(origin) ? origin : null;
}

export function corsHeaders(origin) {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

function withCors(response, origin) {
  if (!origin) return response;
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(corsHeaders(origin))) headers.set(k, v);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// 不安全方法必须来自站点自身或原生壳白名单（SameSite=Lax Cookie 之外的第二道 CSRF 防线）。
function requireTrustedOrigin(request, siteOrigin) {
  if (!/^https:\/\//.test(siteOrigin)) throw new AppError('application_auth_not_configured', 503);
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
  const from = request.headers.get('origin');
  if (from !== siteOrigin && !APP_ORIGINS.includes(from)) throw new AppError('origin_forbidden', 403);
}

// 按实际流读取的字节数设上限，不信任 Content-Length。
async function readJson(request, maxBytes = BODY_LIMIT_BYTES) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    throw new AppError('invalid_input', 400);
  }
  const reader = request.body?.getReader();
  if (!reader) throw new AppError('invalid_input', 400);
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) {
        await reader.cancel();
        throw new AppError('payload_too_large', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new AppError('invalid_input', 400);
  }
}

// 把数据层结果转换成业务结果：错误保留为稳定的应用错误码，不泄露底层细节。
function rows(result) {
  if (result?.error || !Array.isArray(result?.data)) throw new AppError('database_unavailable', 503);
  return result.data;
}

// ---------------- D1 适配层 ----------------
// 业务代码沿用与旧实现一致的链式数据访问风格：
//   db.from('users').select('id,email').eq('id', id).limit(1)
//   db.from('users').insertIfAbsent(row, { onConflict: 'email' }).select('id,email')
//   db.from('sessions').update(row).eq('token_digest', d).select('token_digest')
//   db.from('sessions').delete().lt('expires_at', iso)
// 只拼接白名单校验过的标识符，所有值一律走 D1 绑定参数（无 SQL 注入面）。

const IDENT_RE = /^[a-z_][a-z0-9_]*$/;

function parseColumns(columns) {
  if (columns === '*' || columns == null) return '*';
  const list = String(columns).split(',').map((s) => s.trim());
  for (const c of list) if (!IDENT_RE.test(c)) throw new Error('invalid_column');
  return list.join(', ');
}

function bindValue(v) {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v;
}

export function createD1Db(d1) {
  function from(table) {
    if (!IDENT_RE.test(table)) throw new Error('invalid_table');
    function start(kind, init) {
      const filters = [];
      const row = init && init.row ? init.row : null;
      const onConflict = !!(init && init.onConflict);
      let columns = '*';
      let maxRows = null;
      let executed = null;

      function build() {
        const where = () => (filters.length
          ? ' WHERE ' + filters.map((f) => `${f.key} ${f.op === 'eq' ? '=' : '<'} ?`).join(' AND ')
          : '');
        const filterArgs = () => filters.map((f) => f.value);
        if (kind === 'select') {
          const sql = `SELECT ${parseColumns(columns)} FROM ${table}${where()}` + (maxRows != null ? ' LIMIT ?' : '');
          const args = filterArgs();
          if (maxRows != null) args.push(bindValue(maxRows));
          return { sql, args };
        }
        const keys = Object.keys(row || {});
        for (const k of keys) if (!IDENT_RE.test(k)) throw new Error('invalid_column');
        if (kind === 'insert') {
          const verb = onConflict ? 'INSERT OR IGNORE' : 'INSERT';
          return {
            sql: `${verb} INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')}) RETURNING ${parseColumns(columns)}`,
            args: keys.map((k) => bindValue(row[k])),
          };
        }
        if (filters.length === 0) throw new Error('write_requires_filter');
        if (kind === 'update') {
          return {
            sql: `UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(', ')}${where()} RETURNING ${parseColumns(columns)}`,
            args: keys.map((k) => bindValue(row[k])).concat(filterArgs()),
          };
        }
        return { sql: `DELETE FROM ${table}${where()} RETURNING ${parseColumns(columns)}`, args: filterArgs() };
      }

      function run() {
        let built;
        try { built = build(); } catch (e) { return Promise.resolve({ data: null, error: { code: 'bad_query' } }); }
        let pending;
        try {
          const stmt = d1.prepare(built.sql);
          pending = built.args.length ? stmt.bind(...built.args).all() : stmt.all();
        } catch (e) {
          return Promise.resolve({ data: null, error: { code: 'db_error' } });
        }
        return Promise.resolve(pending).then(
          (res) => ({ data: Array.isArray(res && res.results) ? res.results : [], error: null }),
          () => ({ data: null, error: { code: 'db_error' } }),
        );
      }

      const q = {
        eq(key, value) {
          if (!IDENT_RE.test(key)) throw new Error('invalid_column');
          filters.push({ op: 'eq', key, value: bindValue(value) });
          return q;
        },
        lt(key, value) {
          if (!IDENT_RE.test(key)) throw new Error('invalid_column');
          filters.push({ op: 'lt', key, value: bindValue(value) });
          return q;
        },
        limit(count) { maxRows = count; return q; },
        select(names) { if (typeof names === 'string') columns = names; return q; },
        then(resolve, reject) { executed = executed || run(); return executed.then(resolve, reject); },
      };
      return q;
    }
    return {
      select: (columns) => { const q = start('select', null); return columns === undefined ? q : q.select(columns); },
      insertIfAbsent: (row, options) => start('insert', { row, onConflict: options && options.onConflict }),
      update: (row) => start('update', { row }),
      delete: () => start('delete', null),
    };
  }
  return { from };
}

// ---------------- 输入校验 ----------------

// 规范邮箱：去首尾空白 + 转小写；数据库在 email 上另有 UNIQUE 约束。
export function canonicalEmail(raw) {
  if (typeof raw !== 'string') throw new AppError('invalid_email', 400);
  const canonical = raw.trim().toLowerCase();
  if (!canonical || canonical.length > EMAIL_MAX_CHARS) throw new AppError('invalid_email', 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(canonical)) throw new AppError('invalid_email', 400);
  return canonical;
}

// 密码只做有界校验，绝不记录、绝不回显。长度按码点计，上限按 UTF-8 字节计。
export function validatePassword(raw) {
  if (typeof raw !== 'string') throw new AppError('invalid_password', 400);
  if ([...raw].length < PASSWORD_MIN_CHARS) throw new AppError('invalid_password', 400);
  if (new TextEncoder().encode(raw).length > PASSWORD_MAX_BYTES) throw new AppError('invalid_password', 400);
  return raw;
}

// 快照上传体：ciphertext 为客户端加密后的 base64url 不透明串；服务端不理解其内容。
export function validateSnapshotBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AppError('invalid_input', 400);
  const { ciphertext, schemaVersion, updatedAt, baseUpdatedAt } = body;
  if (typeof ciphertext !== 'string' || !ciphertext || ciphertext.length > SNAPSHOT_MAX_CHARS
    || !/^[A-Za-z0-9_-]+$/.test(ciphertext)) {
    throw new AppError('invalid_snapshot', 400);
  }
  if (!Number.isSafeInteger(schemaVersion) || schemaVersion < 1 || schemaVersion > 1000) {
    throw new AppError('invalid_snapshot', 400);
  }
  if (!Number.isSafeInteger(updatedAt) || updatedAt <= 0) throw new AppError('invalid_snapshot', 400);
  if (baseUpdatedAt !== null && (!Number.isSafeInteger(baseUpdatedAt) || baseUpdatedAt <= 0)) {
    throw new AppError('invalid_snapshot', 400);
  }
  return { ciphertext, schemaVersion, updatedAt, baseUpdatedAt };
}

// ---------------- 口令派生（PBKDF2-HMAC-SHA256） ----------------
// 只保存 salt / 派生结果 / 迭代次数，任何情况下都不保存或记录明文口令。

const PBKDF2_HASH = 'SHA-256';
const KEY_BITS = 256;
const SALT_BYTES = 16;
// 未知邮箱也要付出同等代价，避免用响应时间判断账号是否存在。
const DUMMY_SALT = new Uint8Array(SALT_BYTES);
const DUMMY_EXPECTED = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
const encoder = new TextEncoder();

function toBase64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function derive(password, salt, iterations) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: PBKDF2_HASH }, material, KEY_BITS);
  return new Uint8Array(bits);
}

// 长度不同直接返回 false（只泄露长度，不泄露内容）；同长度按位比较避免短路。
export function timingSafeEqual(left, right) {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let index = 0; index < left.length; index += 1) diff |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return diff === 0;
}

export async function hashPassword(password, iterations = PBKDF2_ITERATIONS) {
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);
  const derived = await derive(password, salt, iterations);
  return { salt: toBase64(salt), hash: toBase64(derived), iterations };
}

export async function verifyPassword(password, record) {
  const iterations = Number.isSafeInteger(record?.iterations) ? record.iterations : PBKDF2_ITERATIONS;
  // Workers 运行时 PBKDF2 上限 100000；超出说明数据并非本服务签发，直接判失败。
  if (iterations < 1 || iterations > 100000) return false;
  if (typeof record?.salt !== 'string' || typeof record?.hash !== 'string') return false;
  let salt;
  try {
    salt = fromBase64(record.salt);
  } catch {
    return false;
  }
  const derived = await derive(password, salt, iterations);
  return timingSafeEqual(toBase64(derived), record.hash);
}

// 邮箱不存在时调用，使失败路径的计算代价与真实校验一致。
export async function verifyPasswordAgainstDummy(password) {
  const derived = await derive(password, DUMMY_SALT, PBKDF2_ITERATIONS);
  return timingSafeEqual(toBase64(derived), DUMMY_EXPECTED);
}

// ---------------- 会话 ----------------
// 32 字节随机不透明令牌；数据库只保存令牌的 SHA-256 摘要、用户 ID、签发/过期时间与撤销时间。
// 明文令牌从不落库、从不记录。

const TOKEN_BYTES = 32;
const MAX_COOKIE_HEADER = 8192;

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function newSessionToken() {
  const bytes = new Uint8Array(TOKEN_BYTES);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function sessionCookie(token, maxAgeSeconds) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

// 会话令牌两种携带方式：安装包用 Authorization: Bearer（跨域无 Cookie），
// 网页版用本应用自己的 __Host- Cookie。重复或超长一律视为无效，不猜测、不回退。
function sessionTokenFrom(request) {
  const auth = request.headers.get('authorization');
  if (auth != null && auth !== '') {
    const m = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(auth);
    if (!m) throw new AppError('invalid_credentials', 400);
    return m[1];
  }
  const header = request.headers.get('cookie') ?? '';
  if (!header) return null;
  if (header.length > MAX_COOKIE_HEADER) throw new AppError('invalid_credentials', 400);
  const values = [];
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    const at = trimmed.indexOf('=');
    if (at < 1) continue;
    if (trimmed.slice(0, at).trim() === SESSION_COOKIE) values.push(trimmed.slice(at + 1));
  }
  if (values.length === 0) return null;
  if (values.length > 1) throw new AppError('invalid_credentials', 400);
  const token = values[0];
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new AppError('invalid_credentials', 400);
  return token;
}

export async function createSession(db, userId, now = Date.now()) {
  const token = newSessionToken();
  const digest = await sha256Hex(token);
  const expiresAt = new Date(now + SESSION_TTL_MS).toISOString();
  const created = rows(await db.from('sessions').insertIfAbsent({
    token_digest: digest, user_id: userId, created_at: new Date(now).toISOString(), expires_at: expiresAt,
  }, { onConflict: 'token_digest' }).select('token_digest'));
  // 32 字节随机令牌碰撞实际不会发生；真出现时不覆盖既有会话，直接失败。
  if (created.length !== 1) throw new AppError('session_unavailable', 503);
  return { token, digest, expiresAt };
}

// 每个请求都重新校验：令牌 → 摘要查库 → 未撤销且未过期才算通过。
// 返回 { state, session }，state 取值 missing | invalid | valid。
export async function validateSession(db, request, now = Date.now()) {
  const token = sessionTokenFrom(request);
  if (!token) return { state: 'missing', session: null };
  const digest = await sha256Hex(token);
  const found = rows(await db.from('sessions').select('token_digest,user_id,expires_at,revoked_at').eq('token_digest', digest).limit(1));
  if (found.length !== 1) return { state: 'invalid', session: null };
  const row = found[0];
  if (row.token_digest !== digest || typeof row.user_id !== 'string') return { state: 'invalid', session: null };
  if (row.revoked_at != null) return { state: 'invalid', session: null };
  const expiresAt = Date.parse(row.expires_at);
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return { state: 'invalid', session: null };
  return { state: 'valid', session: { digest, userId: row.user_id, expiresAt } };
}

// 先撤销数据库中的会话，再由调用方清除 Cookie。
// 谓词只用主键摘要，重复撤销是幂等的（同一个值再写一次）。
export async function revokeSession(db, digest, now = Date.now()) {
  const revoked = rows(await db.from('sessions').update({ revoked_at: new Date(now).toISOString() })
    .eq('token_digest', digest).select('token_digest'));
  return revoked.length === 1;
}

// ---------------- 限流 ----------------
// 按邮箱持久化的登录/注册限流器：计数保存在数据库里（跨实例、跨重启），
// 用「带谓词的更新」做 CAS：观察到的 (window_started_at, attempt_count) 作为同一次写入的谓词，
// 谓词不匹配说明写入未生效，此时才允许有界重试；结果未知绝不重试、绝不重放。

const MAX_CAS_ATTEMPTS = 24;
const bucketKey = (scope, email) => `${scope}:${email}`;
const iso = (ms) => new Date(ms).toISOString();

async function readBucket(db, key) {
  return rows(await db.from('auth_limiter').select('key,window_started_at,attempt_count').eq('key', key).limit(1));
}

// 尝试消费一次配额。allowed=false 时附带 retryAfterMs。
export async function consume(db, scope, email, now = Date.now()) {
  const limit = LIMITS[scope];
  if (!limit) throw new AppError('limiter_unavailable', 503);
  const key = bucketKey(scope, email);

  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt += 1) {
    const found = await readBucket(db, key);

    if (found.length === 0) {
      // 首次出现该键：唯一主键上的「插入或忽略」是原子判定，并发时只有一个写入者成功。
      const inserted = rows(await db.from('auth_limiter').insertIfAbsent({
        key, window_started_at: iso(now), attempt_count: 1,
      }, { onConflict: 'key' }).select('key'));
      if (inserted.length === 1) return { allowed: true, remaining: limit.maxAttempts - 1 };
      continue;
    }

    const row = found[0];
    const startedAt = Date.parse(row.window_started_at);
    const count = row.attempt_count;
    if (typeof row.window_started_at !== 'string' || !Number.isSafeInteger(count) || count < 0) {
      throw new AppError('limiter_unavailable', 503);
    }

    if (!Number.isFinite(startedAt) || now - startedAt >= limit.windowMs) {
      // 窗口过期：以观察到的窗口起点为谓词重置，避免与并发写入互相覆盖。
      const reset = rows(await db.from('auth_limiter')
        .update({ window_started_at: iso(now), attempt_count: 1 })
        .eq('key', key).eq('window_started_at', row.window_started_at).select('key'));
      if (reset.length === 1) return { allowed: true, remaining: limit.maxAttempts - 1 };
      continue;
    }

    if (count >= limit.maxAttempts) {
      return { allowed: false, retryAfterMs: Math.max(0, startedAt + limit.windowMs - now) };
    }

    // 递增同样以观察到的 (窗口起点, 计数) 为谓词：不匹配说明计数已被推进，重新读取后再判断。
    const incremented = rows(await db.from('auth_limiter')
      .update({ attempt_count: count + 1 })
      .eq('key', key).eq('window_started_at', row.window_started_at).eq('attempt_count', count)
      .select('key'));
    if (incremented.length === 1) return { allowed: true, remaining: limit.maxAttempts - (count + 1) };
  }

  throw new AppError('limiter_busy', 503);
}

// ---------------- 业务路由 ----------------

const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);
const retryAfter = (result) => ({ 'retry-after': String(Math.max(1, Math.ceil(result.retryAfterMs / 1000))) });

// Cookie 存在但无效（过期 / 已撤销 / 被篡改）时顺手清掉，避免浏览器一直带着失效凭据。
function unauthorized(state) {
  return state === 'invalid'
    ? errorJson('login_required', 401, { 'set-cookie': clearSessionCookie() })
    : errorJson('login_required', 401);
}

async function requireSession(db, request) {
  const result = await validateSession(db, request);
  if (result.state !== 'valid') throw new SessionRequired(result.state);
  return result.session;
}

async function loadUser(db, userId) {
  const found = rows(await db.from('users').select('id,email').eq('id', userId).limit(1));
  if (found.length !== 1 || typeof found[0]?.email !== 'string') {
    throw new SessionRequired('invalid');
  }
  return { id: found[0].id, email: found[0].email };
}

function boundedPassword(raw) {
  if (typeof raw !== 'string' || raw.length === 0 || encoder.encode(raw).length > PASSWORD_MAX_BYTES) {
    throw new AppError('invalid_input', 400);
  }
  return raw;
}

async function register(db, request) {
  const body = await readJson(request);
  const email = canonicalEmail(body?.email);
  const password = validatePassword(body?.password);
  // 注册同样受限流约束（按规范化邮箱计数）。
  const limit = await consume(db, 'register', email);
  if (!limit.allowed) return errorJson('rate_limited', 429, retryAfter(limit));

  const existing = rows(await db.from('users').select('id').eq('email', email).limit(1));
  if (existing.length > 0) return errorJson('email_taken', 409);

  const derived = await hashPassword(password);
  const id = crypto.randomUUID();
  // 唯一性由数据库在 email 上判定：并发注册同名时只有一个写入者成功。
  const created = rows(await db.from('users').insertIfAbsent({
    id,
    email,
    password_salt: derived.salt,
    password_hash: derived.hash,
    password_iterations: derived.iterations,
    created_at: new Date().toISOString(),
  }, { onConflict: 'email' }).select('id,email'));

  if (created.length !== 1) {
    const winner = rows(await db.from('users').select('id').eq('email', email).limit(1));
    if (winner.length === 1) return errorJson('email_taken', 409);
    // 既没写成、也读不到同名记录：结果无法确认，不做任何重放。
    return errorJson('registration_unconfirmed', 503);
  }

  const { token } = await createSession(db, id);
  return json({ user: { id, email }, sessionToken: token }, 201, { 'set-cookie': sessionCookie(token, SESSION_TTL_SECONDS) });
}

async function login(db, request) {
  const body = await readJson(request);
  const email = canonicalEmail(body?.email);
  // 先消费配额：对不存在的账号同样计数，避免用失败次数探测账号是否存在。
  const limit = await consume(db, 'login', email);
  if (!limit.allowed) return errorJson('rate_limited', 429, retryAfter(limit));

  const password = boundedPassword(body?.password);
  const found = rows(await db.from('users')
    .select('id,email,password_salt,password_hash,password_iterations').eq('email', email).limit(1));

  if (found.length !== 1) {
    // 邮箱不存在时也付出同等计算代价，再返回与密码错误相同的错误码。
    await verifyPasswordAgainstDummy(password);
    return errorJson('invalid_credentials', 401);
  }

  const user = found[0];
  const ok = await verifyPassword(password, {
    salt: user.password_salt, hash: user.password_hash, iterations: user.password_iterations,
  });
  if (!ok) return errorJson('invalid_credentials', 401);

  // 成功登录不重置窗口计数：固定窗口内已消费的配额继续累计。
  const { token } = await createSession(db, user.id);
  // 顺手清理过期会话（尽力而为，失败不影响登录）。
  try {
    await db.from('sessions').delete().lt('expires_at', new Date().toISOString());
  } catch { /* 保留策略失败不阻断登录 */ }
  return json({ user: { id: user.id, email: user.email }, sessionToken: token }, 200, { 'set-cookie': sessionCookie(token, SESSION_TTL_SECONDS) });
}

async function logout(db, request) {
  const result = await validateSession(db, request);
  if (result.state === 'valid' && result.session) {
    try {
      await revokeSession(db, result.session.digest);
    } catch {
      // 撤销结果未知：保留 Cookie，让用户可以在会话仍有效时重试退出；不重放、不谎报成功。
      return errorJson('logout_unconfirmed', 503);
    }
  }
  // 先撤销数据库会话，再清除 Cookie。
  return json({ ok: true }, 200, { 'set-cookie': clearSessionCookie() });
}

function snapshotSlotOf(url) {
  const values = url.searchParams.getAll('slot');
  if (values.length === 0) return 'auto';
  if (values.length !== 1 || !SNAPSHOT_SLOTS.includes(values[0])) throw new AppError('invalid_slot', 400);
  return values[0];
}

async function readSnapshotMeta(db, userId, slot) {
  const found = rows(await db.from('snapshots').select('user_id,schema_version,updated_at')
    .eq('user_id', userId).eq('slot', slot).limit(1));
  return found.length === 1 ? found[0] : null;
}

function conflict(current) {
  return json({
    error: 'snapshot_conflict',
    currentUpdatedAt: current ? Number(current.updated_at) : null,
    currentSchemaVersion: current ? current.schema_version : null,
  }, 409);
}

async function getSnapshot(db, request, slot) {
  const session = await requireSession(db, request);
  const found = rows(await db.from('snapshots').select('ciphertext,schema_version,updated_at')
    .eq('user_id', session.userId).eq('slot', slot).limit(1));
  if (found.length !== 1) return json({ snapshot: null });
  const row = found[0];
  return json({
    snapshot: {
      ciphertext: row.ciphertext,
      schemaVersion: row.schema_version,
      updatedAt: Number(row.updated_at),
    },
  });
}

async function putSnapshot(db, request, slot) {
  const session = await requireSession(db, request);
  const body = validateSnapshotBody(await readJson(request, SNAPSHOT_MAX_CHARS + 4096));
  const current = await readSnapshotMeta(db, session.userId, slot);

  if (!current) {
    // 客户端以为云端有存档但实际没有：按冲突处理，让客户端先拉取再决定。
    if (body.baseUpdatedAt !== null) return conflict(null);
    const inserted = rows(await db.from('snapshots').insertIfAbsent({
      user_id: session.userId,
      slot,
      ciphertext: body.ciphertext,
      schema_version: body.schemaVersion,
      updated_at: body.updatedAt,
    }, { onConflict: 'user_id,slot' }).select('updated_at'));
    if (inserted.length === 1) return json({ ok: true, updatedAt: body.updatedAt }, 201);
    const winner = await readSnapshotMeta(db, session.userId, slot);
    if (winner) return conflict(winner);
    return errorJson('snapshot_unconfirmed', 503);
  }

  // 乐观并发：客户端必须基于它见过的云端时间戳写入；不匹配即冲突，绝不静默覆盖。
  if (body.baseUpdatedAt === null || Number(current.updated_at) !== body.baseUpdatedAt) {
    return conflict(current);
  }
  const updated = rows(await db.from('snapshots')
    .update({ ciphertext: body.ciphertext, schema_version: body.schemaVersion, updated_at: body.updatedAt })
    .eq('user_id', session.userId).eq('slot', slot).eq('updated_at', body.baseUpdatedAt).select('updated_at'));
  if (updated.length === 1) return json({ ok: true, updatedAt: body.updatedAt });
  const winner = await readSnapshotMeta(db, session.userId, slot);
  if (winner) return conflict(winner);
  return errorJson('snapshot_unconfirmed', 503);
}

const KNOWN_PATHS = ['/api/snapshot', '/api/me', '/api/logout', '/api/register', '/api/login', '/api/health'];

async function route(db, request) {
  const url = new URL(request.url);
  const siteOrigin = url.origin;
  const corsOrigin = corsOriginFor(request, siteOrigin);
  if (request.method === 'OPTIONS') {
    if (!corsOrigin) throw new AppError('origin_forbidden', 403);
    return new Response(null, { status: 204, headers: corsHeaders(corsOrigin) });
  }
  requireTrustedOrigin(request, siteOrigin);
  const path = url.pathname;

  if (path === '/api/health' && request.method === 'GET') return json({ ok: true });
  if (path === '/api/register' && request.method === 'POST') return register(db, request);
  if (path === '/api/login' && request.method === 'POST') return login(db, request);
  if (path === '/api/logout' && request.method === 'POST') return logout(db, request);

  if (path === '/api/me' && request.method === 'GET') {
    const session = await requireSession(db, request);
    return json({ user: await loadUser(db, session.userId) });
  }

  if (path === '/api/snapshot' && request.method === 'GET') return getSnapshot(db, request, snapshotSlotOf(url));
  if (path === '/api/snapshot' && request.method === 'PUT') return putSnapshot(db, request, snapshotSlotOf(url));

  if (KNOWN_PATHS.includes(path)) throw new AppError('method_not_allowed', 405);
  throw new AppError('not_found', 404);
}

// 依赖注入只用于本地测试（假数据库或 node:sqlite 模拟的 D1）。
export function createApplication({ db }) {
  return async function handle(request) {
    const url = new URL(request.url);
    const corsOrigin = corsOriginFor(request, url.origin);
    try {
      return withCors(await route(db, request), corsOrigin);
    } catch (error) {
      if (error instanceof SessionRequired) return withCors(unauthorized(error.state), corsOrigin);
      if (error instanceof AppError) return withCors(errorJson(error.code, error.status), corsOrigin);
      return withCors(errorJson('service_unavailable', 503), corsOrigin);
    }
  };
}

// Pages Advanced Mode 入口：/api/* 走云存档路由，其余交给静态资源。
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return createApplication({ db: createD1Db(env.DB) })(request);
    }
    if (!env.ASSETS) return new Response('Not found', { status: 404 });
    const res = await env.ASSETS.fetch(request);
    // 离线安装包（app.wyjdsh / capacitor:// / localhost）跨域读取版本清单需要 CORS 头。
    if (url.pathname === '/version.json' || url.pathname === '/download/releases.json') {
      const headers = new Headers(res.headers);
      headers.set('access-control-allow-origin', '*');
      headers.set('cache-control', 'no-store');
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    }
    return res;
  },
};
