import type { Metadata, Viewport } from 'next';
import { Figtree, Gabarito } from 'next/font/google';
import type { ReactNode } from 'react';
import { PREVIEW, SITE_URL } from '@/lib/site';
import './globals.css';
import { Providers } from './providers';

const gabarito = Gabarito({ subsets: ['latin'], variable: '--font-gabarito', display: 'swap' });
const figtree = Figtree({ subsets: ['latin'], variable: '--font-figtree', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Freela Delivery', template: '%s | Freela Delivery' },
  description: 'Cadastre-se para trabalhar em restaurante da sua cidade. Dá para fazer tudo pelo celular.',
  openGraph: { ...PREVIEW, title: 'Freela Delivery' },
};
export const viewport: Viewport = { themeColor: '#EAAA26', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${gabarito.variable} ${figtree.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
