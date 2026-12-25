import { EXAMPLE_HASH } from '@/app/confidential/payroll/ReceiptReplay';
import { REFUND_EXAMPLE } from '@/app/portfolio/selection';

export const examples = [
  { key: 'A', hash: EXAMPLE_HASH, yes: [90, 80], no: 25 },
  { key: 'B', hash: REFUND_EXAMPLE, yes: [5, 5], no: 90 },
] as const;

export const threshold = 100;
