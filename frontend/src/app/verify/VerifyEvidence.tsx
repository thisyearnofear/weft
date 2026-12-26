'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { EXAMPLE_SETTLEMENTS } from '@/app/confidential/payroll/ReceiptReplay';
import { BNB_PAYROLL, payrollAddressUrl, payrollTxUrl } from '@/lib/bnbPayroll';
import { portfolioPath } from '@/app/portfolio/selection';
import { ConfidenceRule } from '@/app/proof/ConfidenceRule';
import { ReceiptSwatch } from '@/app/proof/ReceiptSwatch';
import { examples, threshold } from '@/app/proof/examples';
import styles from './verify.module.css';

type Chapter = 'receipts' | 'privacy' | 'check' | 'playground';
const CHAPTERS: { id: Chapter; label: string }[] = [
  { id: 'receipts', label: 'Settlements' },
  { id: 'privacy', label: 'Privacy & limits' },
  { id: 'check', label: 'Run check' },
  { id: 'playground', label: 'Try scores' },
];
const isChapter = (id: string): id is Chapter => CHAPTERS.some((c) => c.id === id);

const subscribeHash = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};
const readHash = () => window.location.hash.slice(1);

/**
 * VerifyEvidence — the technical page behind the challenge as four focused
 * spreads. The URL hash picks the spread: #receipts for the settlement trail,
 * #privacy, #check, #playground. Deep links and browser Back work; only the
 * active spread is in the DOM. Test tokens only.
 */
