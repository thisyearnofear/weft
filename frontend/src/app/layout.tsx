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
    default: 'Weft — Milestone Release for Program Offices',
    template: '%s · Weft',
  },
  description:
    'Program officers: Weft verifies post-award checklists and writes a receipt back to your grant system of record. Canton is optional private settlement for pilots.',
  keywords: ['milestone funding', 'program office', 'Canton', 'institutional settlement', 'autonomous agents', 'escrow', 'grant programs'],
  applicationName: 'Weft',
  openGraph: {
    type: 'website',
    url: 'https://weft.persidian.com',
    siteName: 'Weft',
    title: 'Weft — Milestone Release for Program Offices',
    description:
      'Agents verify checkable deliverables; private settlement for program issuers and funders. No public-chain leakage of counterparties.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Weft — Milestone Release for Program Offices',
    description:
      'Agents verify checkable deliverables for program offices. Private Canton settlement; public EVM wedge on testnet.',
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
