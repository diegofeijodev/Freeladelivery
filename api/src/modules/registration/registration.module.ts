import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { AuditModule } from '../audit/audit.module';
import { PlacesModule } from '../places/places.module';
import { DocumentsService } from './documents.service';
import { RegistrationController } from './registration.controller';
import { RegistrationService } from './registration.service';
import { ReviewService } from './review.service';

@Module({
  imports: [AccountsModule, AuditModule, PlacesModule],
  controllers: [RegistrationController],
  providers: [RegistrationService, DocumentsService, ReviewService],
  exports: [RegistrationService, DocumentsService, ReviewService],
})
export class RegistrationModule {}
