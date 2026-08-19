import type { ApiErrorCode, ApiFailure } from '@estore/types';

/** Error carrying an HTTP status and a stable code the UI can branch on. */
export class AppError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly fields: Record<string, string> | undefined;
  /** Extra context for server logs only — never serialised to the client. */
  readonly context: Record<string, unknown> | undefined;

  constructor(
    code: ApiErrorCode,
    message: string,
    status = 400,
    options: { fields?: Record<string, string>; context?: Record<string, unknown>; cause?: unknown } = {},
  ) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.fields = options.fields;
    this.context = options.context;
  }

  toResponse(): ApiFailure {
    return {
      ok: false,
      error: {
        code: this.code,
        message: this.message,
        ...(this.fields ? { fields: this.fields } : {}),
      },
    };
  }

  static badRequest(message: string, fields?: Record<string, string>) {
    return new AppError('BAD_REQUEST', message, 400, fields ? { fields } : {});
  }
  static validation(message: string, fields?: Record<string, string>) {
    return new AppError('VALIDATION_ERROR', message, 422, fields ? { fields } : {});
  }
  static unauthorized(message = 'You need to sign in to continue.') {
    return new AppError('UNAUTHORIZED', message, 401);
  }
  static forbidden(message = 'You do not have access to this resource.') {
    return new AppError('FORBIDDEN', message, 403);
  }
  static notFound(message = 'Not found.') {
    return new AppError('NOT_FOUND', message, 404);
  }
  static conflict(message: string) {
    return new AppError('CONFLICT', message, 409);
  }
  static internal(message = 'Something went wrong on our side.', context?: Record<string, unknown>) {
    return new AppError('INTERNAL_ERROR', message, 500, context ? { context } : {});
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/** Best-effort message extraction that never leaks stack traces to the UI. */
export function getErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (isAppError(error)) return error.message;
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error.trim()) return error;
  return fallback;
}
