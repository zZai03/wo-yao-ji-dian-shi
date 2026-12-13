// 应用路由：注册 / 登录 / 退出 / 当前用户 / 加密整库快照存取。
// 应用身份一律来自本应用自己的会话校验（数据库中的会话摘要），
// 绝不使用 ctx.user、平台身份、Host 头或浏览器提交的归属字段。
// 快照密文由客户端加密，服务端只存储不透明串，不理解也不校验其内容。
import { AppError, applicationPath, corsHeaders, corsOriginFor, errorJson, json, readJson, requireTrustedOrigin, rows, withCors, SNAPSHOT_MAX_CHARS } from './http.mjs';
import { canonicalEmail, validatePassword, validateSnapshotBody } from './validate.mjs';
import { hashPassword, verifyPassword, verifyPasswordAgainstDummy } from './passwords.mjs';
import { SESSION_TTL_MS, clearSessionCookie, createSession, revokeSession, sessionCookie, validateSession } from './sessions.mjs';
import { consume } from './limiter.mjs';

const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);
const encoder = new TextEncoder();

class SessionRequired extends Error {
  constructor(state) {
    super('login_required');
    this.state = state;
  }
}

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

// 会话凭据只在服务端校验；用户资料单独读取（会话表里只有摘要、用户 ID 与时间）。
async function loadUser(db, userId) {
  const found = rows(await db.from('users').select('id,email').eq('id', userId).limit(1));
  if (found.length !== 1 || typeof found[0]?.email !== 'string') {
    throw new SessionRequired('invalid');
  }
  return { id: found[0].id, email: found[0].email };
}

function boundedPassword(raw) {
  if (typeof raw !== 'string' || raw.length === 0 || encoder.encode(raw).length > 256) {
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

async function readSnapshotMeta(db, userId) {
  const found = rows(await db.from('snapshots').select('user_id,schema_version,updated_at')
    .eq('user_id', userId).limit(1));
  return found.length === 1 ? found[0] : null;
}

function conflict(current) {
  return json({
    error: 'snapshot_conflict',
    currentUpdatedAt: current ? Number(current.updated_at) : null,
    currentSchemaVersion: current ? current.schema_version : null,
  }, 409);
}

async function getSnapshot(db, request) {
  const session = await requireSession(db, request);
  const found = rows(await db.from('snapshots').select('ciphertext,schema_version,updated_at')
    .eq('user_id', session.userId).limit(1));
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

async function putSnapshot(db, request) {
  const session = await requireSession(db, request);
  const body = validateSnapshotBody(await readJson(request, SNAPSHOT_MAX_CHARS + 4096));
  const current = await readSnapshotMeta(db, session.userId);

  if (!current) {
    // 客户端以为云端有存档但实际没有：按冲突处理，让客户端先拉取再决定。
    if (body.baseUpdatedAt !== null) return conflict(null);
    const inserted = rows(await db.from('snapshots').insertIfAbsent({
      user_id: session.userId,
      ciphertext: body.ciphertext,
      schema_version: body.schemaVersion,
      updated_at: body.updatedAt,
    }, { onConflict: 'user_id' }).select('updated_at'));
    if (inserted.length === 1) return json({ ok: true, updatedAt: body.updatedAt }, 201);
    const winner = await readSnapshotMeta(db, session.userId);
    if (winner) return conflict(winner);
    return errorJson('snapshot_unconfirmed', 503);
  }

  // 乐观并发：客户端必须基于它见过的云端时间戳写入；不匹配即冲突，绝不静默覆盖。
  if (body.baseUpdatedAt === null || Number(current.updated_at) !== body.baseUpdatedAt) {
    return conflict(current);
  }
  const updated = rows(await db.from('snapshots')
    .update({ ciphertext: body.ciphertext, schema_version: body.schemaVersion, updated_at: body.updatedAt })
    .eq('user_id', session.userId).eq('updated_at', body.baseUpdatedAt).select('updated_at'));
  if (updated.length === 1) return json({ ok: true, updatedAt: body.updatedAt });
  const winner = await readSnapshotMeta(db, session.userId);
  if (winner) return conflict(winner);
  return errorJson('snapshot_unconfirmed', 503);
}

async function route(db, request, origin) {
  const corsOrigin = corsOriginFor(request);
  if (request.method === 'OPTIONS') {
    if (!corsOrigin) throw new AppError('origin_forbidden', 403);
    return new Response(null, { status: 204, headers: corsHeaders(corsOrigin) });
  }
  requireTrustedOrigin(request, origin);
  const path = applicationPath(request);

  if (path === '/api/health' && request.method === 'GET') return json({ ok: true });
  if (path === '/api/register' && request.method === 'POST') return register(db, request);
  if (path === '/api/login' && request.method === 'POST') return login(db, request);
  if (path === '/api/logout' && request.method === 'POST') return logout(db, request);

  if (path === '/api/me' && request.method === 'GET') {
    const session = await requireSession(db, request);
    return json({ user: await loadUser(db, session.userId) });
  }

  if (path === '/api/snapshot' && request.method === 'GET') return getSnapshot(db, request);
  if (path === '/api/snapshot' && request.method === 'PUT') return putSnapshot(db, request);

  if (['/api/snapshot', '/api/me', '/api/logout', '/api/register', '/api/login'].includes(path)) {
    throw new AppError('method_not_allowed', 405);
  }
  throw new AppError('not_found', 404);
}

// 依赖注入只用于本地测试；ctx 只用于取 request，不使用其中的平台身份。
export function createApplication({ db, origin }) {
  return async function handle(ctx) {
    const corsOrigin = corsOriginFor(ctx.request);
    try {
      return withCors(await route(db, ctx.request, typeof origin === 'function' ? origin() : origin), corsOrigin);
    } catch (error) {
      if (error instanceof SessionRequired) return withCors(unauthorized(error.state), corsOrigin);
      if (error instanceof AppError) return withCors(errorJson(error.code, error.status), corsOrigin);
      return withCors(errorJson('service_unavailable', 503), corsOrigin);
    }
  };
}