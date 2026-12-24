import type { ReactNode } from 'react';
import { ZamaPayrollProvider } from './ZamaPayrollProvider';

export default function SealedPayrollLayout({ children }: { children: ReactNode }) {
  return <ZamaPayrollProvider>{children}</ZamaPayrollProvider>;
}
