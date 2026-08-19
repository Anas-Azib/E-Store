/** Shared HTTP shape for the payment functions, matching the app's ApiResponse. */

/**
 * Headers the browser is allowed to send.
 *
 * This list must cover every header supabase-js attaches, including any custom
 * one the app configures — `x-application-name` is set globally by our client
 * factory. A header missing here fails the CORS preflight, and the real request
 * is then never sent at all: the caller sees a network error rather than any
 * response we produced, which is impossible to diagnose from the app side.
 *
 * The request's own `Access-Control-Request-Headers` is reflected when present,
 * so a future header cannot reintroduce that failure.
 */
const DEFAULT_ALLOWED_HEADERS =
  'authorization, x-client-info, apikey, content-type, x-application-name, x-supabase-api-version';

export function corsHeaders(request?: Request): Record<string, string> {
  const requested = request?.headers.get('access-control-request-headers');
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': requested ?? DEFAULT_ALLOWED_HEADERS,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin, Access-Control-Request-Headers',
  };
}

export function ok<T>(data: T, status = 200, request?: Request): Response {
  return new Response(JSON.stringify({ ok: true, data }), {
    status,
    headers: { ...corsHeaders(request), 'Content-Type': 'application/json' },
  });
}

export function fail(code: string, message: string, status = 400, request?: Request): Response {
  return new Response(JSON.stringify({ ok: false, error: { code, message } }), {
    status,
    headers: { ...corsHeaders(request), 'Content-Type': 'application/json' },
  });
}

export function preflight(request?: Request): Response {
  return new Response('ok', { headers: corsHeaders(request) });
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
