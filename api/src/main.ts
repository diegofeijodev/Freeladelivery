import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { APP_OPTIONS, configureApp, createAdapter } from './app';
import { AppModule } from './app.module';
import { loadEnv, readEnvFile } from './common/config/env';

async function bootstrap(): Promise<void> {
  readEnvFile();
  const env = loadEnv();
  const logger = new ConsoleLogger({ json: env.NODE_ENV === 'production' });
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, createAdapter(env), { ...APP_OPTIONS, logger });
  await configureApp(app, env);
  app.enableShutdownHooks();
  await app.listen(env.PORT, '0.0.0.0');
}

void bootstrap();
