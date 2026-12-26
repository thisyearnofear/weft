import { EXAMPLE_HASH } from '@/app/confidential/payroll/ReceiptReplay';
import { REFUND_EXAMPLE } from '@/app/portfolio/selection';

export const examples = [
  { key: 'A', name: 'Checkout', hash: EXAMPLE_HASH, yes: [90, 80], no: 25 },
  { key: 'B', name: 'Order tracking', hash: REFUND_EXAMPLE, yes: [5, 5], no: 90 },
] as const;

export const threshold = 100;

/** The fresh case in the final scene — a simulation, never recorded onchain. */
export const caseJob = { key: 'C', name: 'Gift cards', yes: [100], no: [20, 10] } as const;
