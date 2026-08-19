import type { AdminActionName, Json } from '@estore/types';
import { serviceClient } from '../config/supabase';
import { logger } from '../utils/logger';

/**
 * Appends to the `admin_actions` trail. Auditing must never break the operation
 * it is recording, so failures are logged rather than thrown.
 */
export async function recordAdminAction(params: {
  adminUserId: string;
  action: AdminActionName | string;
  targetType?: string;
  targetId?: string | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    const { error } = await serviceClient()
      .from('admin_actions')
      .insert({
        admin_user_id: params.adminUserId,
        action: params.action,
        target_type: params.targetType ?? null,
        target_id: params.targetId ?? null,
        details: (params.details ?? null) as Json,
      });
    if (error) throw new Error(error.message);
  } catch (error) {
    logger.warn('admin action not recorded', {
      action: params.action,
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
