'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { EXAMPLE_SETTLEMENTS } from '@/app/confidential/payroll/ReceiptReplay';
import { WarpMark } from '@/components/WarpMark';
import { StitchProgress } from '@/components/StitchProgress';
import { DecisionLoom } from './DecisionLoom';
import { PrivacyLens, type View } from './PrivacyLens';
import { ConfidenceRule } from './ConfidenceRule';
import { ReceiptSwatch } from './ReceiptSwatch';
import { JobMark } from './JobMark';
import { caseJob, examples, threshold } from './examples';
import { useChallengeEvents } from './useChallengeEvents';
import styles from './proof.module.css';

type Vote = { yes: boolean; score: number };
const votesOf = (ex: (typeof examples)[number]): Vote[] => [
  ...ex.yes.map((score) => ({ yes: true, score })),
  { yes: false, score: ex.no },
];

const OPTIONS = ['A only', 'B only', 'Both', 'Neither'] as const;
type Guess = (typeof OPTIONS)[number];
const FEEDBACK: Record<Guess, string> = {
  'A only': 'Exactly. A cleared 100 with 170 points. B had just 10.',
  'B only': 'B’s 90 was a no. Only the two yes scores count — 10 points.',
  Both: 'Both had two approvals. B’s approvals were worth just 10 points.',
  Neither: 'A’s no didn’t cancel its approvals. The two yes scores made 170.',
};

const SCENE_COUNT = 5;
const SHARE_URL = 'https://weft.persidian.com/proof';

const ROLES = ['I do the work', 'I hire', 'I review', 'Just curious'] as const;
type Role = (typeof ROLES)[number];
const ROLE_PROMPTS: Record<Role, string> = {
  'I do the work': 'What proof would you need before starting?',
  'I hire': 'What would make you comfortable funding this?',
  'I review': 'What evidence would change your vote?',
  'Just curious': 'Which part took a second read?',
};

let lastTransition: unknown;

/** Route a scene change through the native View Transitions API when available. */
function changeScene(dir: 'fwd' | 'back', fn: () => void) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    fn();
    return;
  }
  const root = document.documentElement;
  root.dataset.sceneDir = dir;
  const t = document.startViewTransition(() => flushSync(fn));
  lastTransition = t;
  void t.finished.finally(() => {
    if (lastTransition === t) delete root.dataset.sceneDir;
  });
}

/** Three hand-drawn reviewer portraits — reused across the jobs. */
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

/** One reviewer's line on a ticket: portrait, vote, measuring thread. */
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

/** Physical work ticket head: cobalt serial letter, job name, engraved mark. */
function TicketHead({ jobKey, name }: { jobKey: 'A' | 'B' | 'C'; name: string }) {
  return (
    <header className={styles.ticketHead}>
      <span className={styles.serial} aria-hidden="true">{jobKey}</span>
      <div className={styles.ticketNames}>
        <span className={styles.serialNo} aria-hidden="true">Job</span>
        <h2 className={styles.ticketName}><span className={styles.srOnly}>Job {jobKey}: </span>{name}</h2>
      </div>
      <JobMark job={jobKey} />
    </header>
  );
}

/**
 * The decision challenge as a five-scene lesson: predict, reveal, experiment,
 * privacy, decide. One scene on stage at a time — no drawers, no timers.
 */
