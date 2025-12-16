import { Injectable, Logger } from '@nestjs/common';
import { ICacheService } from './cache.interface';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

@Injectable()
export class MemoryCacheService implements ICacheService {
  private readonly logger = new Logger(MemoryCacheService.name);
  private cache = new Map<string, CacheEntry<unknown>>();
  private readonly defaultTtl = 300;

  get<T>(key: string): Promise<T | null> {
    const entry = this.cache.get(key);

    if (!entry) {
      return Promise.resolve(null);
    }

    if (this.isExpired(entry)) {
      this.cache.delete(key);
      return Promise.resolve(null);
    }

    this.logger.debug(`Cache HIT: ${key}`);
    return Promise.resolve(entry.value as T);
  }

  set<T>(key: string, value: T, ttl?: number): Promise<void> {
    const expiresAt = Date.now() + (ttl || this.defaultTtl) * 1000;
    this.cache.set(key, { value, expiresAt });
    this.logger.debug(`Cache SET: ${key} (TTL: ${ttl || this.defaultTtl}s)`);
    return Promise.resolve();
  }

  del(key: string): Promise<void> {
    this.cache.delete(key);
    this.logger.debug(`Cache DEL: ${key}`);
    return Promise.resolve();
  }

  reset(): Promise<void> {
    this.cache.clear();
    this.logger.debug('Cache RESET');
    return Promise.resolve();
  }

  keys(pattern: string): Promise<string[]> {
    const regex = this.patternToRegex(pattern);
    const matchingKeys: string[] = [];

    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        matchingKeys.push(key);
      }
    }

    return Promise.resolve(matchingKeys);
  }

  async has(key: string): Promise<boolean> {
    const value = await this.get(key);
    return value !== null;
  }

  private isExpired(entry: CacheEntry<unknown>): boolean {
    return Date.now() > entry.expiresAt;
  }

  private patternToRegex(pattern: string): RegExp {
    const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    const regexPattern = escaped.replace(/\*/g, '.*');
    return new RegExp(`^${regexPattern}$`);
  }
}
