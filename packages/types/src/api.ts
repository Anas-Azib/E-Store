/** Shared HTTP contract between the Express API and both React apps. */

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: {
    /** Stable, machine-readable code — safe to branch on in the UI. */
    code: ApiErrorCode;
    /** Human-readable message, safe to show to end users. */
    message: string;
    /** Field-level validation messages, when the failure is a validation error. */
    fields?: Record<string, string>;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'OUT_OF_STOCK'
  | 'NO_DIGITAL_KEYS'
  | 'CART_EMPTY'
  | 'PAYMENT_NOT_CONFIGURED'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export interface HealthPayload {
  status: 'ok' | 'degraded';
  uptime_seconds: number;
  version: string;
  database: 'reachable' | 'unreachable';
  service_role_configured: boolean;
  payment_provider_configured: boolean;
  ai_provider_configured: boolean;
  timestamp: string;
}

export interface ChatReply {
  reply: string;
  /** `faq` = deterministic local knowledge base; `ai` = configured AI provider. */
  source: 'faq' | 'ai';
  suggestions: string[];
  products?: Array<{ id: string; name: string; slug: string; price: number; currency: string }>;
}

export interface ContactResult {
  /** False when no email/support provider is configured — the UI must say so. */
  delivered: boolean;
  message: string;
  reference: string;
}
