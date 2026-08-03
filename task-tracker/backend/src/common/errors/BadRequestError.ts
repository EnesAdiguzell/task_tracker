import { AppError } from './AppError.js';

export class BadRequestError extends AppError {
  public readonly statusCode = 400;
  public readonly code = 'BAD_REQUEST';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, details);
  }
}
