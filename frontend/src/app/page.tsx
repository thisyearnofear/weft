import type { Metadata } from 'next';
import { LivingLoom } from './LivingLoom';

const HOME_DESCRIPTION =
  'Weft verifies milestone work with sealed reviewer ballots and settles pay onchain. Proof of work, private pay — public receipts on BSC testnet.';

export const metadata: Metadata = {
  title: { absolute: 'Weft — Proof of work, private pay' },
  description: HOME_DESCRIPTION,
  openGraph: {
    type: 'website',
    url: 'https://weft.persidian.com',
    title: 'Weft — Proof of work, private pay',
    description: HOME_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Weft — Proof of work, private pay',
    description: HOME_DESCRIPTION,
  },
};

export default function Home() {
  return <LivingLoom />;
}
