import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Express async controller wrapper. `try/catch` gerektirmeden Promise
 * reject'lerini error middleware'e iletir.
 */
export const asyncHandler =
  <Req extends Request = Request, Res extends Response = Response>(
    fn: (req: Req, res: Res, next: NextFunction) => Promise<unknown>,
  ): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req as Req, res as Res, next)).catch(next);
  };
