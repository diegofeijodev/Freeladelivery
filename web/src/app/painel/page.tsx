'use client';

import { ProfessionalArea } from '@/features/registration/area';
import { Panel } from '@/features/registration/panel';

export default function PanelPage() {
  return <ProfessionalArea>{(registration) => <Panel registration={registration} />}</ProfessionalArea>;
}
