import type { NextFunction, Request, Response } from 'express';
import { nanoid } from 'nanoid';

const HEADER_INCOMING = 'x-request-id';
const HEADER_OUTGOING = 'X-Request-Id';

/**
 * Her isteğe benzersiz bir requestId atar (client göndermişse onu kullanır).
 * Response header'a yansıtılır ve req.requestId üzerinden erişilebilir.
 * Bu id, audit_logs.request_id ve tüm log satırlarında kullanılır.
 */
export function requestContext(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const incoming = req.header(HEADER_INCOMING);
  const requestId =
    typeof incoming === 'string' && incoming.length > 0 && incoming.length <= 64
      ? incoming
      : nanoid(21);

  req.requestId = requestId;
  res.setHeader(HEADER_OUTGOING, requestId);
  next();
}
