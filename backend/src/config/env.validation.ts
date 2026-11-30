import { isIP } from 'node:net';

const attachmentSizeDefaults = {
  MAX_ATTACHMENT_IMAGE_SIZE_MB: 10,
  MAX_ATTACHMENT_DOCUMENT_SIZE_MB: 20,
  MAX_ATTACHMENT_AUDIO_SIZE_MB: 30,
  MAX_ATTACHMENT_VIDEO_SIZE_MB: 100,
};

const trustedProxyAliases = new Set(['loopback', 'linklocal', 'uniquelocal']);

function requiredString(
  environment: Record<string, unknown>,
  key: string,
): string {
  const value = environment[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value.trim();
}

function integerValue(
  environment: Record<string, unknown>,
  key: string,
  defaultValue: number,
  minimum: number,
  maximum = Number.MAX_SAFE_INTEGER,
): number {
  const rawValue = environment[key] ?? defaultValue;
  const value = typeof rawValue === 'number' ? rawValue : Number(rawValue);
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new Error(
      `${key} must be an integer between ${minimum} and ${maximum}`,
    );
  }
  return value;
}

function validateUrl(value: string, key: string, protocols: string[]) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${key} must be a valid URL`);
  }
  if (!protocols.includes(url.protocol)) {
    throw new Error(`${key} must use ${protocols.join(' or ')}`);
  }
}

function validateTrustProxy(value: unknown): void {
  if (value === undefined || value === '') return;
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('TRUST_PROXY must be a boolean, hop count, or proxy list');
  }

  const setting = value.trim();
  if (setting === 'true' || setting === 'false') return;

  const hopCount = Number(setting);
  if (!Number.isNaN(hopCount)) {
    if (Number.isSafeInteger(hopCount) && hopCount >= 0) return;
    throw new Error('TRUST_PROXY hop count must be a non-negative integer');
  }

  for (const proxy of setting.split(',').map((item) => item.trim())) {
    if (!proxy) {
      throw new Error('TRUST_PROXY cannot contain an empty proxy entry');
    }
    if (trustedProxyAliases.has(proxy)) continue;

    const [address, prefix, ...extraParts] = proxy.split('/');
    const ipVersion = isIP(address);
    if (ipVersion === 0 || extraParts.length > 0) {
      throw new Error(`TRUST_PROXY contains an invalid proxy entry: ${proxy}`);
    }
    if (
      prefix !== undefined &&
      (!/^\d+$/.test(prefix) || Number(prefix) > (ipVersion === 4 ? 32 : 128))
    ) {
      throw new Error(
        `TRUST_PROXY contains an invalid network prefix: ${proxy}`,
      );
    }
  }
}

function validateOrigins(value: unknown): string {
  if (value === undefined) return '';
  if (typeof value !== 'string') {
    throw new Error('TRUSTED_ORIGINS must be a comma-separated URL list');
  }
  const origins = value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  for (const origin of origins) {
    validateUrl(origin, 'TRUSTED_ORIGINS entry', ['http:', 'https:']);
  }
  return origins.join(',');
}

function validateCorsOrigins(value: unknown): string {
  const configuredOrigins =
    value ?? 'http://localhost:5173,http://localhost:8443';
  if (typeof configuredOrigins !== 'string') {
    throw new Error('CORS_ORIGINS must be a comma-separated URL list');
  }
  const origins = configuredOrigins.trim()
    ? configuredOrigins
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    : ['http://localhost:5173'];

  const normalizedOrigins = origins.map((origin) => {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      throw new Error(`CORS_ORIGINS contains an invalid origin: ${origin}`);
    }
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.origin === 'null' ||
      url.pathname !== '/' ||
      url.search !== '' ||
      url.hash !== '' ||
      url.username !== '' ||
      url.password !== ''
    ) {
      throw new Error(
        `CORS_ORIGINS must contain only HTTP(S) origins: ${origin}`,
      );
    }
    return url.origin;
  });
  return normalizedOrigins.join(',');
}

export function validateEnvironment(environment: Record<string, unknown>) {
  const requiredKeys = [
    'DATABASE_URL',
    'JWT_ACCESS_SECRET',
    'JWT_ACCESS_EXPIRES_IN',
    'JWT_REFRESH_SECRET',
    'JWT_REFRESH_EXPIRES_IN',
    'MAIL_HOST',
    'MAIL_PORT',
    'MAIL_USER',
    'MAIL_PASSWORD',
    'MAIL_FROM',
    'FRONTEND_URL',
    'ADMIN_EMAIL',
  ];
  const requiredValues = Object.fromEntries(
    requiredKeys.map((key) => [key, requiredString(environment, key)]),
  );

  validateUrl(requiredValues.DATABASE_URL, 'DATABASE_URL', [
    'postgres:',
    'postgresql:',
  ]);
  validateUrl(requiredValues.FRONTEND_URL, 'FRONTEND_URL', ['http:', 'https:']);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requiredValues.ADMIN_EMAIL)) {
    throw new Error('ADMIN_EMAIL must be a valid email address');
  }

  const mailPort = integerValue(
    { MAIL_PORT: environment.MAIL_PORT },
    'MAIL_PORT',
    0,
    1,
    65535,
  );
  for (const key of ['JWT_ACCESS_EXPIRES_IN', 'JWT_REFRESH_EXPIRES_IN']) {
    if (!/^[1-9]\d*[smhd]$/.test(requiredValues[key])) {
      throw new Error(`${key} must be a positive duration using s, m, h, or d`);
    }
  }

  const bcryptRounds = integerValue(environment, 'BCRYPT_ROUNDS', 12, 10, 14);
  const maxCapsuleMembers = integerValue(
    environment,
    'MAX_CAPSULE_MEMBERS',
    50,
    1,
  );
  const invitationRetentionDays = integerValue(
    environment,
    'INVITATION_RETENTION_DAYS',
    30,
    1,
  );
  const port = integerValue(environment, 'PORT', 3000, 1, 65535);
  const attachmentSizes = Object.fromEntries(
    Object.entries(attachmentSizeDefaults).map(([key, defaultValue]) => [
      key,
      integerValue(environment, key, defaultValue, 1, 2047),
    ]),
  );

  const nodeEnvironment = environment.NODE_ENV ?? 'development';
  if (typeof nodeEnvironment !== 'string' || nodeEnvironment.trim() === '') {
    throw new Error('NODE_ENV must be a non-empty string');
  }
  const cookieName = environment.REFRESH_TOKEN_COOKIE_NAME ?? 'memora_refresh';
  if (typeof cookieName !== 'string' || cookieName.trim() === '') {
    throw new Error('REFRESH_TOKEN_COOKIE_NAME must be a non-empty string');
  }
  const secureCookie = environment.REFRESH_TOKEN_COOKIE_SECURE ?? 'false';
  if (secureCookie !== 'true' && secureCookie !== 'false') {
    throw new Error('REFRESH_TOKEN_COOKIE_SECURE must be either true or false');
  }
  const sameSite = environment.REFRESH_TOKEN_COOKIE_SAME_SITE ?? 'lax';
  if (
    typeof sameSite !== 'string' ||
    !['lax', 'strict', 'none'].includes(sameSite.toLowerCase())
  ) {
    throw new Error(
      'REFRESH_TOKEN_COOKIE_SAME_SITE must be lax, strict, or none',
    );
  }
  const uploadsDirectory = environment.UPLOADS_DIR ?? 'uploads';
  if (typeof uploadsDirectory !== 'string' || uploadsDirectory.trim() === '') {
    throw new Error('UPLOADS_DIR must be a non-empty path');
  }
  validateTrustProxy(environment.TRUST_PROXY);

  return {
    ...environment,
    ...requiredValues,
    CORS_ORIGINS: validateCorsOrigins(environment.CORS_ORIGINS),
    PORT: port,
    BCRYPT_ROUNDS: bcryptRounds,
    MAX_CAPSULE_MEMBERS: maxCapsuleMembers,
    INVITATION_RETENTION_DAYS: invitationRetentionDays,
    REFRESH_TOKEN_COOKIE_NAME: cookieName.trim(),
    REFRESH_TOKEN_COOKIE_SECURE: secureCookie,
    REFRESH_TOKEN_COOKIE_SAME_SITE: sameSite.toLowerCase(),
    TRUSTED_ORIGINS: validateOrigins(environment.TRUSTED_ORIGINS),
    UPLOADS_DIR: uploadsDirectory.trim(),
    MAIL_PORT: mailPort,
    ...attachmentSizes,
  };
}
