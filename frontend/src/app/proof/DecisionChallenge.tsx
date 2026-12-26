'use client';

import { useEffect, useRef, useState } from 'react';
import { drawWeave } from '@/app/confidential/payroll/weave';
import { EXAMPLE_SETTLEMENTS } from '@/app/confidential/payroll/ReceiptReplay';
import { WarpMark } from '@/components/WarpMark';
import { captureSource, track } from '@/lib/track';
import { StitchProgress } from '@/components/StitchProgress';
import { DecisionLoom } from './DecisionLoom';
import { PrivacyLens, type View } from './PrivacyLens';
import { ConfidenceRule } from './ConfidenceRule';
import { examples, threshold } from './examples';
import styles from './proof.module.css';

type Vote = { yes: boolean; score: number };
const votesOf = (ex: (typeof examples)[number]): Vote[] => [
  ...ex.yes.map((score) => ({ yes: true, score })),
  { yes: false, score: ex.no },
];

const OPTIONS = ['A only', 'B only', 'Both', 'Neither'] as const;
type Guess = (typeof OPTIONS)[number];
const FEEDBACK: Record<Guess, string> = {
  'A only': 'Exactly. Both got two yes votes, but only A reached 100 points.',
  'B only': 'B’s 90 was a no. Only the two yes scores count.',
  Both: 'Both had two approvals. B’s approvals were worth just 10 points.',
  Neither: 'A’s no didn’t cancel its approvals. The two yes scores added up to 170.',
};

const SCENE_COUNT = 5;
const SHARE_URL = 'https://weft.persidian.com/proof';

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

/** A 840×440 woven receipt sample; mounts only when its scene is shown. */
function ReceiptSwatch({ hash, phase }: { hash: string; phase: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    drawWeave(c, { hash, ballots: 3, phase, resultConfirmed: phase === 'released' || phase === 'refunded' });
  }, [hash, phase]);
  return <canvas ref={ref} width={840} height={440} className={styles.swatch} aria-hidden="true" />;
}

/**
 * The decision challenge as a five-scene lesson: predict, reveal, experiment,
 * privacy, proof. One scene on stage at a time — no drawers, no timers.
 */
