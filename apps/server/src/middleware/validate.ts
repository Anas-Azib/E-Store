import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { formatZodErrors } from '@estore/types';
import { AppError } from '@estore/utils';

type Source = 'body' | 'query' | 'params';

/**
 * Validates and *replaces* the request segment with the parsed result, so
 * controllers always work with typed, coerced data.
 */
export function validate<T extends z.ZodType>(schema: T, source: Source = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      next(
        AppError.validation('Please check the highlighted fields.', formatZodErrors(result.error)),
      );
      return;
    }
    if (source === 'query') {
      // Express 5 exposes `req.query` as a getter — keep parsed values separately.
      Object.defineProperty(req, 'validatedQuery', { value: result.data, writable: true, configurable: true });
    } else {
      req[source] = result.data as never;
    }
    next();
  };
}

/** Reads the parsed query written by `validate(schema, 'query')`. */
export function validatedQuery<T>(req: Request): T {
  return (req as Request & { validatedQuery?: T }).validatedQuery as T;
}

/** Express 5 types route params loosely — narrow to a single string. */
export function paramString(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return undefined;
}

export function parseParamId(value: unknown, label = 'identifier'): string {
  const result = z.uuid().safeParse(paramString(value));
  if (!result.success) throw AppError.badRequest(`Invalid ${label}.`);
  return result.data;
}
