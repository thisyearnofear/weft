import type { Metadata } from 'next';
import { DecisionChallenge } from './DecisionChallenge';

const PROOF_DESCRIPTION =
  'Test tokens only. Predict a contractor payment, trace three sealed reviews and see what stays private. No wallet or real money.';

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
