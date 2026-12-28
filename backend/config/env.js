const dotenv = require('dotenv');

dotenv.config();

const parseOrigins = (raw) => {
  if (!raw) return ['http://localhost:5173', 'http://localhost:3000'];
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const loadConfig = (overrides = {}) => {
  const nodeEnv = overrides.NODE_ENV || process.env.NODE_ENV || 'development';
  const isTest = nodeEnv === 'test';
  const isProd = nodeEnv === 'production';

  const mongodbUri = overrides.MONGODB_URI ?? process.env.MONGODB_URI;
  const jwtSecret = overrides.JWT_SECRET ?? process.env.JWT_SECRET;

  const missing = [];
  if (!isTest && !mongodbUri) missing.push('MONGODB_URI');
  if (!jwtSecret) missing.push('JWT_SECRET');

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  if (jwtSecret.length < (isProd ? 32 : 16)) {
    throw new Error(
      `JWT_SECRET is too short (minimum ${isProd ? 32 : 16} characters required for ${nodeEnv})`
    );
  }

  return Object.freeze({
    nodeEnv,
    isProd,
    isTest,
    port: parsePositiveInt(overrides.PORT ?? process.env.PORT, 5000),
    mongodbUri: mongodbUri || '',
    jwtSecret,
    jwtExpiresIn: overrides.JWT_EXPIRES_IN || process.env.JWT_EXPIRES_IN || '1d',
    bcryptSaltRounds: parsePositiveInt(overrides.BCRYPT_SALT_ROUNDS ?? process.env.BCRYPT_SALT_ROUNDS, isTest ? 4 : 10),
    clientOrigins: parseOrigins(overrides.CLIENT_URL ?? process.env.CLIENT_URL),
    rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    rateLimitMax: parsePositiveInt(process.env.RATE_LIMIT_MAX, 200),
    authRateLimitMax: parsePositiveInt(process.env.AUTH_RATE_LIMIT_MAX, 20),
    maxReopenCount: parsePositiveInt(process.env.MAX_REOPEN_COUNT, 3),
    logLevel: overrides.LOG_LEVEL || process.env.LOG_LEVEL || (isTest ? 'silent' : 'info'),
  });
};

let cachedConfig = null;

const getConfig = () => {
  if (!cachedConfig) {
    cachedConfig = loadConfig();
  }
  return cachedConfig;
};

const resetConfigCache = () => {
  cachedConfig = null;
};

module.exports = { loadConfig, getConfig, resetConfigCache };
