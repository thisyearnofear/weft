'use client';

import { useEffect, useRef } from 'react';
import { drawWeave } from '@/app/confidential/payroll/weave';
import styles from './proof.module.css';

/**
 * A 840×440 woven receipt sample drawn once on mount. Shared by the challenge
 * receipts and the verify spreads; `className` lets each page size it.
 */
export function ReceiptSwatch({ hash, phase, className }: { hash: string; phase: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    drawWeave(c, { hash, ballots: 3, phase, resultConfirmed: phase === 'released' || phase === 'refunded' });
  }, [hash, phase]);
  return <canvas ref={ref} width={840} height={440} className={className ?? styles.swatch} aria-hidden="true" />;
}
