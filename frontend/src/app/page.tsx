import type { Metadata } from 'next';
import { LivingLoom } from './LivingLoom';

const HOME_DESCRIPTION =
  'The work is in — who gets paid? Private contractor payments scored by sealed reviewer votes, settled on BSC testnet. Try the 60-second challenge.';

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
