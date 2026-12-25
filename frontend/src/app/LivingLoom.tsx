'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { payrollTxUrl } from '@/lib/bnbPayroll';
import { EXAMPLE_HASH, STEPS } from './confidential/payroll/ReceiptReplay';
import { REFUND_EXAMPLE, portfolioPath } from './portfolio/selection';
import { LoomCloth } from './LoomCloth';
import styles from './loom.module.css';

/** Small vermilion hand-thread mark for the kicker. */
function ThreadMark() {
  return (
    <svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true">
      <path d="M1 7 C7 1, 11 13, 17 7 S24 4, 25 7" fill="none" stroke="#b23818" strokeWidth="2" strokeLinecap="round" />
      <circle cx="25" cy="7" r="1.6" fill="#b23818" />
    </svg>
  );
}

/**
 * LivingLoom — the home spread. One signature cloth, a five-stop ruled
 * timeline over the recorded example, then a ruled index of the rest.
 */
export function LivingLoom() {
  const [index, setIndex] = useState(STEPS.length - 1);
  const step = STEPS[index];
  const samplePath = portfolioPath([EXAMPLE_HASH, REFUND_EXAMPLE]);

  return (
    <div className={styles.spread}>
      <section className={styles.hero}>
        <div>
          <div className={styles.kicker}><ThreadMark /> Milestone verification</div>
          <h1 className={styles.headline}>Proof of work.<br /><em>Private pay.</em></h1>
          <p className={styles.lede}>
            Two reviewers said yes. Should the contractor be paid? Try the rule
            that decides without exposing individual votes or pay.
          </p>
          <div className={styles.actions}>
            <Link className={styles.cta} href="/proof">
              Try the decision challenge <ArrowUpRight size={15} />
            </Link>
            <a className={styles.linkbtn} href={`/confidential/payroll/${EXAMPLE_HASH}`}>Inspect receipt</a>
          </div>
        </div>
        <div className={styles.artWrap}>
          <LoomCloth hash={EXAMPLE_HASH} ballots={step.ballots} phase={step.phase} />
          <div className={styles.artCaption}>
            <span>Fig. 01&ensp;/&ensp;{step.caption}</span>
            <span className={styles.capTag}>Recorded · BSC testnet</span>
          </div>
        </div>
      </section>

      <section className={styles.timeline} aria-label="Trace the recorded payout">
        <ol className={styles.stops}>
          {STEPS.map((s, i) => (
            <li key={s.label} className={styles.stop}>
              <button type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>
                <span className={styles.n}>0{i + 1}</span>
                <span className={styles.l}>{s.label}</span>
              </button>
            </li>
          ))}
        </ol>
        <div aria-live="polite" className={styles.event}>
          <p><strong>{step.noun} {step.verb}</strong> {step.detail}</p>
          <a href={payrollTxUrl(step.tx)} target="_blank" rel="noreferrer">Block {step.block} ↗</a>
        </div>
      </section>

      <section className={styles.index} aria-label="More of Weft">
        <h2>Explore Weft</h2>
        <Link className={styles.indexRow} href={samplePath}>
          <span className={styles.t}>A woven portfolio</span>
          <span className={styles.d}>Compare two receipts for the same builder ↗</span>
        </Link>
        <Link className={styles.indexRow} href="/canton">
          <span className={styles.t}>Grant programmes</span>
          <span className={styles.d}>Post-award milestones on Canton</span>
        </Link>
        <Link className={styles.indexRow} href="/sponsor">
          <span className={styles.t}>Sponsorship</span>
          <span className={styles.d}>Fund work, watch public verdicts</span>
        </Link>
        <Link className={styles.indexRow} href="/explorer">
          <span className={styles.t}>Public milestones</span>
          <span className={styles.d}>The open explorer</span>
        </Link>
        <Link className={styles.indexRow} href="/overview">
          <span className={styles.t}>All tools</span>
          <span className={styles.d}>Operations, agents and developer tools</span>
        </Link>
      </section>
    </div>
  );
}
