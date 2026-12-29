import type { Metadata } from 'next';
import { Restaurants } from '@/features/staff/restaurants';

export const metadata: Metadata = { title: 'Restaurantes' };

export default function Page() {
  return <Restaurants />;
}