export function DecisionChallenge() {
  const [step, setStep] = useState(1);
  const [guess, setGuess] = useState<Guess | null>(null);
  const [added, setAdded] = useState(false);
  const [view, setView] = useState<View>('Public');
  const [feedbackMode, setFeedbackMode] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [copied, setCopied] = useState('');

  const titleRef = useRef<HTMLHeadingElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const firstOptRef = useRef<HTMLDivElement>(null);
  const feedbackRef = useRef<HTMLTextAreaElement>(null);
  const mounted = useRef(false);
  const completedRef = useRef(false);

  // channel attribution for shared links (?src=) — session-only, first touch
  useEffect(() => { captureSource(); }, []);

  // one completion event per page load when scene 5 is first reached
  useEffect(() => {
    if (step === 5 && !completedRef.current) {
      completedRef.current = true;
      track('proof_complete');
    }
  }, [step]);

  // Focus the scene title and return to the top on scene change (not on mount).
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    titleRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [step, feedbackMode]);

  const restart = () => {
    setGuess(null);
    setAdded(false);
    setView('Public');
    setFeedbackMode(false);
    setFeedback('');
    setFeedbackMsg('');
    setCopied('');
    setStep(1);
    requestAnimationFrame(() => firstOptRef.current?.querySelector('button')?.focus());
  };

  const go = (n: number) => { setCopied(''); setFeedbackMsg(''); setStep(n); };

  const back = () => {
    if (feedbackMode) { setFeedbackMode(false); return; }
    if (step > 1) go(step - 1);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      setCopied('Link copied.');
    } catch {
      setCopied(SHARE_URL);
    }
    track('proof_copy_link');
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
    track('proof_feedback_copy');
  };

  const sceneTitle = (node: React.ReactNode) => (
    <h1 className={styles.sceneTitle} ref={titleRef} tabIndex={-1}>{node}</h1>
  );

  return (
    <article className={styles.lesson}>
      {/* single thin top row — exit, progress, verify */}
      <header className={styles.topRow}>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className={styles.brand} aria-label="Weft — exit challenge"><WarpMark /><b>Weft</b></a>
        <StitchProgress step={step} total={SCENE_COUNT} />
        <nav className={styles.topNav}>
          {step > 1 && <button type="button" className={styles.backBtn} onClick={back}>Back</button>}
          <a href="/verify" target="_blank" rel="noreferrer" className={styles.verifyLink}>Verify ↗</a>
        </nav>
      </header>

      <div className={styles.stage}>

        {/* ---------- scene 1 · predict ---------- */}
        {step === 1 && (
          <section key="s1" aria-label="Predict">
            {sceneTitle(<>Two jobs. <span className={styles.line}>Two yes votes each.</span> <em>Which pays out?</em></>)}
            <p className={styles.sceneLede}>A developer finished two checkout jobs. To get paid, each needs at least two yes votes worth <b>{threshold} points</b> or more.</p>
            <div className={styles.jobs}>
              {examples.map((ex) => (
                <section key={ex.key} className={styles.job}>
                  <h2 className={styles.jobTitle}>Job {ex.key}</h2>
                  <div className={styles.reviewers}>
                    {votesOf(ex).map((v, i) => <ReviewerCard key={i} vote={v} variant={i} />)}
                  </div>
                </section>
              ))}
            </div>
            <p className={styles.disclosure}>Test tokens · No wallet · Scripted scores, not decrypted votes</p>
            <div className={styles.options} role="group" aria-label="Your prediction" ref={firstOptRef}>
              {OPTIONS.map((o) => (
                <button key={o} type="button" className={styles.optBtn} onClick={() => { track('proof_answer', { guess: o }); setGuess(o); setAdded(false); setView('Public'); go(2); }}>{o}</button>
              ))}
            </div>
          </section>
        )}

        {/* ---------- scene 2 · reveal ---------- */}
        {step === 2 && guess && (
          <section key="s2" aria-label="The recorded result">
            {sceneTitle('Only A paid.')}
            <p className={styles.sceneLede}>{FEEDBACK[guess]}</p>
            <div className={styles.jobs} aria-label="Recorded outcomes">
              {examples.map((ex) => {
                const paid = EXAMPLE_SETTLEMENTS[ex.hash].phase === 'released';
                return (
                  <section key={ex.key} className={styles.job}>
                    <h2 className={styles.jobTitle}>Job {ex.key}</h2>
                    <span className={styles.jobStamp} data-paid={paid}>{paid ? 'Paid → team' : 'Refunded → client'}</span>
                    <ConfidenceRule scores={ex.yes} />
                  </section>
                );
              })}
            </div>
            <p className={styles.caption}>Recorded on BSC testnet · Scores are published test inputs.</p>
            <button type="button" className={styles.ctaBtn} onClick={() => go(3)}>What if B scored 99? →</button>
          </section>
        )}

        {/* ---------- scene 3 · experiment ---------- */}
        {step === 3 && (
          <section key="s3" aria-label="Try one more point">
            {sceneTitle('Can one point change the result?')}
            <p className={styles.caption}>Simulation · Job B · Not a transaction</p>
            {(() => { const points = added ? threshold : threshold - 1; return (
            <div className={styles.instrument} data-paid={added}>
              <div className={styles.readout} role="status" aria-atomic="true">
                <span><b key={points}>{points}</b> / {threshold} needed</span>
                <strong key={String(added)}>{added ? 'Would pay' : 'Would refund'}</strong>
              </div>
              <div className={styles.tape} aria-hidden="true">
                {Array.from({ length: 10 }, (_, i) => <span key={i} className={styles.ten} />)}
              </div>
              <p className={styles.tallyLine}>Two yes votes: <b>{points - 5}</b> + 5</p>
            </div>
            ); })()}
            <p className={styles.hint}>Job B was refunded with 10 points. This only changes the example.</p>
            <div className={styles.actionRow}>
              <button
                type="button" className={`${styles.ctaBtn} ${styles.pointBtn}`} ref={addRef}
                onClick={() => { if (added) { go(4); } else { setAdded(true); track('proof_point_added'); } }}
              >
                {added ? 'Who can see the votes? →' : '+1 point'}
              </button>
              {added && (
                <button type="button" className={styles.linkBtn}
                  onClick={() => { setAdded(false); requestAnimationFrame(() => addRef.current?.focus()); }}
                >Undo</button>
              )}
            </div>
          </section>
        )}

        {/* ---------- scene 4 · privacy ---------- */}
        {step === 4 && (
          <section key="s4" aria-label="Who can see what">
            {sceneTitle('Who can see my vote?')}
            <p className={styles.sceneLede}>The verdict is public. Individual votes stay sealed.</p>
            <div className={styles.privacyGrid}>
              <DecisionLoom />
              <PrivacyLens view={view} onChange={setView} />
            </div>
            <button type="button" className={styles.ctaBtn} onClick={() => go(5)}>See the real receipts →</button>
          </section>
        )}

        {/* ---------- scene 5 · proof ---------- */}
        {step === 5 && !feedbackMode && (
          <section key="s5" aria-label="The recorded receipts">
            {sceneTitle('Two recorded decisions.')}
            <p className={styles.caption}>BSC testnet · Test tokens</p>
            <div className={styles.receiptPair}>
              {examples.map((ex) => {
                const settled = EXAMPLE_SETTLEMENTS[ex.hash];
                const paid = settled.phase === 'released';
                return (
                  <a key={ex.key} className={styles.receiptCard} href={`/confidential/payroll/${ex.hash}`} target="_blank" rel="noreferrer">
                    <ReceiptSwatch hash={ex.hash} phase={settled.phase} />
                    <span className={styles.receiptCardLabel}>Job {ex.key} · {paid ? 'Paid → team' : 'Refunded → client'} ↗</span>
                  </a>
                );
              })}
            </div>
            <a href="/verify#receipts" target="_blank" rel="noreferrer" className={styles.ctaLink}>Inspect the proof →</a>
            <div className={styles.completionStamp} aria-label="Completion stamp: the loom keeps score">the loom keeps score</div>
            <p className={styles.stampHint}>
              You reached the end. If someone sent you here, reply with this
              phrase where you found it — that’s how we know the loom worked.
            </p>
            <p className={styles.subLinks}>
              <a href="/confidential/payroll#create" target="_blank" rel="noreferrer">Create work order</a>
              <button type="button" className={styles.linkBtn} onClick={restart}>Restart</button>
              <button type="button" className={styles.linkBtn} onClick={() => void copyLink()}>Copy link</button>
              <button type="button" className={styles.linkBtn} onClick={() => setFeedbackMode(true)}>Give feedback</button>
            </p>
            {copied && (
              <span role="status" className={styles.urlLine}>
                {copied.startsWith('http') ? <>Copy this link manually: <span className={styles.sel}>{copied}</span></> : copied}
              </span>
            )}
          </section>
        )}

        {/* ---------- scene 5 · feedback replacement view ---------- */}
        {step === 5 && feedbackMode && (
          <section key="s5f" aria-label="Give feedback">
            {sceneTitle('Would you trust this for your next job?')}
            <p className={styles.sceneLede}>What would you need before using this as a contractor or client?</p>
            <label className={styles.feedLabel} htmlFor="proof-feedback">Your note — stays on this device</label>
            <textarea
              id="proof-feedback" ref={feedbackRef} className={styles.feedArea}
              maxLength={500} value={feedback} spellCheck={false} autoComplete="off"
              onChange={(e) => { setFeedback(e.target.value); setFeedbackMsg(''); }}
            />
            <div className={styles.actionRow}>
              <button type="button" className={styles.ctaBtn} disabled={!feedback.trim()} onClick={() => void copyFeedback()}>Copy feedback</button>
            </div>
            {feedbackMsg && <span role="status" className={styles.feedMsg}>{feedbackMsg}</span>}
            <p className={styles.hint}>
              Nothing is sent here. Copy your note and paste it where you found
              Weft. Leave out client names and payment details.
            </p>
          </section>
        )}
      </div>
    </article>
  );
}
