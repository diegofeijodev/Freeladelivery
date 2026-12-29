import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Seu cadastro', robots: { index: false } };
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return children;
}
