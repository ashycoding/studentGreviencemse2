const { getConfig } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const createApp = require('./app');
const logger = require('./utils/logger');

let server;

const startServer = async () => {
  const config = getConfig();
  await connectDB(config.mongodbUri);

  const app = createApp();
  server = app.listen(config.port, '0.0.0.0', () => {
    logger.info('Server started', {
      host: '0.0.0.0',
      port: config.port,
      environment: config.nodeEnv,
      allowedOrigins: config.clientOrigins,
    });
  });
};

const shutdown = async (signal, exitCode = 0) => {
  logger.info('Shutting down gracefully', { signal });
  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  } catch (err) {
    logger.error('Error during shutdown', { error: err.message });
    exitCode = 1;
  } finally {
    process.exit(exitCode);
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', {
    error: reason instanceof Error ? reason.message : String(reason),
  });
  shutdown('unhandledRejection', 1);
});
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', { error: err.message });
  shutdown('uncaughtException', 1);
});

startServer().catch((err) => {
  logger.error('Failed to start server', { error: err.message });
  process.exit(1);
});
