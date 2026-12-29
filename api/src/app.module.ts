import { Global, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DiskDocumentStorage } from './adapters/disk-document-storage';
import { HttpCepLookup } from './adapters/http-cep-lookup';
import { LogMailer } from './adapters/log-mailer';
import { SessionGuard } from './common/auth/session.guard';
import { SessionService } from './common/auth/session.service';
import { ENV, Env, loadEnv } from './common/config/env';
import { PrismaService } from './common/database/prisma.service';
import { HttpExceptionFilter } from './common/errors/http-exception.filter';
import { HealthController } from './common/health/health.controller';
import { DEFAULT_LIMIT } from './common/http/limits';
import { AuthModule } from './modules/auth/auth.module';
import { PlacesModule } from './modules/places/places.module';
import { PricingModule } from './modules/pricing/pricing.module';
import { RegistrationModule } from './modules/registration/registration.module';
import { RestaurantsModule } from './modules/restaurants/restaurants.module';
import { StaffModule } from './modules/staff/staff.module';
import { CEP_LOOKUP } from './ports/cep-lookup';
import { DOCUMENT_STORAGE } from './ports/document-storage';
import { MAILER } from './ports/mailer';

/** O que todo módulo usa. É aqui que cada porta ganha o seu adaptador. */
@Global()
@Module({
  providers: [
    { provide: ENV, useFactory: () => loadEnv() },
    PrismaService,
    SessionService,
    { provide: DOCUMENT_STORAGE, inject: [ENV], useFactory: (env: Env) => new DiskDocumentStorage(env.STORAGE_DIR) },
    { provide: CEP_LOOKUP, useFactory: () => new HttpCepLookup() },
    { provide: MAILER, inject: [ENV], useFactory: (env: Env) => new LogMailer(env.NODE_ENV === 'development') },
  ],
  exports: [ENV, PrismaService, SessionService, DOCUMENT_STORAGE, CEP_LOOKUP, MAILER],
})
export class CommonModule {}

@Module({
  imports: [
    CommonModule,
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({ throttlers: [DEFAULT_LIMIT], skipIf: () => env.THROTTLE_DISABLED }),
    }),
    AuthModule,
    RegistrationModule,
    PlacesModule,
    PricingModule,
    RestaurantsModule,
    StaffModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    // A ordem importa: o limite vem antes, para tentativa em massa nem chegar a consultar a sessão.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
})
export class AppModule {}
