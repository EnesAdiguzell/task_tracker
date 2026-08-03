/**
 * Tüm operasyonel (öngörülebilir) hataların temel sınıfı.
 * Kontrolsüz `throw new Error(...)` yerine bunun alt sınıflarını kullanırız.
 * Böylece error middleware her hatayı tutarlı şekilde HTTP yanıtına çevirir.
 */
export abstract class AppError extends Error {
  public abstract readonly statusCode: number;
  public abstract readonly code: string;
  public readonly details?: Readonly<Record<string, unknown>>;
  public readonly isOperational = true;

  constructor(message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = this.constructor.name;
    if (details !== undefined) {
      this.details = Object.freeze({ ...details });
    }
    Error.captureStackTrace?.(this, this.constructor);
  }

  public toJSON(): {
    code: string;
    message: string;
    details?: Readonly<Record<string, unknown>>;
  } {
    return {
      code: this.code,
      message: this.message,
      ...(this.details ? { details: this.details } : {}),
    };
  }
}
