'use client';

import { useEffect, useRef, useState } from 'react';
import { drawWeave } from '@/app/confidential/payroll/weave';
import { EXAMPLE_SETTLEMENTS, EXAMPLE_HASH } from '@/app/confidential/payroll/ReceiptReplay';
import { BNB_PAYROLL, payrollAddressUrl, payrollTxUrl } from '@/lib/bnbPayroll';
import { portfolioPath, REFUND_EXAMPLE } from '@/app/portfolio/selection';
import { DecisionLoom } from './DecisionLoom';
import { PrivacyLens } from './PrivacyLens';
import styles from './proof.module.css';

type Vote = { yes: boolean; score: number };
const examples = [
  { key: 'A', hash: EXAMPLE_HASH, yes: [90, 80], no: 25 },
  { key: 'B', hash: REFUND_EXAMPLE, yes: [5, 5], no: 90 },
] as const;
const votesOf = (ex: (typeof examples)[number]): Vote[] => [
  ...ex.yes.map((score) => ({ yes: true, score })),
  { yes: false, score: ex.no },
];

const OPTIONS = ['A only', 'B only', 'Both', 'Neither'];
const ANSWER = 'A only';

/** Three hand-drawn reviewer portraits — reused across both jobs. */
function ReviewerFace({ variant }: { variant: number }) {
  return (
    <svg viewBox="0 0 44 52" className={styles.face} aria-hidden="true">
      {variant === 0 && (
        <g stroke="#181c23" strokeWidth="1.3" fill="none" strokeLinecap="round">
          {/* bob hair + round glasses + collar */}
          <path d="M10 30 C6 12 14 4 22 4 C30 4 38 12 34 30" fill="#2b3240" stroke="none" />
          <circle cx="22" cy="26" r="11" fill="#efe7d3" />
          <circle cx="17" cy="24" r="4.4" fill="none" />
          <circle cx="27" cy="24" r="4.4" fill="none" />
          <path d="M21.4 24 h1.2 M12.6 22 L8 20 M31.4 22 L36 20" />
          <path d="M19 32 q3 2.2 6 0" />
          {/* neck + sloped shoulders */}
          <path d="M19 36 h6 v4 h-6 Z" fill="#efe7d3" />
          <path d="M22 40 L8 47 L8 52 L36 52 L36 47 Z" fill="#1e3fae" stroke="#181c23" strokeWidth="1" />
          <path d="M17 46 l10 0" stroke="#f6f3eb" strokeWidth="1" />
        </g>
      )}
      {variant === 1 && (
        <g stroke="#181c23" strokeWidth="1.3" fill="none" strokeLinecap="round">
          {/* headwrap + locs + jacket */}
          <path d="M12 20 C12 8 20 4 22 4 C24 4 32 8 32 20" fill="#c22f1e" stroke="none" />
          <path d="M12 20 q10 -8 20 0" fill="#a52a1b" stroke="none" />
          <circle cx="22" cy="28" r="10" fill="#efe7d3" />
          <path d="M12 22 q-3 10 -1 18 M32 22 q3 10 1 18" stroke="#181c23" />
          <path d="M17 26 h2 M25 26 h2" strokeWidth="1.6" />
          <path d="M19 33 q3 2 6 0" />
          {/* neck + sloped shoulders */}
          <path d="M19 37 h6 v4 h-6 Z" fill="#efe7d3" />
          <path d="M22 41 L8 47 L8 52 L36 52 L36 47 Z" fill="#181c23" />
          <path d="M15 47 h14" stroke="#f6f3eb" strokeWidth="0.8" strokeDasharray="2 2" />
          <circle cx="11" cy="33" r="1.6" fill="#c22f1e" stroke="none" />
        </g>
      )}
      {variant === 2 && (
        <g stroke="#181c23" strokeWidth="1.3" fill="none" strokeLinecap="round">
          {/* cap + beard + hoodie */}
          <path d="M12 16 C12 6 32 6 32 16 L33 18 L11 18 Z" fill="#1e3fae" stroke="#181c23" strokeWidth="1" />
          <path d="M33 18 L40 17" />
          <circle cx="22" cy="26" r="10" fill="#efe7d3" />
          <path d="M14 30 q8 12 16 0 q-2 9 -8 9 q-6 0 -8 -9" fill="#2b3240" stroke="none" />
          <path d="M17 24 h2 M25 24 h2" strokeWidth="1.6" />
          {/* neck + sloped shoulders */}
          <path d="M19 36 h6 v4 h-6 Z" fill="#efe7d3" />
          <path d="M22 40 L8 46 L8 52 L36 52 L36 46 Z" fill="#c22f1e" stroke="#181c23" strokeWidth="1" />
          <path d="M20 40 q2 -3 4 0" stroke="#f6f3eb" />
        </g>
      )}
    </svg>
  );
}

