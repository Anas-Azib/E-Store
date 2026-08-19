import type { PostgrestError } from '@supabase/supabase-js';
import { AppError } from '@estore/utils';
import type { ApiErrorCode } from '@estore/types';

/**
 * Maps a database failure onto the app's error vocabulary.
 *
 * The custom SQLSTATEs (`PT4xx`) are raised deliberately by the functions in
 * `supabase/migrations/0002_functions.sql`, and their messages are written to
 * be shown to a customer. Everything else is translated to something safe —
 * raw Postgres text never reaches the UI.
 */
const SQLSTATE_MAP: Record<string, { code: ApiErrorCode; passthrough: boolean }> = {
  PT400: { code: 'BAD_REQUEST', passthrough: true },
  PT401: { code: 'UNAUTHORIZED', passthrough: true },
  PT403: { code: 'FORBIDDEN', passthrough: true },
  PT404: { code: 'NOT_FOUND', passthrough: true },
  PT409: { code: 'CONFLICT', passthrough: true },
  PT410: { code: 'OUT_OF_STOCK', passthrough: true },
  PT411: { code: 'NO_DIGITAL_KEYS', passthrough: true },
  PT422: { code: 'VALIDATION_ERROR', passthrough: true },
};

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  BAD_REQUEST: 400,
  VALIDATION_ERROR: 422,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  OUT_OF_STOCK: 409,
  NO_DIGITAL_KEYS: 409,
  CART_EMPTY: 400,
  PAYMENT_NOT_CONFIGURED: 501,
  RATE_LIMITED: 429,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

export function toAppError(error: PostgrestError | null, context: string): AppError {
  if (!error) return AppError.internal();

  const mapped = SQLSTATE_MAP[error.code];
  if (mapped) {
    return new AppError(mapped.code, cleanMessage(error.message), STATUS_BY_CODE[mapped.code]);
  }

  switch (error.code) {
    case '23505':
      return AppError.conflict('That value is already taken. Try a different one.');
    case '23503':
      return AppError.conflict(
        'This record is still referenced by other data, so it cannot be changed or removed.',
      );
    case '23514':
      return AppError.badRequest('One of the submitted values is not allowed.');
    case '42501':
      return AppError.forbidden('You do not have permission to do that.');
    case '42P17':
      // A policy that queries its own table. Worth naming precisely: the generic
      // "something went wrong" sends you looking in the wrong place entirely.
      return new AppError(
        'SERVICE_UNAVAILABLE',
        'A database security policy is misconfigured (infinite recursion). Run supabase/migrations/0003_fix_admin_users_recursion.sql in the Supabase SQL editor.',
        503,
      );
    case 'PGRST116':
      return AppError.notFound('Not found.');
    case 'PGRST301':
      return AppError.unauthorized();
    default:
      // Keep the detail in the console for developers, not in the interface.
      console.error(`[supabase:${context}]`, error);
      return AppError.internal('Something went wrong talking to the store. Please try again.');
  }
}

/** Postgres prefixes raised messages in some paths; keep the human part. */
function cleanMessage(message: string): string {
  return message.replace(/^ERROR:\s*/i, '').trim();
}

/** Unwraps a Supabase result or throws a curated error. */
export function unwrap<T>(
  result: { data: T | null; error: PostgrestError | null },
  context: string,
): NonNullable<T> {
  if (result.error) throw toAppError(result.error, context);
  if (result.data === null || result.data === undefined) {
    throw AppError.notFound('Not found.');
  }
  return result.data as NonNullable<T>;
}

export function unwrapList<T>(
  result: { data: T[] | null; error: PostgrestError | null },
  context: string,
): T[] {
  if (result.error) throw toAppError(result.error, context);
  return result.data ?? [];
}
