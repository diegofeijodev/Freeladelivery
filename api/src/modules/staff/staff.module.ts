import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { AuditModule } from '../audit/audit.module';
import { RegistrationModule } from '../registration/registration.module';
import { StaffController } from './staff.controller';
import { StaffService } from './staff.service';

@Module({ imports: [AccountsModule, AuditModule, RegistrationModule], controllers: [StaffController], providers: [StaffService] })
export class StaffModule {}
