import 'express';

declare module 'express-serve-static-core' {
  interface Request {
    /** Bu istek için üretilen benzersiz izleme kimliği. */
    requestId: string;
    /** JWT doğrulandıktan sonra doldurulur (auth middleware). */
    user?: {
      id: string;
      email: string;
      role: 'ADMIN' | 'MANAGER' | 'MEMBER' | 'VIEWER';
    };
  }
}

export {};
