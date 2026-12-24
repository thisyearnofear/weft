import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { Hex } from 'viem';
import { PayrollCockpit } from './PayrollCockpit';

export const metadata: Metadata = {
  title: 'Sealed Payroll Milestone',
  description: 'Encrypted cUSDC escrow, sealed verifier ballots, and proof-carrying confidential payout on BSC testnet.',
};

export default async function SealedPayrollMilestonePage({ params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) notFound();
  return <PayrollCockpit milestoneHash={hash as Hex} />;
}
