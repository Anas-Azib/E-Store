/** Shared HTTP shape for the payment functions, matching the app's ApiResponse. */

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function ok<T>(data: T, status = 200): Response {
  return new Response(JSON.stringify({ ok: true, data }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function fail(code: string, message: string, status = 400): Response {
  return new Response(JSON.stringify({ ok: false, error: { code, message } }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function preflight(): Response {
  return new Response('ok', { headers: corsHeaders });
}

/**
 * Maps a database error onto a safe client message. The custom SQLSTATEs come
 * from `supabase/migrations/`; anything else is deliberately opaque.
 */
export function mapDatabaseError(error: { code?: string; message?: string }): {
  code: string;
  message: string;
  status: number;
} {
  switch (error.code) {
    case 'PT400':
      return { code: 'BAD_REQUEST', message: error.message ?? 'Bad request.', status: 400 };
    case 'PT403':
      return { code: 'FORBIDDEN', message: error.message ?? 'Not allowed.', status: 403 };
    case 'PT404':
      return { code: 'NOT_FOUND', message: error.message ?? 'Not found.', status: 404 };
    case 'PT409':
      return { code: 'CONFLICT', message: error.message ?? 'Conflict.', status: 409 };
    case 'PT412':
      return {
        code: 'AMOUNT_MISMATCH',
        message:
          'The payment did not match this order. Nothing has been applied — please contact support with your order reference.',
        status: 409,
      };
    case '23505':
      return {
        code: 'CONFLICT',
        message: 'That payment has already been applied to a different order.',
        status: 409,
      };
    default:
      console.error('database error', error);
      return {
        code: 'INTERNAL_ERROR',
        message: 'We could not update your order. Please contact support with your order reference.',
        status: 500,
      };
  }
}
