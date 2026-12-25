import type { Metadata } from 'next';
import { DecisionChallenge } from './DecisionChallenge';

const PROOF_DESCRIPTION =
  'Sixty seconds, two work orders: predict which one gets paid. Recorded BSC testnet receipts — no wallet, no decrypted votes.';

export const metadata: Metadata = {
  title: 'Decision challenge',
  description: PROOF_DESCRIPTION,
  openGraph: {
    type: 'website',
    title: 'Weft · Decision challenge',
    description: PROOF_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Weft · Decision challenge',
    description: PROOF_DESCRIPTION,
  },
};

export default function ProofPage() {
  return <DecisionChallenge />;
}
