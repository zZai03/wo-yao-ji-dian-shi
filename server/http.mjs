// HTTP 基础工具：固定来源校验、有界 JSON 读取、稳定的错误对象与响应头。
// 应用身份只来自本应用自己的会话校验；绝不使用 ctx.user 或任何平台身份回退。

// 站点固定公开来源（非密钥的站点常量）。校验时不读取请求的 Host / Forwarded 头。
export const PUBLIC_ORIGIN = 'https://wo-yao-ji-dian-shi-puzjit4zg4a.qoder.zone';

// 原生壳来源白名单：Windows WebView2 虚拟主机、Capacitor（iOS/安卓）。
// 这些来源跨域调用时浏览器不会附带 Cookie（无 Access-Control-Allow-Credentials），
// 只能走 Authorization 令牌认证，因此放开写请求不构成 CSRF 通道。
export const APP_ORIGINS = [
  'https://app.wyjdsh',
  'capacitor://localhost',
  'ionic://localhost',
  'http://localhost',
  'https://localhost',
];

export function corsOriginFor(request) {
  const origin = request.headers.get('origin');
  return origin && APP_ORIGINS.includes(origin) ? origin : null;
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

export function withCors(response, origin) {
  if (!origin) return response;
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(corsHeaders(origin))) headers.set(k, v);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export const BODY_LIMIT_BYTES = 8192;
// 整库加密快照（含图片附件）可能达到数 MB；上限按字符数计（base64url 全 ASCII）。
export const SNAPSHOT_MAX_CHARS = 8 * 1024 * 1024;

export class AppError extends Error {
  constructor(code, status) {
    super(code);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
  }
}

const NO_STORE = { 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer' };

export function json(value, status = 200, extra = {}) {
  return Response.json(value, { status, headers: { ...NO_STORE, ...extra } });
}

export function errorJson(code, status, extra = {}) {
  return json({ error: code }, status, extra);
}

// 网关会把 app 段替换成部署的物理函数名，Provider 也可能先剥掉 /functions/v1。
export function applicationPath(request) {
  const match = new URL(request.url).pathname.match(/^\/(?:functions\/v1\/)?(?:app|app-d[0-9a-f]{32})(\/.*)?$/);
  if (!match) throw new AppError('not_found', 404);
  return match[1] || '/';
}

// 不安全方法必须来自固定来源或原生壳白名单（SameSite=Lax Cookie 之外的第二道 CSRF 防线）。
export function requireTrustedOrigin(request, origin = PUBLIC_ORIGIN) {
  let configured;
  try { configured = new URL(origin || PUBLIC_ORIGIN); } catch { throw new AppError('application_auth_not_configured', 503); }
  if (configured.protocol !== 'https:' || configured.origin !== (origin || PUBLIC_ORIGIN)) throw new AppError('application_auth_not_configured', 503);
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
  const from = request.headers.get('origin');
  if (from !== (origin || PUBLIC_ORIGIN) && !APP_ORIGINS.includes(from)) throw new AppError('origin_forbidden', 403);
}

// 按实际流读取的字节数设上限，不信任 Content-Length。
export async function readJson(request, maxBytes = BODY_LIMIT_BYTES) {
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

// 把数据层结果转换成业务结果：错误保留为稳定的应用错误码，不泄露 Provider 细节。
export function rows(result) {
  if (result?.error || !Array.isArray(result?.data)) throw new AppError('database_unavailable', 503);
  return result.data;
}