export function VerifyEvidence() {
  const [scores, setScores] = useState<[number, number]>([5, 5]);
  const hash = useSyncExternalStore(subscribeHash, readHash, () => '');
  const chapter: Chapter = isChapter(hash) ? hash : 'receipts';

  const spreadRef = useRef<HTMLElement>(null);
  const mounted = useRef(false);
  // Focus the spread's chapter title on chapter change (not on mount).
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    spreadRef.current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [chapter]);

  return (
    <article className={styles.page}>
      <header className={styles.intro}>
        <p className={styles.kicker}>BSC testnet · Test tokens · No wallet</p>
        <nav className={styles.toc} aria-label="Verify chapters">
          {CHAPTERS.map(({ id, label }) => (
            <a key={id} href={`#${id}`} className={styles.tocLink} aria-current={chapter === id ? 'location' : undefined}>
              {label}
            </a>
          ))}
        </nav>
      </header>

      <section ref={spreadRef} className={styles.spread} key={chapter}>

        {/* ---------- #receipts · settlements ---------- */}
        {chapter === 'receipts' && (
          <div aria-label="Recorded settlements">
            <h1 className={styles.headline} tabIndex={-1}>Follow the <em>money.</em></h1>
            <p className={styles.lede}>The contract verifies the verdict, not the reviewers’ judgement.</p>
            <div className={styles.cutouts}>
              {examples.map((ex) => {
                const settled = EXAMPLE_SETTLEMENTS[ex.hash];
                const paid = settled.phase === 'released';
                return (
                  <div key={ex.key} className={styles.cutout}>
                    <a href={`/confidential/payroll/${ex.hash}`} className={styles.cutoutImg} aria-label={`Job ${ex.key} — open full receipt`}>
                      <h2 className={styles.cutoutName}>Job {ex.key} · Open receipt ↗</h2>
                      <ReceiptSwatch hash={ex.hash} phase={settled.phase} className={styles.swatchImg} />
                    </a>
                    <p className={styles.outcome} data-paid={paid}>
                      {paid ? 'Paid → team' : 'Refunded → client'}
                      {!paid && <span className={styles.note}> — rejected, not timed out</span>}
                    </p>
                    <p className={styles.links}>
                      <a href={payrollTxUrl(settled.confirmation)} target="_blank" rel="noreferrer" aria-label={`Job ${ex.key} verdict proof`}>Verdict proof ↗</a>
                      <a href={payrollTxUrl(settled.settlement)} target="_blank" rel="noreferrer" aria-label={`Job ${ex.key} ${paid ? 'release' : 'refund'} transaction`}>{paid ? 'Release' : 'Refund'} tx ↗</a>
                    </p>
                  </div>
                );
              })}
            </div>
            <p className={styles.links}>
              <a href={portfolioPath([examples[0].hash, examples[1].hash])}>Compare both receipts ↗</a>
            </p>
          </div>
        )}

        {/* ---------- #privacy · what shows, what stays sealed ---------- */}
        {chapter === 'privacy' && (
          <div aria-label="Public versus sealed">
            <h1 className={styles.headline} tabIndex={-1}>What shows. What stays <em>sealed.</em></h1>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead><tr><th>Public onchain</th><th>Not disclosed by the contract</th></tr></thead>
                <tbody>
                  <tr><td>Wallets, split percentages, timing</td><td>Individual votes, confidence scores and weighted tally</td></tr>
                  <tr><td>Evidence and ciphertext commitments</td><td>Escrow amount (sponsor and approved viewers)</td></tr>
                  <tr><td>Final verdict and settlement</td><td>Each holder’s token balance (they decrypt their own)</td></tr>
                </tbody>
              </table>
            </div>
            <h3 className={styles.subTitle}>Limits worth knowing</h3>
            <ul className={styles.list}>
              <li>Wrapping exactly the payment amount in public just before funding can give it away.</li>
              <li>Reviewers can still coordinate offchain.</li>
              <li>Policy thresholds are owner-adjustable; this demo uses mock test tokens.</li>
              <li>The gateway has delayed proofs. Once finalized, a job waiting for proof has no timeout.</li>
            </ul>
          </div>
        )}

        {/* ---------- #check · the read-only check ---------- */}
        {chapter === 'check' && (
          <div aria-label="Run the read-only check">
            <h1 className={styles.headline} tabIndex={-1}>Run the <em>check.</em></h1>
            <ul className={styles.list}>
              <li>Zama FHE checks two gates on encrypted inputs: <b>at least two yes votes</b> and <b>at least {threshold} points</b> from those votes.</li>
              <li>The contract verifies a <b>KMS proof of the final yes/no verdict</b> — individual ballots stay encrypted.</li>
              <li>From the repo root, compare seven transactions per job with the recorded events and final state. This checks the contract accepted the proof, not the KMS signatures independently.</li>
            </ul>
            <pre className={styles.code}><code>{'npm ci --prefix frontend\nnode scripts/bnb/verify-receipts.mjs'}</code></pre>
            <p className={styles.links}>
              <a href={payrollAddressUrl(BNB_PAYROLL.payroll)} target="_blank" rel="noreferrer">Deployed contract ↗</a>
              <a href="https://github.com/thisyearnofear/weft/blob/main/contracts-bnb/src/WeftSealedPayroll.sol" target="_blank" rel="noreferrer">Contract source ↗</a>
              <a href="https://github.com/thisyearnofear/weft/blob/main/docs/submissions/bnb-sealed-payroll.md" target="_blank" rel="noreferrer">Judge docs ↗</a>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/confidential/payroll#github">Check GitHub evidence</a>
            </p>
          </div>
        )}

        {/* ---------- #playground · try your own scores ---------- */}
        {chapter === 'playground' && (
          <div aria-label="Try your own scores">
            <h1 className={styles.headline} tabIndex={-1}>Try your own <em>scores.</em></h1>
            <p className={styles.caption}>Simulation · local only · needs two yes votes + {threshold} points</p>
            <p className={styles.lede}>90+80 and 5+5 are scripted examples, not decrypted ballots.</p>
            <div className={styles.play}>
              {([0, 1] as const).map((i) => (
                <label key={i} className={styles.slider}>
                  <span>Yes vote {i + 1}: <b>{scores[i]}</b></span>
                  <input
                    type="range" min={1} max={100} value={scores[i]}
                    onChange={(e) => {
                      const next: [number, number] = [...scores];
                      next[i] = Number(e.target.value);
                      setScores(next);
                    }}
                  />
                </label>
              ))}
              <ConfidenceRule scores={scores} simulation />
              <button type="button" className={styles.ghostBtn} onClick={() => setScores([5, 5])}>Reset to 5 + 5</button>
            </div>
          </div>
        )}
      </section>
    </article>
  );
}
