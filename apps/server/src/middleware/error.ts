import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { formatZodErrors } from '@estore/types';
import type { ApiFailure } from '@estore/types';
import { AppError, isAppError } from '@estore/utils';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(AppError.notFound(`No API route matches ${req.method} ${req.path}`));
}

/**
 * Central error handler. Clients receive a stable code and a safe message —
 * never a stack trace, database detail or credential.
 */
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  let appError: AppError;

  if (isAppError(error)) {
    appError = error;
  } else if (error instanceof z.ZodError) {
    appError = AppError.validation('Please check the highlighted fields.', formatZodErrors(error));
  } else if (error instanceof SyntaxError && 'body' in error) {
    appError = AppError.badRequest('The request body could not be parsed as JSON.');
  } else {
    appError = AppError.internal();
  }

  const level = appError.status >= 500 ? 'error' : 'warn';
  logger[level](`${req.method} ${req.originalUrl} -> ${appError.status} ${appError.code}`, {
    message: appError.message,
    ...(appError.context ?? {}),
    ...(appError.status >= 500 && error instanceof Error
      ? { cause: error.message, stack: env.isProduction ? undefined : error.stack }
      : {}),
  });

  const body: ApiFailure = appError.toResponse();
  res.status(appError.status).json(body);
}
