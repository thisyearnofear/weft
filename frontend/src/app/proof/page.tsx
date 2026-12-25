import type { Metadata } from 'next';
import { DecisionChallenge } from './DecisionChallenge';

const PROOF_DESCRIPTION =
  'Two jobs. Two yes votes each. Only one pays — can you tell which? Inspect the real testnet receipts. 60 seconds, no wallet.';

export const metadata: Metadata = {
  title: 'Decision challenge',
  description: PROOF_DESCRIPTION,
  openGraph: {
    type: 'website',
    title: 'Two jobs. Two yes votes each. Which pays out?',
    description: PROOF_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Two jobs. Two yes votes each. Which pays out?',
    description: PROOF_DESCRIPTION,
  },
};

export default function ProofPage() {
  return <DecisionChallenge />;
}
