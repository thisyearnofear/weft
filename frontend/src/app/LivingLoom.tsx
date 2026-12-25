'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { EXAMPLE_HASH } from './confidential/payroll/ReceiptReplay';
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
 * LivingLoom — the home spread. One signature draped cloth beside the human
 * question the product answers; the lesson does the explaining.
 */
export function LivingLoom() {
  return (
    <div className={styles.spread}>
      <section className={styles.hero}>
        <div>
          <div className={styles.kicker}><ThreadMark /> Private contractor payments</div>
          <h1 className={styles.headline}>The work is in.<br /><em>Who gets paid?</em></h1>
          <p className={styles.lede}>
            A client sets money aside. Reviewers score the work in private. The
            result pays the team or refunds the client.
          </p>
          <div className={styles.actions}>
            <Link className={styles.cta} href="/proof">
              Try the 60-second challenge <ArrowUpRight size={15} />
            </Link>
            <span className={styles.free}>No wallet · No real money</span>
          </div>
        </div>
        <div className={styles.artWrap}>
          <LoomCloth hash={EXAMPLE_HASH} ballots={3} phase="released" />
          <div className={styles.artCaption}>
            <span>A public receipt, without the pay amount.</span>
            <span className={styles.capTag}>Recorded · BSC testnet</span>
          </div>
        </div>
      </section>
    </div>
  );
}
