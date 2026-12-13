// 输入规范化与有界校验。只做纯函数，不触碰数据库。
import { AppError, SNAPSHOT_MAX_CHARS } from './http.mjs';

export const EMAIL_MAX_CHARS = 254;
export const PASSWORD_MIN_CHARS = 8;
export const PASSWORD_MAX_BYTES = 256;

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