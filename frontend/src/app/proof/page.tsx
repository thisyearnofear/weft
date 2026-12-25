import type { Metadata } from 'next';
import { DecisionChallenge } from './DecisionChallenge';

const PROOF_DESCRIPTION =
  'Imagine you hired a developer. Predict which job pays, test a one-point change and inspect the real testnet receipts. No wallet needed.';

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
