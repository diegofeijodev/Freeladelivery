import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { PlacesModule } from '../places/places.module';
import { RestaurantsController } from './restaurants.controller';
import { RestaurantsService } from './restaurants.service';

@Module({ imports: [AuditModule, PlacesModule], controllers: [RestaurantsController], providers: [RestaurantsService] })
export class RestaurantsModule {}
