import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';
import { ICacheService } from './cache.interface';

interface RedisConfig {
  url?: string;
  host?: string;
  port?: number;
  password?: string;
  db?: number;
}

@Injectable()
export class RedisCacheService
  implements ICacheService, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(RedisCacheService.name);
  private client: RedisClientType;
  private readonly defaultTtl: number;

  constructor(private readonly configService: ConfigService) {
    this.defaultTtl = this.configService.get<number>('cache.ttl') || 300;
  }

  async onModuleInit(): Promise<void> {
    const redisConfig =
      this.configService.get<RedisConfig>('cache.redis') ?? {};

    this.client = createClient({
      url: redisConfig?.url,
      socket: {
        host: redisConfig?.host || 'localhost',
        port: redisConfig?.port || 6379,
      },
      password: redisConfig?.password || undefined,
      database: redisConfig?.db || 0,
    });

    this.client.on('error', (err) => {
      this.logger.error('Redis Client Error', err);
    });

    this.client.on('connect', () => {
      this.logger.log('Redis connected');
    });

    await this.client.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.client?.disconnect();
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);

      if (!value) {
        return null;
      }

      this.logger.debug(`Cache HIT: ${key}`);
      return JSON.parse(value) as T;
    } catch (error) {
      this.logger.error(`Cache GET error: ${key}`, error);
      return null;
    }
  }

  async set<T>(key: string, value: T, ttl?: number): Promise<void> {
    try {
      await this.client.set(key, JSON.stringify(value), {
        EX: ttl || this.defaultTtl,
      });
      this.logger.debug(`Cache SET: ${key} (TTL: ${ttl || this.defaultTtl}s)`);
    } catch (error) {
      this.logger.error(`Cache SET error: ${key}`, error);
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
      this.logger.debug(`Cache DEL: ${key}`);
    } catch (error) {
      this.logger.error(`Cache DEL error: ${key}`, error);
    }
  }

  async reset(): Promise<void> {
    try {
      await this.client.flushDb();
      this.logger.debug('Cache RESET');
    } catch (error) {
      this.logger.error('Cache RESET error', error);
    }
  }

  async keys(pattern: string): Promise<string[]> {
    try {
      return await this.client.keys(pattern);
    } catch (error) {
      this.logger.error(`Cache KEYS error: ${pattern}`, error);
      return [];
    }
  }

  async has(key: string): Promise<boolean> {
    try {
      const exists = await this.client.exists(key);
      return exists === 1;
    } catch (error) {
      this.logger.error(`Cache HAS error: ${key}`, error);
      return false;
    }
  }
}
