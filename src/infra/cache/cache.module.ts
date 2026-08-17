import { Module, Global, DynamicModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CACHE_SERVICE } from './cache.interface';
import { MemoryCacheService } from './memory-cache.service';
import { RedisCacheService } from './redis-cache.service';
import cacheConfig from '../../config/cache.config';

@Global()
@Module({})
export class CacheModule {
  static forRoot(): DynamicModule {
    const cacheStore = process.env.CACHE_STORE || 'memory';

    return {
      module: CacheModule,
      imports: [ConfigModule.forFeature(cacheConfig)],
      providers: [
        {
          provide: CACHE_SERVICE,
          useClass:
            cacheStore === 'redis' ? RedisCacheService : MemoryCacheService,
        },
      ],
      exports: [CACHE_SERVICE],
    };
  }
}
