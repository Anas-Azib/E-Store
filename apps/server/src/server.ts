import { createApp } from './app';
import { env } from './config/env';
import { logger } from './utils/logger';

const app = createApp();

// Render (and most PaaS hosts) inject the port — never hardcode it.
const server = app.listen(env.port, () => {
  logger.info('techPlus API listening', {
    port: env.port,
    env: env.nodeEnv,
    serviceRole: env.supabase.hasServiceRole ? 'configured' : 'MISSING',
    paymentGateway: env.payment.isConfigured ? 'configured' : 'not configured',
    aiProvider: env.ai.isConfigured ? 'configured' : 'not configured (local FAQ assistant)',
    origins: env.allowedOrigins,
  });

  if (!env.supabase.hasServiceRole) {
    logger.warn(
      'SUPABASE_SERVICE_ROLE_KEY is not set — checkout, digital key allocation and admin writes will be refused.',
    );
  }
});

function shutdown(signal: string): void {
  logger.info(`received ${signal}, shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  logger.error('unhandled promise rejection', {
    reason: reason instanceof Error ? reason.message : String(reason),
  });
});
