'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Link2, RotateCcw } from 'lucide-react';
import { BNB_PAYROLL, payrollAddressUrl, payrollTxUrl } from '@/lib/bnbPayroll';
import { drawWeave } from '../confidential/payroll/weave';
import { EXAMPLE_HASH, EXAMPLE_SETTLEMENTS } from '../confidential/payroll/ReceiptReplay';
import { REFUND_EXAMPLE, portfolioPath } from '../portfolio/selection';
import styles from './proof.module.css';

const EXAMPLES = [
  { key: 'A', hash: EXAMPLE_HASH, yes: [90, 80], no: 25 },
  { key: 'B', hash: REFUND_EXAMPLE, yes: [5, 5], no: 90 },
] as const;

const OPTIONS = ['A only', 'B only', 'Both', 'Neither'] as const;
const ANSWER = 'A only';

function Piece({ hash, phase, resultConfirmed, label }: { hash: string; phase: string; resultConfirmed: boolean; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = 840; c.height = 440;
    drawWeave(c, { hash, ballots: 3, phase, resultConfirmed });
  }, [hash, phase, resultConfirmed]);
  return (
    <canvas ref={ref} className={styles.piece} role="img"
      aria-label={`Work order ${label} — woven public record`} />
  );
}

export function DecisionChallenge() {
  const [guess, setGuess] = useState<string | null>(null);
  const [scores, setScores] = useState<[number, number]>([5, 5]);
  const [shareNote, setShareNote] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const revealed = guess !== null;
  const resultRef = useRef<HTMLParagraphElement>(null);
  const firstOptionRef = useRef<HTMLButtonElement>(null);
  const sum = scores[0] + scores[1]; // two yes votes; a no contributes zero

  useEffect(() => {
    if (!revealed) return;
    const el = resultRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest' });
  }, [revealed]);

  const copyLink = async () => {
    const url = new URL('/proof', window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setShareNote('Link copied.'); setShareUrl('');
    } catch {
      setShareUrl(url); setShareNote('Clipboard is blocked — copy the link below.');
    }
  };

  const restart = () => {
    setGuess(null); setScores([5, 5]); setShareNote(''); setShareUrl('');
    requestAnimationFrame(() => firstOptionRef.current?.focus());
  };

  return (
    <div className={styles.page}>
      <div className={styles.intro}>
        <div>
          <div className={styles.kicker}>Decision challenge / 60 seconds</div>
          <h1 className={styles.headline}>Two reviewers said yes.<br /><em>Who gets paid?</em></h1>
        </div>
        <div className={styles.introSide}>
          <p className={styles.lede}>
            Example: a contractor delivers a checkout integration. Three reviewers
            check each work order. Two vote yes on both.
          </p>
          <p className={styles.policy}>
            To pay: two or more yes votes worth at least 100 points combined.
            A no adds zero.
          </p>
          <p className={styles.inputsNote}>Published test inputs, not decrypted ballots.</p>
        </div>
      </div>

      <div className={styles.pair}>
        {EXAMPLES.map((ex) => {
          const settled = EXAMPLE_SETTLEMENTS[ex.hash.toLowerCase()];
          const phase = revealed ? settled.phase : 'awaiting-proof';
          const confirmed = phase === 'released' || phase === 'refunded';
          return (
            <figure key={ex.key} className={styles.panel}>
              <figcaption className={styles.panelCap}>
                <b>Work order {ex.key}</b>
                <span className={styles.scores}>Yes: {ex.yes[0]} + {ex.yes[1]} · No: {ex.no}</span>
              </figcaption>
              <Piece hash={ex.hash} phase={phase} resultConfirmed={confirmed} label={ex.key} />
              {revealed && (
                <div className={styles.settleNote}>
                  <span className={styles.settlePhase}>
                    {phase === 'released' ? 'Paid' : 'Refunded'} — Recorded · BSC testnet
                  </span>
                  <nav aria-label={`Recorded settlement for work order ${ex.key}`} className={styles.proofLinks}>
                    <a href={`/confidential/payroll/${ex.hash}`}>Receipt ↗</a>
                    <a href={payrollTxUrl(settled.confirmation)} target="_blank" rel="noreferrer">Verdict proof ↗</a>
                    <a href={payrollTxUrl(settled.settlement)} target="_blank" rel="noreferrer">
                      {phase === 'released' ? 'Release' : 'Refund'} transaction ↗
                    </a>
                  </nav>
                </div>
              )}
            </figure>
          );
        })}
      </div>

      {!revealed && (
        <div className={styles.options} role="group" aria-label="Predict the outcome">
          {OPTIONS.map((o, i) => (
            <button key={o} type="button" ref={i === 0 ? firstOptionRef : undefined}
              className={styles.optionBtn} onClick={() => setGuess(o)}>{o}</button>
          ))}
        </div>
      )}

      <div aria-live="polite">
        {revealed && (
          <div className={styles.result}>
            <p className={styles.verdict} tabIndex={-1} ref={resultRef}>
              {guess === ANSWER ? 'Right — A only.' : 'Not quite — A only.'}{' '}
              A reaches 170 confidence points and pays out. B reaches only 10:
              two yeses, but too weak to cross 100.
            </p>
            <p className={styles.fine}>A simple majority would pay both — the weighted rule does not.</p>
            <div className={styles.resultBtns}>
              <a className={styles.linkbtn} href={portfolioPath([EXAMPLE_HASH, REFUND_EXAMPLE])}>
                See both receipts <ArrowUpRight size={14} />
              </a>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a className={styles.linkbtn} href="/confidential/payroll#create">Create a work order ↗</a>
              <button type="button" className={styles.ghostBtn} onClick={restart}>
                <RotateCcw size={13} /> Restart
              </button>
            </div>
          </div>
        )}
      </div>

      {revealed && (
        <section className={styles.sandbox} aria-label="Local simulation">
          <h2>What if? <span>local simulation only</span></h2>
          <p className={styles.fine}>
            Move work order B&apos;s two yes-confidence scores and watch the sum.
            This changes nothing recorded onchain.
          </p>
          {([0, 1] as const).map((i) => (
            <label key={i} className={styles.sliderRow}>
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
          <div className={styles.sumRow}>
            <span>Combined yes confidence: <b>{sum}</b> / threshold 100</span>
            <span className={sum >= 100 ? styles.wouldPay : styles.wouldRefund}>
              Would {sum >= 100 ? 'release' : 'refund'}
            </span>
          </div>
          <button type="button" className={styles.ghostBtn} onClick={() => setScores([5, 5])}>
            <RotateCcw size={13} /> Reset to 5 + 5
          </button>
        </section>
      )}

      <div className={styles.shareRow}>
        <button type="button" className={styles.solidBtn} onClick={() => void copyLink()}>
          <Link2 size={13} /> Copy challenge link
        </button>
        {shareNote && <p className={styles.fine} role="status">{shareNote}</p>}
        {shareUrl && <p className={styles.urlLine}>{shareUrl}</p>}
      </div>

      <section className={styles.index} aria-label="What is public and what is not">
        <h2>Proof, plainly</h2>
        <table className={styles.truth}>
          <thead><tr><th>Public onchain</th><th>Not disclosed by the contract</th></tr></thead>
          <tbody>
            <tr><td>Wallets, split percentages, timing</td><td>Individual votes and confidences</td></tr>
            <tr><td>Evidence and ciphertext commitments</td><td>Escrow amount (sponsor and approved viewers)</td></tr>
            <tr><td>Final verdict and settlement</td><td>Weighted tally (encrypted, KMS-proven boolean)</td></tr>
          </tbody>
        </table>
        <ul className={styles.caveats}>
          <li>The contract uses Zama FHE to tally encrypted votes. It checks the KMS proof for the public yes/no verdict before settlement.</li>
          <li>Token balances stay encrypted — each holder decrypts their own.</li>
          <li>Public token wrapping can reveal amounts by inference; a real treasury should shield liquidity in advance.</li>
          <li>The demo uses a mock stablecoin; the owner can adjust thresholds; gateway proof delays were observed during rehearsal; a finalized verdict awaiting proof does not time out.</li>
          <li>Scripted test inputs are illustrative, not autonomous evidence collection.</li>
        </ul>
        <div className={styles.indexLinks}>
          <a href={payrollAddressUrl(BNB_PAYROLL.payroll)} target="_blank" rel="noreferrer">Payroll contract on BscScan ↗</a>
          <a href="https://github.com/thisyearnofear/weft/blob/main/contracts-bnb/src/WeftSealedPayroll.sol" target="_blank" rel="noreferrer">Contract source ↗</a>
          <a href="https://github.com/thisyearnofear/weft/blob/main/docs/submissions/bnb-sealed-payroll.md" target="_blank" rel="noreferrer">Judge walkthrough ↗</a>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/confidential/payroll#github">Check GitHub evidence ↗</a>
        </div>
      </section>
    </div>
  );
}
