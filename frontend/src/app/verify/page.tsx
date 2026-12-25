import type { Metadata } from 'next';
import { VerifyEvidence } from './VerifyEvidence';

const VERIFY_DESCRIPTION =
  'The two recorded BSC testnet settlements behind the challenge: receipt links, verdict proofs, privacy limits, and a read-only check you can run.';

export const metadata: Metadata = {
  title: 'Verify the settlements',
  description: VERIFY_DESCRIPTION,
  openGraph: {
    type: 'website',
    title: 'Verify the settlements — Weft',
    description: VERIFY_DESCRIPTION,
    images: [{ url: '/opengraph-image.png', width: 1200, height: 630, alt: 'Weft — Proof of work, private pay' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Verify the settlements — Weft',
    description: VERIFY_DESCRIPTION,
    images: [{ url: '/opengraph-image.png', alt: 'Weft — Proof of work, private pay' }],
  },
};

export default function VerifyPage() {
  return <VerifyEvidence />;
}
