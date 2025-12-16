import { Module, Global } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CACHE_SERVICE } from './cache.interface';
import { MemoryCacheService } from './memory-cache.service';
import { RedisCacheService } from './redis-cache.service';
import cacheConfig from '../../config/cache.config';

@Global()
@Module({
  imports: [ConfigModule.forFeature(cacheConfig)],
  providers: [
    MemoryCacheService,
    RedisCacheService,
    {
      provide: CACHE_SERVICE,
      useFactory: (
        configService: ConfigService,
        memoryCache: MemoryCacheService,
        redisCache: RedisCacheService,
      ) => {
        const store = configService.get<string>('cache.store');
        return store === 'redis' ? redisCache : memoryCache;
      },
      inject: [ConfigService, MemoryCacheService, RedisCacheService],
    },
  ],
  exports: [CACHE_SERVICE],
})
export class CacheModule {}
