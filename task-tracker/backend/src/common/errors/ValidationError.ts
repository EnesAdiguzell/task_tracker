import type { ZodError } from 'zod';
import { AppError } from './AppError.js';

export interface FieldIssue {
  path: string;
  message: string;
}

export class ValidationError extends AppError {
  public readonly statusCode = 422;
  public readonly code = 'VALIDATION_ERROR';

  constructor(issues: FieldIssue[]) {
    super('Request validation failed', { issues });
  }

  static fromZod(error: ZodError): ValidationError {
    const issues: FieldIssue[] = error.issues.map((i) => ({
      path: i.path.join('.') || '(root)',
      message: i.message,
    }));
    return new ValidationError(issues);
  }
}
