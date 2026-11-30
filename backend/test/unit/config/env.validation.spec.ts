import { validateEnvironment } from '../../../src/config/env.validation';

const validEnvironment = {
  DATABASE_URL: 'postgresql://memora:secret@localhost:5432/memora',
  JWT_ACCESS_SECRET: 'access-secret',
  JWT_ACCESS_EXPIRES_IN: '15m',
  JWT_REFRESH_SECRET: 'refresh-secret',
  JWT_REFRESH_EXPIRES_IN: '7d',
  MAIL_HOST: 'smtp.example.com',
  MAIL_PORT: '587',
  MAIL_USER: 'mailer@example.com',
  MAIL_PASSWORD: 'password',
  MAIL_FROM: 'Memora <mailer@example.com>',
  FRONTEND_URL: 'http://localhost:5173',
  ADMIN_EMAIL: 'admin@example.com',
};

describe('validateEnvironment', () => {
  it('rejects every missing required runtime setting by name', () => {
    for (const key of Object.keys(validEnvironment)) {
      const environment = { ...validEnvironment };
      delete environment[key as keyof typeof environment];

      expect(() => validateEnvironment(environment)).toThrow(
        `Missing required environment variable: ${key}`,
      );
    }
  });

  it('applies documented defaults and normalizes numeric settings', () => {
    expect(validateEnvironment(validEnvironment)).toMatchObject({
      PORT: 3000,
      BCRYPT_ROUNDS: 12,
      MAX_CAPSULE_MEMBERS: 50,
      INVITATION_RETENTION_DAYS: 30,
      MAX_ATTACHMENT_IMAGE_SIZE_MB: 10,
      MAX_ATTACHMENT_DOCUMENT_SIZE_MB: 20,
      MAX_ATTACHMENT_AUDIO_SIZE_MB: 30,
      MAX_ATTACHMENT_VIDEO_SIZE_MB: 100,
      UPLOADS_DIR: 'uploads',
      TRUSTED_ORIGINS: '',
      CORS_ORIGINS: 'http://localhost:5173,http://localhost:8443',
    });
  });

  it.each([
    ['MAIL_PORT', 'not-a-port'],
    ['BCRYPT_ROUNDS', '9'],
    ['MAX_CAPSULE_MEMBERS', '0'],
    ['INVITATION_RETENTION_DAYS', '1.5'],
    ['MAX_ATTACHMENT_VIDEO_SIZE_MB', '2048'],
    ['REFRESH_TOKEN_COOKIE_SECURE', 'yes'],
    ['REFRESH_TOKEN_COOKIE_SAME_SITE', 'invalid'],
    ['CORS_ORIGINS', 'http://localhost:5173/path'],
    ['CORS_ORIGINS', 'not-an-origin'],
    ['JWT_REFRESH_EXPIRES_IN', 'never'],
    ['TRUST_PROXY', 'not-a-proxy'],
  ])('rejects invalid %s values', (key, value) => {
    expect(() =>
      validateEnvironment({ ...validEnvironment, [key]: value }),
    ).toThrow(key);
  });

  it('accepts a trusted-proxy hop count, alias, or subnet list', () => {
    expect(() =>
      validateEnvironment({ ...validEnvironment, TRUST_PROXY: '1' }),
    ).not.toThrow();
    expect(() =>
      validateEnvironment({
        ...validEnvironment,
        TRUST_PROXY: 'loopback, 10.0.0.0/8',
      }),
    ).not.toThrow();
  });

  it('normalizes a comma-separated CORS origin list', () => {
    expect(
      validateEnvironment({
        ...validEnvironment,
        CORS_ORIGINS: ' https://memora.example, http://localhost:5173/ ',
      }).CORS_ORIGINS,
    ).toBe('https://memora.example,http://localhost:5173');
  });
});
