import { User, CreateUserData } from '../entities/user';

export abstract class UserRepository {
  abstract create(user: User): Promise<void>;
  abstract findById(id: string): Promise<User | null>;
  abstract findByHubUserId(hubUserId: string): Promise<User | null>;
  abstract findByEmail(email: string): Promise<User | null>;
  abstract update(id: string, data: Partial<CreateUserData>): Promise<User>;
  abstract delete(id: string): Promise<void>;
  abstract list(): Promise<User[]>;
}
