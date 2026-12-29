import type { Metadata } from 'next';
import { FilePage } from '@/features/staff/file';

export const metadata: Metadata = { title: 'Ficha' };

export default async function RegistrationFilePage({ params }: { params: Promise<{ id: string }> }) {
  return <FilePage id={(await params).id} />;
}
