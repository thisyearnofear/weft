import type { Metadata, Viewport } from 'next';
import './globals.css';
import '@rainbow-me/rainbowkit/styles.css';
import { Providers } from '@/lib/providers';
import { SiteFrame } from '@/components/SiteFrame';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://weft.persidian.com'),
  title: {
    default: 'Weft — Proof of work, private pay',
    template: '%s · Weft',
  },
  description:
    'Confidential milestone payments onchain: reviewers vote in private, only the verdict is public, and payout or refund settles with a proof anyone can check.',
  keywords: ['confidential payments', 'milestone payments', 'Zama FHE', 'encrypted ballots', 'freelancer escrow', 'BSC', 'verifiable receipts'],
  applicationName: 'Weft',
  openGraph: {
    type: 'website',
    url: 'https://weft.persidian.com',
    siteName: 'Weft',
    title: 'Weft — Proof of work, private pay',
    description:
      'Reviewers vote in private. Only the verdict is public. Payout or refund settles onchain with a proof anyone can check — no wallet needed to inspect.',
  },
  twitter: {
    card: 'summary_large_image',
    site: '@thisyearnofear',
    creator: '@thisyearnofear',
    title: 'Weft — Proof of work, private pay',
    description:
      'Reviewers vote in private. Only the verdict is public. Payout or refund settles onchain with a proof anyone can check.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <SiteFrame>{children}</SiteFrame>
        </Providers>
      </body>
    </html>
  );
}
