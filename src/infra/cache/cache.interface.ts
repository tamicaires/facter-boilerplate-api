export interface ICacheService {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttl?: number): Promise<void>;
  del(key: string): Promise<void>;
  reset(): Promise<void>;
  keys(pattern: string): Promise<string[]>;
  has(key: string): Promise<boolean>;
}

export const CACHE_SERVICE = 'CACHE_SERVICE';