/** One reviewer's sealed card: portrait, vote, measuring thread. */
function ReviewerCard({ vote, variant }: { vote: Vote; variant: number }) {
  return (
    <div className={styles.reviewer}>
      <ReviewerFace variant={variant} />
      <p className={styles.voteLine}>
        {vote.yes ? <span className={styles.yesMark}>✓</span> : <span className={styles.noMark}>✗</span>}{' '}
        {vote.yes ? 'Yes' : 'No'} · {vote.score}
      </p>
      <div className={styles.measure} role="img" aria-label={`${vote.yes ? 'Yes' : 'No'} confidence ${vote.score} of 100`}>
        <span className={vote.yes ? styles.threadYes : styles.threadNo} style={{ width: `${vote.score}%` }} />
      </div>
    </div>
  );
}

/** Stitch ruler 0–200 with the 100 threshold notch and drawn score segments. */
function ConfidenceRule({ scores, simulation = false }: { scores: readonly [number, number]; simulation?: boolean }) {
  const sum = scores[0] + scores[1];
  return (
    <div className={styles.rule} aria-label={`Yes confidence ${scores[0]} plus ${scores[1]} totals ${sum} of 200; threshold 100`}>
      <div className={styles.ruleTrack}>
        <span className={styles.ruleSeg1} style={{ width: `${scores[0] / 2}%` }} />
        <span className={styles.ruleSeg2} style={{ left: `${scores[0] / 2}%`, width: `${scores[1] / 2}%` }} />
        <span className={styles.ruleNotch} />
        <span className={styles.ruleTick} style={{ left: '50%' }}>100</span>
      </div>
      <p className={styles.ruleMath} aria-live={simulation ? 'polite' : undefined}>
        <b>{scores[0]} + {scores[1]} = {sum}</b>{' '}
        {simulation && <span>{sum >= 100 ? 'Would pay' : 'Would refund'}</span>}
      </p>
    </div>
  );
}

/**
 * The illustrated decision challenge: sealed votes feed a mechanical loom, and
 * only the verdict comes out. Rehearsal inputs are published; both outcomes are
 * recorded BSC testnet receipts.
 */
