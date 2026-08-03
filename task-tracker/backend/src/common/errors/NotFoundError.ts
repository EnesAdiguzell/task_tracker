import { AppError } from './AppError.js';

export class NotFoundError extends AppError {
  public readonly statusCode = 404;
  public readonly code = 'NOT_FOUND';

  constructor(resource: string, identifier?: string | number) {
    super(
      identifier !== undefined
        ? `${resource} not found: ${identifier}`
        : `${resource} not found`,
      { resource, ...(identifier !== undefined ? { identifier } : {}) },
    );
  }
}
