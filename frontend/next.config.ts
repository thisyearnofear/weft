import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  compress: true,
  // Daytona proxy hostnames are used for remote browser validation of the
  // encrypted-payroll flow. Development-only; production ignores this setting.
  allowedDevOrigins: ['**.daytonaproxy03.net'],
  // The observability demo route shells out to a Python script located by an
  // env-var path. Exclude that route's trace from pulling in the whole repo.
  outputFileTracingExcludes: {
    '/api/observability/demo': ['**/*'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.fal.run',
      },
      {
        protocol: 'https',
        hostname: '**.0g.ai',
      },
    ],
  },
  async redirects() {
    return [
      // Recovery drill folded into Operations; old links keep working
      { source: '/recovery', destination: '/operations', permanent: true },
      { source: '/builder', destination: '/', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        source: '/confidential/payroll/:path*',
        headers: [
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
        ],
      },
      {
        source: '/zama-v14/:path*',
        headers: [
          { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
        ],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