export function DecisionChallenge() {
  const [guess, setGuess] = useState<string | null>(null);
  const [scores, setScores] = useState<[number, number]>([5, 5]);
  const [copied, setCopied] = useState('');
  const [feedback, setFeedback] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const revealed = guess !== null;
  const resultRef = useRef<HTMLParagraphElement>(null);
  const jobsRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const feedbackRef = useRef<HTMLTextAreaElement>(null);
  const canvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});

  const correct = guess === ANSWER;

  useEffect(() => {
    if (!revealed) return;
    const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    resultRef.current?.focus({ preventScroll: true });
    jobsRef.current?.scrollIntoView({ block: 'start', behavior: instant ? 'instant' : 'auto' });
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
    const url = 'https://weft.persidian.com/proof';
    try {
      await navigator.clipboard.writeText(url);
      setCopied('Link copied.');
    } catch {
      setCopied(url);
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
    <article className={`${styles.challenge} ${revealed ? styles.revealed : ''}`}>
      <header className={styles.intro}>
        <div>
          <p className={styles.kicker}>60 seconds · Test tokens · No wallet</p>
          <h1 className={styles.headline}>Two jobs.<br />Two yes votes each.<br /><em>Which pays out?</em></h1>
          <p className={styles.lede}>A developer built your checkout. Three reviewers scored each job.</p>
        </div>
        <DecisionLoom />
      </header>

      <p className={styles.ruleStrip}>Pay requires <b>2+ yes votes</b> and <b>at least 100 points</b> from those votes.</p>

      <div className={styles.jobs} ref={jobsRef}>
        {examples.map((ex) => {
          const settled = revealed ? EXAMPLE_SETTLEMENTS[ex.hash] : null;
          const paid = settled?.phase === 'released';
          return (
            <section key={ex.key} className={styles.job}>
              <header className={styles.jobHead}>
                <div className={styles.jobHeadText}>
                  <h2 className={styles.jobTitle}>Job {ex.key}</h2>
                  {settled && (
                    <span className={styles.jobStamp}>
                      {paid ? 'Paid → team' : 'Refunded → client'} · BSC testnet
                    </span>
                  )}
                </div>
                <canvas width={840} height={440} ref={(el) => { canvasRefs.current[ex.key] = el; }} className={styles.swatch} aria-hidden="true" />
              </header>
              <div className={styles.reviewers}>
                {votesOf(ex).map((v, i) => <ReviewerCard key={i} vote={v} variant={i} />)}
              </div>
              {settled && (
                <div className={styles.jobResult}>
                  <ConfidenceRule scores={ex.yes} />
                  <p className={styles.jobLinks}>
                    <a href={`/confidential/payroll/${ex.hash}`} aria-label={`Job ${ex.key} receipt`}>Receipt ↗</a>
                    <a href={payrollTxUrl(settled.confirmation)} target="_blank" rel="noreferrer" aria-label={`Job ${ex.key} verdict proof`}>Verdict proof ↗</a>
                    <a href={payrollTxUrl(settled.settlement)} target="_blank" rel="noreferrer" aria-label={`Job ${ex.key} ${paid ? 'release' : 'refund'} transaction`}>{paid ? 'Release' : 'Refund'} tx ↗</a>
                  </p>
                </div>
              )}
            </section>
          );
        })}
      </div>
      <p className={styles.disclosure}>Example scores, not decrypted votes. A “no” adds zero.</p>

      {!revealed && (
        <div className={styles.options} role="group" aria-label="Your prediction" ref={optionsRef}>
          {OPTIONS.map((o) => (
            <button key={o} type="button" className={styles.optBtn} onClick={() => setGuess(o)}>{o}</button>
          ))}
        </div>
      )}

      {revealed && (
        <>
          <p className={styles.result} ref={resultRef} tabIndex={-1} role="status">
            <b>{correct ? 'You got it. ' : `You picked ${guess}. `}Only A paid.</b>{' '}
            A simple majority would pay both. B was refunded after the vote, not a timeout.
          </p>

          <div className={styles.afterGrid}>
            <section className={styles.sandbox} aria-label="Local simulation">
              <p className={styles.stepCap}>Simulation · Job B</p>
              <h2 className={styles.simTitle}>Can one point change the result?</h2>
              <p className={styles.hint}>Try 99 points, then add one. The recorded refund never changes.</p>
              <div className={styles.presetRow}>
                <button type="button" className={styles.optBtn} aria-pressed={scores[0] === 94 && scores[1] === 5} onClick={() => setScores([94, 5])}>Try 99 points</button>
                <button type="button" className={styles.optBtn} aria-pressed={scores[0] === 95 && scores[1] === 5} onClick={() => setScores([95, 5])}>
                  {scores[0] === 94 && scores[1] === 5 ? 'Add 1 point' : 'Try 100 points'}
                </button>
              </div>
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
            <PrivacyLens />
          </div>
        </>
      )}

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
        <details className={styles.feedback}>
          <summary>What would you need before using this as a contractor or client?</summary>
          <textarea
            id="proof-feedback" ref={feedbackRef} className={styles.feedArea}
            maxLength={500} value={feedback} spellCheck={false} autoComplete="off"
            aria-label="Your feedback"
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
        </details>
      )}

      <details className={styles.index}>
        <summary>Proof, plainly — how the verdict is computed</summary>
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
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th colSpan={2}>Readiness notes</th></tr></thead>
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
      </details>
    </article>
  );
}
