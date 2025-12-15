import { RefreshToken } from '../entities/refresh-token';

export abstract class RefreshTokenRepository {
  abstract create(token: RefreshToken): Promise<void>;
  abstract findByToken(token: string): Promise<RefreshToken | null>;
  abstract findByUserId(userId: string): Promise<RefreshToken[]>;
  abstract delete(id: string): Promise<void>;
  abstract deleteByToken(token: string): Promise<void>;
  abstract deleteAllByUserId(userId: string): Promise<void>;
}
