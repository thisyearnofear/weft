import type { Metadata } from 'next';
import { CreatePayrollClient } from './CreatePayrollClient';

const PAYROLL_DESCRIPTION =
  'Sealed payroll on BSC testnet: sponsor-funded escrow, private reviewer ballots, one public settlement. Terms and status are onchain; votes and amounts stay encrypted.';

export const metadata: Metadata = {
  title: 'Sealed Payroll — a woven public receipt',
  description: PAYROLL_DESCRIPTION,
  openGraph: {
    type: 'website',
    url: 'https://weft.persidian.com/confidential/payroll',
    title: 'Weft · Sealed payroll',
    description: PAYROLL_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Weft · Sealed payroll',
    description: PAYROLL_DESCRIPTION,
  },
};

export default function SealedPayrollPage() {
  return <CreatePayrollClient />;
}
