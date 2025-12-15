import { randomUUID } from 'crypto';
import { z } from 'zod';

export class RefreshToken implements RefreshTokenType {
  public readonly id: string;
  public token: string;
  public userId: string;
  public expiresAt: Date;
  public createdAt: Date;

  constructor(data: RefreshTokenType) {
    const validatedData = refreshTokenSchema.parse(data);

    Object.assign(this, validatedData);

    this.id = validatedData.id ?? randomUUID();
    this.createdAt = validatedData.createdAt ?? new Date();
  }

  isExpired(): boolean {
    return new Date() > this.expiresAt;
  }
}

export const refreshTokenSchema = z.object({
  id: z.string().cuid('ID inválido.').optional(),
  token: z.string().min(1, 'Token é obrigatório.'),
  userId: z.string().cuid('ID do usuário inválido.'),
  expiresAt: z.date(),
  createdAt: z
    .date()
    .default(() => new Date())
    .optional(),
});

export type RefreshTokenType = z.infer<typeof refreshTokenSchema>;

export type CreateRefreshTokenData = Omit<RefreshTokenType, 'id' | 'createdAt'>;
