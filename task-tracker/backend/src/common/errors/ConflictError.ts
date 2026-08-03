import { AppError } from './AppError.js';

/**
 * 409 Conflict — özellikle Optimistic Concurrency Control uyuşmazlıklarında.
 * `expectedVersion` ve `actualVersion` frontend'e döner; UI kullanıcıya
 * "Bu kayıt başka biri tarafından güncellendi, yeniden yükleyin" akışı sunar.
 */
export class ConflictError extends AppError {
  public readonly statusCode = 409;
  public readonly code = 'CONFLICT';

  static versionMismatch(params: {
    resource: string;
    id: string;
    expectedVersion: number;
    actualVersion?: number;
  }): ConflictError {
    return new ConflictError(
      `Version conflict on ${params.resource} (${params.id})`,
      {
        reason: 'VERSION_MISMATCH',
        resource: params.resource,
        id: params.id,
        expectedVersion: params.expectedVersion,
        ...(params.actualVersion !== undefined
          ? { actualVersion: params.actualVersion }
          : {}),
      },
    );
  }
}
