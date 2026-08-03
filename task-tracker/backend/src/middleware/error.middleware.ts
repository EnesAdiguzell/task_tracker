import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError, ValidationError } from '../common/errors/index.js';
import { logger } from '../config/logger.js';
import { isProduction } from '../config/env.js';

interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    details?: Readonly<Record<string, unknown>>;
    requestId: string;
  };
}

export function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = req.requestId ?? 'unknown';

  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error({ err, requestId }, 'request.error');
    } else {
      logger.warn({ err: err.toJSON(), requestId }, 'request.handled_error');
    }
    const body: ErrorResponseBody = { error: { ...err.toJSON(), requestId } };
    res.status(err.statusCode).json(body);
    return;
  }

  if (err instanceof ZodError) {
    const normalized = ValidationError.fromZod(err);
    logger.warn({ err: normalized.toJSON(), requestId }, 'request.validation_error');
    const body: ErrorResponseBody = { error: { ...normalized.toJSON(), requestId } };
    res.status(normalized.statusCode).json(body);
    return;
  }

  if (isPgError(err) && err.code === '23505') {
    logger.warn({ err, requestId }, 'request.db_unique_violation');
    res.status(409).json({
      error: {
        code: 'UNIQUE_VIOLATION',
        message: 'Resource already exists',
        requestId,
      },
    });
    return;
  }

  if (isPgError(err) && err.code === '23503') {
    logger.warn({ err, requestId }, 'request.db_fk_violation');
    res.status(400).json({
      error: {
        code: 'INVALID_REFERENCE',
        message: 'Referenced resource does not exist',
        requestId,
      },
    });
    return;
  }

  logger.error({ err, requestId }, 'request.unhandled_error');
  const body: ErrorResponseBody = {
    error: {
      code: 'INTERNAL_ERROR',
      message: isProduction
        ? 'Internal server error'
        : err instanceof Error
          ? err.message
          : String(err),
      requestId,
    },
  };
  res.status(500).json(body);
}

function isPgError(err: unknown): err is { code: string; message: string } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as { code: unknown }).code === 'string'
  );
}
