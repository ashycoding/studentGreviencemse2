const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { getConfig } = require('./config/env');
const { getDBStatus } = require('./config/db');
const { buildLimiters } = require('./middleware/rateLimiter');
const requestLogger = require('./middleware/requestLogger');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const { sendSuccess } = require('./utils/apiResponse');

const createAuthRouter = require('./routes/authRoutes');
const grievanceRoutes = require('./routes/grievanceRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const userRoutes = require('./routes/userRoutes');
const statsRoutes = require('./routes/statsRoutes');

const createApp = () => {
  const config = getConfig();
  const app = express();

  // Required when running behind reverse proxies (Render, Nginx, etc.) so rate limiting uses client IP
  if (config.isProd) {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');
  app.use(helmet());

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow non-browser clients (curl, server-to-server, Supertest) with no Origin header
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (config.clientOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      credentials: false,
      maxAge: 600,
    })
  );

  app.use(requestLogger);
  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: false, limit: '10kb' }));

  const { apiLimiter, authLimiter } = buildLimiters();

  // Health & readiness endpoint
  app.get('/api/health', (_req, res) => {
    const dbStatus = getDBStatus();
    const isHealthy = dbStatus === 'connected';
    return sendSuccess(res, {
      statusCode: isHealthy ? 200 : 503,
      message: isHealthy ? 'Service healthy' : 'Database unavailable',
      data: {
        status: isHealthy ? 'ok' : 'degraded',
        environment: config.nodeEnv,
        database: dbStatus,
        uptimeSeconds: Math.floor(process.uptime()),
      },
    });
  });

  app.get('/', (_req, res) => {
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Student Grievance Management System API',
      data: { version: '2.0.0', health: '/api/health' },
    });
  });

  // Apply general rate limiter across API routes
  app.use('/api', apiLimiter);

  app.use('/api/auth', createAuthRouter(authLimiter));
  app.use('/api/grievances', grievanceRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/departments', departmentRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/stats', statsRoutes);

  // Express 5 safe 404 & centralized error handler
  app.use(notFound);
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
