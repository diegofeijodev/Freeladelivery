import type { Metadata } from 'next';
import { Registrations } from '@/features/staff/registrations';

export const metadata: Metadata = { title: 'Cadastros' };

export default function RegistrationsPage() {
  return <Registrations />;
}
