import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { AuditModule } from '../audit/audit.module';
import { PlacesModule } from '../places/places.module';
import { RegistrationModule } from '../registration/registration.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [AccountsModule, AuditModule, PlacesModule, RegistrationModule],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
