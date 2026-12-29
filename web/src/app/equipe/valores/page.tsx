import type { Metadata } from 'next';
import { PricingPage } from '@/features/staff/pricing';

export const metadata: Metadata = { title: 'Valores' };

export default function Page() {
  return <PricingPage />;
}