export function DecisionChallenge() {
  const [step, setStep] = useState(1);
  const [guess, setGuess] = useState<Guess | null>(null);
  const [score, setScore] = useState<number>(examples[1].yes[0]);
  const [view, setView] = useState<View | null>(null);
  const [found, setFound] = useState(false);
  const [verdict, setVerdict] = useState<'pay' | 'refund' | null>(null);
  const [feedbackMode, setFeedbackMode] = useState(false);
  const [role, setRole] = useState<Role | null>(null);
  const [feedback, setFeedback] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [copyOut, setCopyOut] = useState('');
  const [copied, setCopied] = useState('');

  const total = score + examples[1].yes[1];
  const needed = threshold - examples[1].yes[1];
  // thumb is 46px wide: position value n along the real travel range
  const sliderAt = (n: number) => `calc(23px + (100% - 46px) * ${(n - 1) / 99})`;

  const record = useChallengeEvents();

  const changeScore = (n: number) => {
    const value = Math.max(1, Math.min(100, n));
    setScore(value);
    if (value + examples[1].yes[1] >= threshold) record('proof_point_added');
  };
  const explore = (v: View) => { record('proof_lens', v); setView(v); if (v === 'Sponsor') setFound(true); };

  const titleRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLTextAreaElement>(null);
  const mounted = useRef(false);

  // Focus the scene title and return to the top on scene, verdict and
  // feedback-view changes (not on mount).
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    titleRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [step, feedbackMode, verdict]);

  const resetDownstream = () => {
    setScore(examples[1].yes[0]);
    setView(null);
    setFound(false);
    setVerdict(null);
    setRole(null);
    setFeedback('');
    setCopyOut('');
  };

  const restart = () => {
    changeScene('back', () => {
      setGuess(null);
      resetDownstream();
      setFeedbackMode(false);
      setFeedbackMsg('');
      setCopied('');
      setStep(1);
    });
  };

  const choose = (o: Guess) => {
    record('proof_answer', o);
    changeScene('fwd', () => {
      setGuess(o);
      resetDownstream();
      setCopied('');
      setFeedbackMsg('');
      setStep(2);
    });
  };

  const go = (n: number) => { changeScene('fwd', () => { setCopied(''); setFeedbackMsg(''); setStep(n); }); };

  const back = () => {
    if (feedbackMode) { changeScene('back', () => setFeedbackMode(false)); return; }
    if (verdict) { changeScene('back', () => { setVerdict(null); setCopied(''); }); return; }
    if (step > 1) changeScene('back', () => setStep(step - 1));
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      setCopied('Link copied.');
    } catch {
      setCopied(SHARE_URL);
    }
    record('proof_copy_link');
  };

  const copyFeedback = async () => {
    const text = feedback.trim();
    if (!text) return;
    const note = `${role ? `${role}: ` : ''}${text}`;
    setFeedbackMsg('');
    setCopyOut('');
    try {
      await navigator.clipboard.writeText(note);
      setFeedbackMsg('Copied — paste it where you found Weft.');
    } catch {
      setFeedbackMsg('Clipboard was blocked — the note below holds the full text. Copy it manually.');
      setCopyOut(note);
    }
    record('proof_feedback_copy');
  };

  const decide = (choice: 'pay' | 'refund') => {
    record('proof_complete', choice);
    changeScene('fwd', () => setVerdict(choice));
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
          {(step > 1 || feedbackMode || verdict) && <button type="button" className={styles.backBtn} onClick={back}>Back</button>}
          <a href="/verify" target="_blank" rel="noreferrer" className={styles.verifyLink}>Verify ↗</a>
        </nav>
      </header>

      <div className={styles.stage}>

        {/* ---------- scene 1 · predict ---------- */}
        {step === 1 && (
          <section key="s1" aria-label="Predict">
            {sceneTitle(<>It’s payday. <em>Which job pays?</em></>)}
            <p className={styles.sceneLede}>
              Your team built two features for a shop. Reviewers vote and rate
              their confidence. Each job needs at least <b>two yes
              votes</b> worth <b>{threshold} points</b> or more combined.
            </p>
            <div className={styles.tickets}>
              {examples.map((ex) => (
                <section key={ex.key} className={`${styles.ticket} ${ex.key === 'A' ? styles.ticketA : styles.ticketB}`}>
                  <TicketHead jobKey={ex.key} name={ex.name} />
                  <div className={styles.reviewers}>
                    {votesOf(ex).map((v, i) => <ReviewerCard key={i} vote={v} variant={i} />)}
                  </div>
                </section>
              ))}
            </div>
            <p className={styles.disclosure}>Example jobs & scores · No wallet or real money</p>
            <div className={styles.options} role="group" aria-label="Your prediction">
              {OPTIONS.map((o) => (
                <button key={o} type="button" className={styles.optBtn} onClick={() => choose(o)}>{o}</button>
              ))}
            </div>
            <p className={styles.countNote}>We count choices, not names.</p>
          </section>
        )}

        {/* ---------- scene 2 · reveal ---------- */}
        {step === 2 && guess && (
          <section key="s2" aria-label="The recorded result">
            {sceneTitle('Only A paid.')}
            <p className={styles.sceneLede}>{FEEDBACK[guess]}</p>
            <div className={styles.tickets} aria-label="Recorded outcomes">
              {examples.map((ex) => {
                const paid = EXAMPLE_SETTLEMENTS[ex.hash].phase === 'released';
                return (
                  <section key={ex.key} className={`${styles.ticket} ${ex.key === 'A' ? styles.ticketA : styles.ticketB}`}>
                    <TicketHead jobKey={ex.key} name={ex.name} />
                    <div className={styles.tally}>
                      {ex.yes.map((s, i) => (
                        <p key={i} className={styles.tallyYes}>
                          <span className={styles.threadSwatch} style={{ width: `${Math.max(10, s / 2)}px` }} aria-hidden="true" />
                          Yes · {s}
                        </p>
                      ))}
                      {votesOf(ex).filter((v) => !v.yes).map((v, i) => (
                        <p key={`n${i}`} className={styles.tallyNo}><s>No · {v.score}</s> → 0</p>
                      ))}
                    </div>
                    <ConfidenceRule scores={ex.yes} className={styles.ruleLarge} />
                    <span className={styles.jobStamp} data-paid={paid}>{paid ? 'Paid to your team' : 'Client refunded'}</span>
                  </section>
                );
              })}
            </div>
            <p className={styles.caption}>Recorded on BSC testnet · Scores are scripted inputs, not decrypted votes.</p>
            <button type="button" className={styles.ctaBtn} onClick={() => go(3)}>Try changing job B →</button>
          </section>
        )}

        {/* ---------- scene 3 · land on the line ---------- */}
        {step === 3 && (
          <section key="s3" aria-label="Land on exactly 100">
            {sceneTitle('Can you get B paid?')}
            <p className={styles.sceneLede}>
              Two reviewers said yes. One gave <b>{examples[1].yes[1]} points</b>.
              Move the other score to land on <b>exactly {threshold}</b> in total.
            </p>
            <p className={styles.caption}>Simulation · B was refunded on testnet</p>
            <div className={`${styles.instrument} ${styles.ticketB}`} data-paid={total >= threshold}>
              <div className={styles.readout}>
                <span className={styles.equation}>
                  <b>{score}</b> <i>+</i> {examples[1].yes[1]} <i>=</i> <b className={styles.totalNum}>{total}</b>
                </span>
                <strong key={total >= threshold ? 'pay' : 'refund'}>{total >= threshold ? 'Would pay' : 'Would refund'}</strong>
              </div>
              <div className={styles.simWrap}>
                <input
                  type="range" min={1} max={100} step={1} value={score}
                  className={styles.simRange}
                  style={{ '--fill': sliderAt(score) } as CSSProperties}
                  aria-label="Job B’s other yes score"
                  aria-valuetext={`${score} points, total ${total} of ${threshold}`}
                  onChange={(e) => changeScore(Number(e.target.value))}
                />
                <span className={styles.simNotch} style={{ left: sliderAt(needed) }} aria-hidden="true" />
                <div className={styles.simEnds} aria-hidden="true"><span>1</span><span>100</span></div>
              </div>
              <div className={styles.steppers} role="group" aria-label="Adjust the score by one">
                <button type="button" className={styles.stepBtn} disabled={score <= 1} onClick={() => changeScore(score - 1)} aria-label="One point less">−1</button>
                <button type="button" className={styles.stepBtn} disabled={score >= 100} onClick={() => changeScore(score + 1)} aria-label="One point more">+1</button>
                <button type="button" className={styles.linkBtn} onClick={() => setScore(examples[1].yes[0])}>Reset</button>
              </div>
              <div className={styles.endRun} data-paid={total >= threshold} aria-hidden="true">
                <span>client</span><span className={styles.endRunThread} /><span>team</span>
              </div>
              <p className={styles.distance} role="status">
                {total === threshold
                  ? `Exactly. At ${threshold - 1} the client gets a refund. At ${threshold} your team gets paid.`
                  : total < threshold
                    ? `${threshold - total} short`
                    : `Pays. Lower by ${total - threshold} to find the minimum.`}
              </p>
            </div>
            <div className={styles.actionRow}>
              {total === threshold && (
                <button type="button" className={styles.ctaBtn} onClick={() => go(4)}>Who can see the payment? →</button>
              )}
            </div>
          </section>
        )}

        {/* ---------- scene 4 · privacy ---------- */}
        {step === 4 && (
          <section key="s4" className={styles.privacyScene} aria-label="Who sees the amount">
            {sceneTitle(<>Who sees the <em>amount?</em></>)}
            <p className={styles.sceneLede}>
              Find who can see the money set aside without asking for access.
            </p>
            <div className={styles.privacyGrid}>
              <div className={styles.ticketB}><DecisionLoom /></div>
              <PrivacyLens view={view} onChange={explore} />
            </div>
            {found && (
              <button type="button" className={styles.ctaBtn}
                onClick={() => { record('proof_case'); go(5); }}
              >One last job →</button>
            )}
          </section>
        )}

        {/* ---------- scene 5 · decide ---------- */}
        {step === 5 && !feedbackMode && !verdict && (
          <section key="s5" aria-label="One last job">
            {sceneTitle(<>One reviewer is certain. <em>Enough to pay?</em></>)}
            <p className={styles.caption}>Simulation · Not a recorded job</p>
            <section className={`${styles.ticket} ${styles.ticketCase}`}>
              <TicketHead jobKey={caseJob.key} name={caseJob.name} />
              <div className={styles.reviewers}>
                {[...caseJob.yes.map((score) => ({ yes: true, score })), ...caseJob.no.map((score) => ({ yes: false, score }))]
                  .map((v, i) => <ReviewerCard key={i} vote={v} variant={i} />)}
              </div>
            </section>
            <div className={styles.options} role="group" aria-label="Your decision">
              <button type="button" className={styles.optBtn} onClick={() => decide('pay')}>Pay the team</button>
              <button type="button" className={styles.optBtn} onClick={() => decide('refund')}>Refund the client</button>
            </div>
          </section>
        )}

        {/* ---------- scene 5 · result ---------- */}
        {step === 5 && verdict && !feedbackMode && (
          <section key="s5-result" aria-label="The result">
            {sceneTitle(<>The client gets <em>a refund.</em></>)}
            <p className={styles.sceneLede}>
              <b>{verdict === 'refund' ? 'Right.' : 'Not quite.'}</b> Job C
              reached {threshold} points, but it still needed a second yes.
            </p>
            <p className={styles.disclosure}>Recorded A & B · BSC testnet · Test tokens</p>
            <div className={styles.receiptPair}>
              {examples.map((ex) => {
                const settled = EXAMPLE_SETTLEMENTS[ex.hash];
                const paid = settled.phase === 'released';
                return (
                  <a key={ex.key} className={`${styles.receiptCard} ${ex.key === 'A' ? styles.ticketA : styles.ticketB}`}
                    href={`/confidential/payroll/${ex.hash}`} target="_blank" rel="noreferrer">
                    <ReceiptSwatch hash={ex.hash} phase={settled.phase} />
                    <span className={styles.receiptCardLabel}>Job {ex.key} · {paid ? 'Team paid' : 'Client refunded'} ↗</span>
                  </a>
                );
              })}
            </div>
            <div className={styles.actionRow}>
              <a href="/verify#receipts" target="_blank" rel="noreferrer" className={styles.ctaLink}>Inspect the proof →</a>
              <div className={styles.completionStamp} aria-label="Completion stamp: the loom keeps score">the loom keeps score</div>
            </div>
            <p className={styles.stampHint}>
              You reached the end. If you share your stamp, tell us which
              decision surprised you.
            </p>
            <p className={styles.subLinks}>
              <a href="/confidential/payroll#create" target="_blank" rel="noreferrer">Create work order</a>
              <button type="button" className={styles.linkBtn} onClick={restart}>Restart</button>
              <button type="button" className={styles.linkBtn} onClick={() => void copyLink()}>Copy link</button>
              <button type="button" className={styles.linkBtn} onClick={() => changeScene('fwd', () => setFeedbackMode(true))}>Give feedback</button>
            </p>
            {copied && (
              <span role="status" className={styles.urlLine}>
                {copied.startsWith('http') ? <>Copy this link manually: <span className={styles.sel}>{copied}</span></> : copied}
              </span>
            )}
          </section>
        )}

        {/* ---------- scene 5 · feedback view ---------- */}
        {step === 5 && feedbackMode && (
          <section key="s5f" aria-label="Give feedback">
            {sceneTitle('Would you trust this for your next job?')}
            <p className={styles.sceneLede}>Your words stay here. Copy your note to share it yourself.</p>
            <div className={styles.roleRow} role="group" aria-label="You are — optional">
              {ROLES.map((r) => (
                <button key={r} type="button" className={styles.roleBtn}
                  aria-pressed={role === r}
                  onClick={() => { setRole(role === r ? null : r); setFeedbackMsg(''); setCopyOut(''); }}
                >{r}</button>
              ))}
            </div>
            <label className={styles.feedLabel} htmlFor="proof-feedback">
              {role ? ROLE_PROMPTS[role] : 'Pick who you are — or just write.'}
            </label>
            <textarea
              id="proof-feedback" ref={feedbackRef} className={styles.feedArea}
              maxLength={500} value={feedback} spellCheck={false} autoComplete="off"
              onChange={(e) => { setFeedback(e.target.value); setFeedbackMsg(''); setCopyOut(''); }}
            />
            {role && <p className={styles.copyPreview}>Copies as “{role}:” + your note.</p>}
            <div className={styles.actionRow}>
              <button type="button" className={styles.ctaBtn} disabled={!feedback.trim()} onClick={() => void copyFeedback()}>Copy feedback</button>
            </div>
            {feedbackMsg && <span role="status" className={styles.feedMsg}>{feedbackMsg}</span>}
            {copyOut && (
              <textarea
                readOnly className={styles.feedArea} value={copyOut}
                aria-label="Your note — copy it manually"
                ref={(t) => t?.select()}
              />
            )}
            <p className={styles.hint}>Leave out client names and payment details.</p>
          </section>
        )}
      </div>
    </article>
  );
}
