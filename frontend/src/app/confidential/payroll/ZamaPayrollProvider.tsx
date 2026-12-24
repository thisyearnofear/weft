'use client';

import { ZamaProvider } from '@zama-fhe/react-sdk';
import { zamaPayrollConfig } from '@/lib/zamaPayroll';

export function ZamaPayrollProvider({ children }: { children: React.ReactNode }) {
  return <ZamaProvider config={zamaPayrollConfig}>{children}</ZamaProvider>;
}
