import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { Hex } from 'viem';
import { PayrollCockpit } from './PayrollCockpit';

export async function generateMetadata({ params }: { params: Promise<{ hash: string }> }): Promise<Metadata> {
  const { hash } = await params;
  const valid = /^0x[0-9a-fA-F]{64}$/.test(hash);
  const abbrev = valid ? `${hash.slice(0, 10)}…${hash.slice(-6)}` : '';
  const url = `https://weft.persidian.com/confidential/payroll/${hash.toLowerCase()}`;
  return {
    title: valid ? `Sealed payroll receipt ${abbrev}` : 'Sealed payroll receipt',
    description:
      'A public Weft receipt on BSC testnet: participants, ballot submissions and settlement status onchain. Votes, confidence and amounts stay encrypted.',
    openGraph: {
      type: 'website',
      url,
      title: `Weft sealed payroll receipt ${abbrev}`,
      description: 'Public receipt on BSC testnet — participants, ballot count and settlement status onchain.',
    },
    twitter: {
      card: 'summary_large_image',
      title: `Weft sealed payroll receipt ${abbrev}`,
      description: 'Public receipt on BSC testnet — participants, ballot count and settlement status onchain.',
    },
  };
}

export default async function SealedPayrollMilestonePage({ params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) notFound();
  return <PayrollCockpit key={hash} milestoneHash={hash as Hex} />;
}
