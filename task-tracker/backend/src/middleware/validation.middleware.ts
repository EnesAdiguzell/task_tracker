import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

type ValidateTarget = 'body' | 'query' | 'params';

interface ValidateSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export function validate(schemas: ValidateSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      (Object.keys(schemas) as ValidateTarget[]).forEach((target) => {
        const schema = schemas[target];
        if (!schema) return;
        const parsed = schema.parse(req[target]);
        (req as unknown as Record<ValidateTarget, unknown>)[target] = parsed;
      });
      next();
    } catch (err) {
      next(err);
    }
  };
}
