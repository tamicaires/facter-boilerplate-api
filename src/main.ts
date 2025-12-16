import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import * as cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { validateEnv } from './config';
import { ValidationException } from './core/exceptions';
import { mapValidationErrors } from './shared/utils/validation.mapper';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Validar env antes de tudo
  const env = validateEnv();

  const app = await NestFactory.create(AppModule);

  // Cookie parser (para httpOnly cookies de autenticação)
  app.use(cookieParser());

  // CORS
  app.enableCors({
    origin: env.FRONTEND_URL,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  // Global prefix
  app.setGlobalPrefix('api');

  // Validation pipe com exception factory customizada
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      exceptionFactory: (errors) => {
        const fields = mapValidationErrors(errors);
        throw new ValidationException(fields);
      },
    }),
  );

  await app.listen(env.PORT);
  logger.log(`🚀 Server running on http://localhost:${env.PORT}/api`);
}

void bootstrap();
