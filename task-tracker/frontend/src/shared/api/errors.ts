import type { ApiErrorBody } from '../types/api.ts';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, unknown>,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  static async fromResponse(res: Response): Promise<ApiError> {
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      /* body okunmadıysa generic'e düş */
    }
    const envelope = body as Partial<ApiErrorBody>;
    if (envelope?.error) {
      return new ApiError(
        res.status,
        envelope.error.code,
        envelope.error.message,
        envelope.error.details,
        envelope.error.requestId,
      );
    }
    return new ApiError(
      res.status,
      `HTTP_${res.status}`,
      res.statusText || 'Request failed',
    );
  }

  get isVersionConflict(): boolean {
    return this.status === 409 && this.code === 'CONFLICT';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}
