'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { drawWeave } from '@/app/confidential/payroll/weave';
import { EXAMPLE_SETTLEMENTS, EXAMPLE_HASH } from '@/app/confidential/payroll/ReceiptReplay';
import { BNB_PAYROLL, payrollAddressUrl, payrollTxUrl } from '@/lib/bnbPayroll';
import { portfolioPath, REFUND_EXAMPLE } from '@/app/portfolio/selection';
import styles from './proof.module.css';

const examples = [
  { key: 'A', hash: EXAMPLE_HASH, yes: [90, 80], no: 25 },
  { key: 'B', hash: REFUND_EXAMPLE, yes: [5, 5], no: 90 },
] as const;

const OPTIONS = ['A only', 'B only', 'Both', 'Neither'];
const ANSWER = 'A only';

/**
 * A 60-second guessing game over two recorded BSC testnet milestones. Votes are
 * disclosed test inputs — never decrypted ballots; the outcomes are real chain
 * receipts. Everything below the fold stays reachable without a wallet.
 */
export function DecisionChallenge() {
  const [guess, setGuess] = useState<string | null>(null);
  const [scores, setScores] = useState<[number, number]>([5, 5]);
  const [copied, setCopied] = useState('');
  const [feedback, setFeedback] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const revealed = guess !== null;
  const resultRef = useRef<HTMLParagraphElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const feedbackRef = useRef<HTMLTextAreaElement>(null);
  const canvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});

  const sum = scores[0] + scores[1];
  const correct = guess === ANSWER;

  // focus and scroll to the verdict when it appears
  useEffect(() => {
    if (!revealed) return;
    resultRef.current?.focus({ preventScroll: true });
    resultRef.current?.scrollIntoView({ block: 'start' });
  }, [revealed]);

  useEffect(() => {
    for (const ex of examples) {
      const c = canvasRefs.current[ex.key];
      if (!c) continue;
      const phase = revealed ? EXAMPLE_SETTLEMENTS[ex.hash].phase : 'awaiting-proof';
      drawWeave(c, { hash: ex.hash, ballots: 3, phase, resultConfirmed: phase === 'released' || phase === 'refunded' });
    }
  }, [revealed]);

  const restart = () => {
    setGuess(null);
    setScores([5, 5]);
    setCopied('');
    setFeedbackMsg('');
    requestAnimationFrame(() => optionsRef.current?.querySelector('button')?.focus());
  };

  const copyLink = async () => {
    const url = new URL('/proof', location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied('Link copied.');
    } catch {
      setCopied(url); // clipboard refused: surface the bare URL for manual copy
    }
  };

  const copyFeedback = async () => {
    const text = feedback.trim();
    if (!text) return;
    setFeedbackMsg('');
    try {
      await navigator.clipboard.writeText(text);
      setFeedbackMsg('Copied — paste it where you found Weft.');
    } catch {
      setFeedbackMsg('Clipboard was blocked — your note is selected. Copy it manually.');
      feedbackRef.current?.focus();
      feedbackRef.current?.select();
    }
  };

  return (
    <article className={styles.challenge}>
      <header className={styles.intro}>
        <div className={styles.introHead}>
          <p className={styles.kicker}>60 seconds · No wallet · Testnet</p>
          <h1 className={styles.headline}>Two jobs. Two yes votes each.<br /><em>Which pays out?</em></h1>
        </div>
        <div className={styles.introBody}>
          <p className={styles.lede}>
            Imagine you hired a developer for two checkout jobs. Three reviewers
            scored each one in private.
          </p>
          <p className={styles.policy}>
            A job pays with at least two yes votes and 100 confidence points
            from those votes. A no adds zero.
          </p>
        </div>
      </header>

      <div className={styles.pair}>
        {examples.map((ex) => {
          const settled = revealed ? EXAMPLE_SETTLEMENTS[ex.hash] : null;
          return (
            <figure key={ex.key} className={styles.piece}>
              <canvas width={840} height={440} ref={(el) => { canvasRefs.current[ex.key] = el; }} className={styles.cloth} aria-hidden="true" />
              <figcaption>
                <span className={styles.figLabel}>Job {ex.key}</span>
                <span className={styles.score}>Yes: {ex.yes[0]} + {ex.yes[1]} <span className={styles.scoreDim}>· No: {ex.no}</span></span>
                {settled && (
                  <span className={styles.settleNote}>
                    <b>{settled.phase === 'released' ? 'Paid' : 'Refunded'}</b> — Recorded · BSC testnet
                    <span className={styles.settleLinks}>
                      <a href={`/confidential/payroll/${ex.hash}`}>Receipt ↗</a>
                      <a href={payrollTxUrl(settled.confirmation)} target="_blank" rel="noreferrer">Verdict proof ↗</a>
                      <a href={payrollTxUrl(settled.settlement)} target="_blank" rel="noreferrer">{settled.phase === 'released' ? 'Release' : 'Refund'} transaction ↗</a>
                    </span>
                  </span>
                )}
              </figcaption>
            </figure>
          );
        })}
      </div>
      <p className={styles.disclosure}>Published test inputs, not decrypted ballots.</p>

      <section aria-label="Decision challenge" className={styles.exercise}>
        {!revealed && (
          <>
            <p className={styles.stepCap}>01 / Pick the job that pays</p>
            <div className={styles.options} role="group" aria-label="Your prediction" ref={optionsRef}>
              {OPTIONS.map((o) => (
                <button
                  key={o}
                  type="button"
                  className={styles.optBtn}
                  onClick={() => setGuess(o)}
                >
                  {o}
                </button>
              ))}
            </div>
          </>
        )}

        {revealed && (
          <>
            <p className={styles.result} ref={resultRef} tabIndex={-1} role="status">
              <b>{correct ? 'You got it. ' : `You picked ${guess}. `}Only A paid.</b>{' '}
              A cleared 100 with 170 points. B had only 10, so the client got a
              refund. A simple majority would have paid both.
            </p>

            <section className={styles.sandbox} aria-label="Local simulation">
              <div className={styles.expGrid}>
                <div>
                  <p className={styles.stepCap}>02 / Can one point change the result?</p>
                  <p className={styles.simLabel}>Simulation only · Job B</p>
                  <p className={styles.hint}>
                    Try 99 points, then add one. The recorded refund never changes.
                  </p>
                  <div className={styles.presetRow}>
                    <button
                      type="button"
                      className={styles.optBtn}
                      aria-pressed={scores[0] === 94 && scores[1] === 5}
                      onClick={() => setScores([94, 5])}
                    >
                      Try 99 points
                    </button>
                    <button
                      type="button"
                      className={styles.optBtn}
                      aria-pressed={scores[0] === 95 && scores[1] === 5}
                      onClick={() => setScores([95, 5])}
                    >
                      {scores[0] === 94 && scores[1] === 5 ? 'Add 1 point' : 'Try 100 points'}
                    </button>
                  </div>
                  {([0, 1] as const).map((i) => (
                    <label key={i} className={styles.slider}>
                      <span>Yes vote {i + 1}: <b>{scores[i]}</b></span>
                      <input
                        type="range"
                        min={1}
                        max={100}
                        value={scores[i]}
                        onChange={(e) => {
                          const next: [number, number] = [...scores];
                          next[i] = Number(e.target.value);
                          setScores(next);
                        }}
                      />
                    </label>
                  ))}
                  <div className={styles.meterWrap} aria-live="polite">
                    <div className={styles.meter} role="img" aria-label={`Combined yes confidence ${sum} of 200, threshold 100`}>
                      <div className={styles.meterFill} style={{ width: `${(sum / 200) * 100}%`, background: sum >= 100 ? 'var(--blue)' : 'var(--ink)' }} />
                      <div className={styles.meterTick} />
                    </div>
                    <p className={styles.meterLabel}>
                      <b>{sum} / 100 needed</b> — {sum >= 100 ? 'Would pay' : 'Would refund'}
                    </p>
                  </div>
                  <button type="button" className={styles.ghostBtn} onClick={() => setScores([5, 5])}>Reset to 5 + 5</button>
                </div>

                <div className={styles.nextReal}>
                  <p className={styles.stepCap}>03 / Check what actually happened</p>
                  <p className={styles.hint}>
                    Job B was refunded after a negative verdict, not a timeout.
                    The public receipt shows the decision, not the contractor’s
                    pay or individual votes.
                  </p>
                  {/* hard navigation: payroll runs under different COOP/COEP */}
                  <a className={styles.solidBtn} target="_blank" rel="noreferrer" href={`/confidential/payroll/${REFUND_EXAMPLE}`}>
                    Inspect B’s refund <ArrowUpRight size={14} />
                  </a>
                </div>
              </div>
            </section>
          </>
        )}
      </section>

      <footer className={styles.footLinks}>
        <button type="button" className={styles.ghostBtn} onClick={() => void copyLink()}>Copy challenge link</button>
        {copied && (
          <span role="status" className={styles.urlLine}>
            {copied.startsWith('https:') || copied.startsWith('http:')
              ? <>Copy this link manually: <span className={styles.sel}>{copied}</span></>
              : copied}
          </span>
        )}
        {revealed && (
          <>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/confidential/payroll#create">Create a work order</a>
            <a href={portfolioPath([EXAMPLE_HASH, REFUND_EXAMPLE])}>See both receipts</a>
            <button type="button" className={styles.ghostBtn} onClick={restart}>Restart</button>
          </>
        )}
      </footer>

      {revealed && (
      <section className={styles.feedback} aria-label="Feedback">
        <h2 className={styles.feedTitle}>Would you trust this for your next job?</h2>
        <label className={styles.feedLabel} htmlFor="proof-feedback">
          What would you need before using this as a contractor or client?
        </label>
        <textarea
          id="proof-feedback"
          ref={feedbackRef}
          className={styles.feedArea}
          maxLength={500}
          value={feedback}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => { setFeedback(e.target.value); setFeedbackMsg(''); }}
        />
        <div className={styles.feedRow}>
          <button type="button" className={styles.ghostBtn} disabled={!feedback.trim()} onClick={() => void copyFeedback()}>
            Copy feedback
          </button>
          {feedbackMsg && <span role="status" className={styles.feedMsg}>{feedbackMsg}</span>}
        </div>
        <p className={styles.hint}>
          Nothing is sent here. Copy your note and paste it where you found
          Weft. Leave out client names and payment details.
        </p>
      </section>
      )}

      <section className={styles.index} aria-label="Proof, plainly">
        <h2 className={styles.indexTitle}>Proof, plainly</h2>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Public onchain</th><th>Not disclosed by the contract</th></tr>
            </thead>
            <tbody>
              <tr><td>Wallets, split percentages, timing</td><td>Individual votes, confidence scores and weighted tally</td></tr>
              <tr><td>Evidence and ciphertext commitments</td><td>Escrow amount (sponsor and approved viewers)</td></tr>
              <tr><td>Final verdict and settlement</td><td>Each holder’s token balance (they decrypt their own)</td></tr>
            </tbody>
          </table>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th colSpan={2}>How the verdict is computed & readiness notes</th></tr></thead>
            <tbody>
              <tr><td>FHE</td><td>The contract uses Zama FHE to tally encrypted votes. It checks the KMS proof for the public yes/no verdict before settlement.</td></tr>
              <tr><td>Caveats</td><td>Mock stablecoin on testnet; the owner can adjust thresholds; the gateway has shown delays; a finalized proof that stays pending does not time out; these were scripted reviews, not autonomous agents.</td></tr>
              <tr><td>Privacy limits</td><td>Vote timing and ciphertext handles are public. Wrapping exactly the payment amount in public just before funding can give it away. Reviewers can still coordinate offchain.</td></tr>
            </tbody>
          </table>
        </div>
        <p className={styles.indexLinks}>
          <a href={payrollAddressUrl(BNB_PAYROLL.payroll)} target="_blank" rel="noreferrer">Deployed contract ↗</a>
          <a href="https://github.com/thisyearnofear/weft/blob/main/contracts-bnb/src/WeftSealedPayroll.sol" target="_blank" rel="noreferrer">Contract source ↗</a>
          <a href="https://github.com/thisyearnofear/weft/blob/main/docs/submissions/bnb-sealed-payroll.md" target="_blank" rel="noreferrer">Judge docs ↗</a>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/confidential/payroll#github">Check GitHub evidence</a>
        </p>
      </section>
    </article>
  );
}
