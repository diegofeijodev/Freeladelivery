'use client';

import { ProfessionalArea } from '@/features/registration/area';
import { DocumentsPage } from '@/features/registration/documents-page';

export default function DocumentsRoute() {
  return <ProfessionalArea>{(registration) => <DocumentsPage registration={registration} />}</ProfessionalArea>;
}
