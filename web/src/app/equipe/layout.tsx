import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { StaffArea } from '@/features/staff/area';

export const metadata: Metadata = { title: 'Equipe', robots: { index: false } };

export default function StaffLayout({ children }: { children: ReactNode }) {
  return <StaffArea>{children}</StaffArea>;
}
