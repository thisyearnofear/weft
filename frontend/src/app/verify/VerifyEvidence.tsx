'use client';

import { useState } from 'react';
import { EXAMPLE_SETTLEMENTS } from '@/app/confidential/payroll/ReceiptReplay';
import { BNB_PAYROLL, payrollAddressUrl, payrollTxUrl } from '@/lib/bnbPayroll';
import { portfolioPath } from '@/app/portfolio/selection';
import { ConfidenceRule } from '@/app/proof/ConfidenceRule';
import { examples, threshold } from '@/app/proof/examples';
import styles from './verify.module.css';

/**
 * VerifyEvidence — the first-class technical page behind the challenge. Real
 * receipt + transaction links, the public/sealed matrix, privacy limits, and
 * the read-only check a judge can run. Test tokens only.
 */
export function VerifyEvidence() {
  const [scores, setScores] = useState<[number, number]>([5, 5]);
  return (
    <article className={styles.page}>
      <header className={styles.intro}>
        <p className={styles.kicker}>BSC testnet · Test tokens</p>
        <h1 className={styles.headline}>Verify the <em>settlements</em></h1>
        <p className={styles.lede}>
          Follow each job from a verified decision to a payment or refund.
          No wallet needed.
        </p>
      </header>

      <section className={styles.receipts} id="receipts" aria-label="Recorded receipts">
        {examples.map((ex) => {
          const settled = EXAMPLE_SETTLEMENTS[ex.hash];
          const paid = settled.phase === 'released';
          return (
            <div key={ex.key} className={styles.receiptRow}>
              <div>
                <h2 className={styles.jobTitle}>Job {ex.key}</h2>
                <p className={styles.outcome}>
                  {paid ? 'Paid → team' : 'Refunded → client'}
                  {!paid && <span className={styles.note}> — rejected verdict, not a timeout</span>}
                </p>
              </div>
              <p className={styles.links}>
                <a href={`/confidential/payroll/${ex.hash}`} aria-label={`Job ${ex.key} receipt`}>Receipt ↗</a>
                <a href={payrollTxUrl(settled.confirmation)} target="_blank" rel="noreferrer" aria-label={`Job ${ex.key} verdict proof`}>Verdict proof ↗</a>
                <a href={payrollTxUrl(settled.settlement)} target="_blank" rel="noreferrer" aria-label={`Job ${ex.key} ${paid ? 'release' : 'refund'} transaction`}>{paid ? 'Release' : 'Refund'} tx ↗</a>
              </p>
            </div>
          );
        })}
        <p className={styles.links}>
          <a href={portfolioPath([examples[0].hash, examples[1].hash])}>Compare both receipts ↗</a>
        </p>
      </section>

      <section aria-label="Public versus sealed">
        <h2 className={styles.sectionTitle}>Public vs. sealed</h2>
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
      </section>

      <section aria-label="How the verdict is computed">
        <h2 className={styles.sectionTitle}>How the verdict was computed</h2>
        <ul className={styles.list}>
          <li>These were <b>scripted review inputs, not decrypted ballots</b>. The scores shown (90+80 and 5+5) are the published test inputs.</li>
          <li>Zama FHE checks two conditions on encrypted inputs: <b>at least two yes votes</b> and <b>at least {threshold} points</b> from those votes.</li>
          <li>The contract checks a <b>KMS proof for the final yes/no verdict</b>. Individual ballots stay encrypted.</li>
        </ul>
      </section>

      <section aria-label="Privacy limits and caveats">
        <h2 className={styles.sectionTitle}>Privacy limits</h2>
        <ul className={styles.list}>
          <li>Public: addresses, timing, splits, ciphertext handles, evidence commitments.</li>
          <li>Wrapping exactly the payment amount in public just before funding can give it away.</li>
          <li>Reviewers can still coordinate offchain.</li>
          <li>Policy thresholds are owner-adjustable; this demo uses mock test tokens.</li>
          <li>The gateway has shown delays; a finalized job waiting for proof has no timeout.</li>
        </ul>
      </section>

      <section aria-label="Run the read-only check">
        <h2 className={styles.sectionTitle}>Run the read-only check</h2>
        <p className={styles.lede}>From the repo root, compare seven transactions per job with the recorded events and final state. This checks that the contract accepted the proof, not the KMS signatures independently.</p>
        <pre className={styles.code}><code>{'npm ci --prefix frontend\nnode scripts/bnb/verify-receipts.mjs'}</code></pre>
      </section>

      <p className={styles.links}>
        <a href={payrollAddressUrl(BNB_PAYROLL.payroll)} target="_blank" rel="noreferrer">Deployed contract ↗</a>
        <a href="https://github.com/thisyearnofear/weft/blob/main/contracts-bnb/src/WeftSealedPayroll.sol" target="_blank" rel="noreferrer">Contract source ↗</a>
        <a href="https://github.com/thisyearnofear/weft/blob/main/docs/submissions/bnb-sealed-payroll.md" target="_blank" rel="noreferrer">Judge docs ↗</a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/confidential/payroll#github">Check GitHub evidence</a>
      </p>

      <section className={styles.play} aria-label="Try your own scores">
        <h2 className={styles.sectionTitle}>Try your own scores</h2>
        <p className={styles.caption}>Simulation · local only</p>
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
      </section>
    </article>
  );
}
