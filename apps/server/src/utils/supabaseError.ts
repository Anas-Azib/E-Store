import type { PostgrestError } from '@supabase/supabase-js';
import { AppError } from '@estore/utils';
import { logger } from './logger';

/**
 * Converts a PostgREST error into a safe `AppError`. Database internals stay in
 * the server log; the client only ever sees a curated message.
 */
export function throwSupabaseError(
  error: PostgrestError,
  context: { operation: string; fallback?: string },
): never {
  logger.error(`supabase:${context.operation}`, {
    code: error.code,
    message: error.message,
    details: error.details,
    hint: error.hint,
  });

  switch (error.code) {
    case '23505':
      throw AppError.conflict('That value is already taken. Try a different one.');
    case '23503':
      throw AppError.conflict(
        'This record is still referenced by other data, so it cannot be changed or removed.',
      );
    case '23514':
      throw AppError.badRequest('One of the submitted values is not allowed.');
    case '42501':
      throw AppError.forbidden('You do not have permission to perform this action.');
    case 'PGRST116':
      throw AppError.notFound('Not found.');
    default:
      throw AppError.internal(context.fallback ?? 'The database request failed. Please try again.');
  }
}

/** Unwraps a Supabase result, throwing a curated error when it failed. */
export function unwrap<T>(
  result: { data: T | null; error: PostgrestError | null },
  context: { operation: string; fallback?: string },
): T {
  if (result.error) throwSupabaseError(result.error, context);
  if (result.data === null) {
    throw AppError.notFound(context.fallback ?? 'Not found.');
  }
  return result.data;
}
