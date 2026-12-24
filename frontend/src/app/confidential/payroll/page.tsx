import type { Metadata } from 'next';
import { CreatePayrollClient } from './CreatePayrollClient';

export const metadata: Metadata = {
  title: 'Sealed Payroll — BNB Privacy Hackathon',
  description:
    'Confidential milestone escrow on BSC testnet: encrypted payroll amounts, encrypted verifier ballots, and proof-carrying release.',
};

export default function SealedPayrollPage() {
  return <CreatePayrollClient />;
}
