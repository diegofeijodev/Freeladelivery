'use client';

import { AccountPage } from '@/features/registration/account-page';
import { ProfessionalArea } from '@/features/registration/area';

export const AccountRoute = ({ fromReview }: { fromReview: boolean }) => (
  <ProfessionalArea>{(registration) => <AccountPage registration={registration} fromReview={fromReview} />}</ProfessionalArea>
);
