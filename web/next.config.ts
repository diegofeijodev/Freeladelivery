import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  images: { qualities: [75, 85] },
  // Endereços do protótipo que ocupava este domínio até 29/12/2026.
  async redirects() {
    return [
      { source: '/login', destination: '/entrar', permanent: true },
      { source: '/cadastro-freelancer', destination: '/cadastro', permanent: true },
      { source: '/esqueci-minha-senha', destination: '/esqueci-a-senha', permanent: true },
      { source: '/inicio', destination: '/', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'geolocation=(), microphone=()' },
        ],
      },
    ];
  },
};

export default config;
