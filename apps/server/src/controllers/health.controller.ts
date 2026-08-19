import type { Request, Response } from 'express';
import type { HealthPayload } from '@estore/types';
import { anonClient } from '../config/supabase';
import { env } from '../config/env';
import { ok } from '../utils/respond';

const startedAt = Date.now();

export async function getHealth(_req: Request, res: Response): Promise<void> {
  let database: HealthPayload['database'] = 'unreachable';
  try {
    const { error } = await anonClient.from('categories').select('id', { head: true, count: 'exact' }).limit(1);
    if (!error) database = 'reachable';
  } catch {
    database = 'unreachable';
  }

  const payload: HealthPayload = {
    status: database === 'reachable' ? 'ok' : 'degraded',
    uptime_seconds: Math.round((Date.now() - startedAt) / 1000),
    version: env.version,
    database,
    service_role_configured: env.supabase.hasServiceRole,
    payment_provider_configured: env.payment.isConfigured,
    ai_provider_configured: env.ai.isConfigured,
    timestamp: new Date().toISOString(),
  };

  ok(res, payload, payload.status === 'ok' ? 200 : 503);
}
