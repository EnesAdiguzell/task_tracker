import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/async-handler.js';
import { toPublicUserDto } from './users.mapper.js';
import type { UsersRepository } from './users.repository.js';

/**
 * Tek metodlu controller — atanabilir kişi listesi için.
 * Service katmanı yok (tek metod, iş mantığı yok).
 * Response DTO'ya çeviri users.mapper.ts'teki toPublicUserDto ile yapılır —
 * password_hash asla sızmaz.
 */
export class UsersController {
  constructor(private readonly repo: UsersRepository) {}

  list = asyncHandler(async (_req: Request, res: Response) => {
    const users = await this.repo.findAll();
    res.status(200).json({
      users: users.map(toPublicUserDto),
    });
  });
}
