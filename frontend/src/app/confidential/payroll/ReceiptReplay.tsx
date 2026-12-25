'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { payrollTxUrl } from '@/lib/bnbPayroll';
import { REFUND_EXAMPLE } from '../../portfolio/selection';
import { Weave } from './Weave';
import styles from './atelier.module.css';

/** The recorded example — the same five public BSC testnet events. */
export const EXAMPLE_HASH = '0x23b5e9237c325fab30bf7ee189c593277ff83af7c08d8da7701b26cee10b3e61' as const;

export type ReplayStep = {
  label: string;
  noun: string;
  verb: string;
  detail: string;
  block: string;
  tx: string;
  ballots: number;
  phase: string;
  caption: string;
};

export const STEPS: ReplayStep[] = [
  {
    label: 'Funded', noun: 'Escrow', verb: 'funded.',
    detail: 'The sponsor funded the work order. The split is public: 70% and 30%. The amount is encrypted.',
    block: '150371013', tx: '0x2d70d2aa599a03a7975d55179e79152c3edbe85504deededa2a96aed41afadc4',
    ballots: 0, phase: 'funded', caption: 'Escrow funded · No ballots',
  },
  {
    label: '1 ballot', noun: 'First ballot', verb: 'sealed.',
    detail: 'One verifier submitted a review. Its vote and confidence remain encrypted.',
    block: '150371496', tx: '0xfeaaf655d8ea317262e87422a066a1c62c3aa85e4de64012915edb1b39ced49f',
    ballots: 1, phase: 'voting-open', caption: '1 thread · 1 sealed ballot',
  },
  {
    label: '3 ballots', noun: 'Voting', verb: 'closed.',
    detail: 'All three ballots are in. The result still needs proof. Three submissions do not mean three approvals.',
    block: '150371555', tx: '0x3494cc2fac0fe7ecd893adf4adfccca7ddbec5c8c318ba4500c51c2f538104c1',
    ballots: 3, phase: 'awaiting-proof', caption: '3 ballots · Proof pending',
  },
  {
    label: 'Verified', noun: 'Work', verb: 'verified.',
    detail: 'The contract accepted proof that both voting rules passed. The payout has not been released yet.',
    block: '150422481', tx: '0x9295481050d133aaac71c91ba637543572159f6c4796ad3a5a09cf1fd5542a17',
    ballots: 3, phase: 'verified', caption: '3 ballots · Bound edge: verified',
  },
  {
    label: 'Released', noun: 'Payout', verb: 'released.',
    detail: 'Three sealed reviews led to one public decision. The contract released the payout to two recipients.',
    block: '150422492', tx: '0x4f4d5bc721c878c0054b3c2d8b3d6d52d3ab9681a13b5f34ce676fbdb2324111',
    ballots: 3, phase: 'released', caption: '3 ballots · Bound edge: verified · Double hem: released',
  },
];

/** Recorded settlement tx refs for the two live examples — judges can compare both outcomes. */
export const EXAMPLE_SETTLEMENTS: Record<string, { phase: string; confirmation: string; settlement: string; other: string }> = {
  [EXAMPLE_HASH]: { phase: 'released', confirmation: STEPS[3].tx, settlement: STEPS[4].tx, other: REFUND_EXAMPLE },
  [REFUND_EXAMPLE]: { phase: 'refunded', confirmation: '0xb5be433d873c0651393a09f4520fca0c1b0dad92c8e85e30d22c7f8de58b2a53', settlement: '0xab1c69f7dc5888579cb709427f0e7a1d168d1484a4d070f760b83d934073ac4f', other: EXAMPLE_HASH },
};

export function ReceiptReplay() {
  const [selected, setSelected] = useState(STEPS.length - 1);
  const step = STEPS[selected];

  return (
    <>
      <section className={styles.hero}>
        <div>
          <div className={styles.kicker}>Sealed payroll &middot; BSC testnet</div>
          <h1 className={styles.promise}>Prove the work.<br /><i>Protect the pay.</i></h1>
          <p className={styles.lede}>
            Independent reviewers vote in private. One public decision determines
            whether the escrow pays the team or returns to the sponsor.
          </p>
          <div className={styles.actions}>
            <Link className={styles.cta} href={`/confidential/payroll/${EXAMPLE_HASH}`}>
              Open receipt <ArrowUpRight size={16} />
            </Link>
            <a className={styles.linkbtn} href="#create">Create work order</a>
            <a className={styles.linkbtn} href="/proof">Try the decision challenge</a>
          </div>
        </div>
        <Weave
          hash={EXAMPLE_HASH}
          ballots={step.ballots}
          phase={step.phase}
          caption={step.caption}
          tag="Recorded example"
          animate
        />
      </section>

      <section className={styles.trace} aria-label="Trace the recorded payout">
        <div className={styles.traceHead}>
          <h2>Trace a payout</h2>
          <span className={styles.tag}>Recorded · Not live</span>
        </div>
        <div className={styles.steps} role="group" aria-label="Receipt steps">
          {STEPS.map((s, i) => (
            <button
              key={s.label}
              type="button"
              className={styles.step}
              aria-pressed={i === selected}
              onClick={() => setSelected(i)}
            >
              <span className={styles.n}>0{i + 1}</span>
              <span className={styles.l}>{s.label}</span>
            </button>
          ))}
        </div>
        <div aria-live="polite" className={styles.event}>
          <p><strong>{step.noun} {step.verb}</strong> {step.detail}</p>
          <a href={payrollTxUrl(step.tx)} target="_blank" rel="noreferrer">
            Block {step.block} ↗
          </a>
        </div>
      </section>
    </>
  );
}
