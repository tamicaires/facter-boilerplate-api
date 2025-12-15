import { randomUUID } from 'crypto';
import { z } from 'zod';

export class User implements UserType {
  public readonly id: string;
  public name: string;
  public email: string;
  public password: string;
  public avatar: string | null;
  public emailVerified: Date | null;
  public isActive: boolean;
  public createdAt: Date;
  public updatedAt: Date;

  constructor(data: UserType) {
    const validatedData = userSchema.parse(data);

    Object.assign(this, validatedData);

    this.id = validatedData.id ?? randomUUID();
    this.avatar = validatedData.avatar ?? null;
    this.emailVerified = validatedData.emailVerified ?? null;
    this.isActive = validatedData.isActive ?? true;
    this.createdAt = validatedData.createdAt ?? new Date();
    this.updatedAt = validatedData.updatedAt ?? new Date();
  }
}

export const userSchema = z.object({
  id: z.string().cuid('ID inválido.').optional(),
  name: z
    .string()
    .min(1, 'O nome é obrigatório.')
    .max(100, 'O nome deve ter no máximo 100 caracteres.'),
  email: z.string().email('Formato de e-mail inválido.'),
  password: z.string().min(6, 'A senha deve ter no mínimo 6 caracteres.'),
  avatar: z.string().url('URL do avatar inválida.').nullable().optional(),
  emailVerified: z.date().nullable().optional(),
  isActive: z.boolean().default(true).optional(),
  createdAt: z
    .date()
    .default(() => new Date())
    .optional(),
  updatedAt: z
    .date()
    .default(() => new Date())
    .optional(),
});

export type UserType = z.infer<typeof userSchema>;

export type CreateUserData = Omit<
  UserType,
  'id' | 'createdAt' | 'updatedAt' | 'emailVerified' | 'isActive' | 'avatar'
>;
