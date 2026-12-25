'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Plus, Trash2, WalletCards } from 'lucide-react';
import { isAddress, type Address } from 'viem';
import { useAccount } from 'wagmi';
import {
  BNB_PAYROLL,
  BNB_TESTNET_CHAIN_ID,
  WeftSealedPayrollAbi,
  ZERO_ADDRESS,
  payrollAddressUrl,
  payrollMetadataHash,
  payrollObjectHash,
  payrollTxUrl,
  rememberPayrollMetadata,
  shortHex,
} from '@/lib/bnbPayroll';
import { txButtonLabel, useEnsureBscTestnet, usePayrollTx } from '@/hooks/useBnbPayroll';
import { ConnectButton } from '@/components/ConnectButton';
import { StitchProgress } from '@/components/StitchProgress';
import { ReceiptReplay } from './ReceiptReplay';
import { SavedReceipts } from './ReceiptActions';
import { GitHubEvidence } from './GitHubEvidence';
import { evidenceDigest, type PullEvidence } from '@/lib/payrollEvidence';
import styles from './atelier.module.css';
import jr from './journey.module.css';

type SplitRow = { wallet: string; shareBps: string };
type Surface = 'order' | 'saved' | 'example' | 'github';

function validSplitRows(rows: SplitRow[]) {
  const filled = rows.filter((row) => row.wallet.trim() || row.shareBps.trim());
  if (filled.length === 0) return { error: 'Add at least one payout recipient.' };
  if (filled.length > 3) return { error: 'The deployed contract supports at most three payout recipients.' };
  let total = 0;
  for (const row of filled) {
    if (!isAddress(row.wallet) || row.wallet.toLowerCase() === ZERO_ADDRESS) {
      return { error: `Invalid recipient address: ${row.wallet || '(empty)'}` };
    }
    const share = Number(row.shareBps);
    if (!Number.isInteger(share) || share <= 0 || share > 10_000) {
      return { error: 'Each split must be a whole basis-point value between 1 and 10000.' };
    }
    total += share;
  }
  if (total !== 10_000) return { error: `Splits currently total ${total} bps; they must total exactly 10000 bps.` };
  return {
    splits: filled.map((row) => ({ wallet: row.wallet as Address, shareBps: Number(row.shareBps) })),
  };
}

/** Live allocation readout — recomputed while the sponsor edits. */
function SplitStatus({ rows }: { rows: SplitRow[] }) {
  const touched = rows.filter((row) => row.wallet.trim() || row.shareBps.trim());
  const filled = rows.filter((row) => row.shareBps.trim());
  const badShare = filled.some((row) => {
    const share = Number(row.shareBps);
    return !Number.isInteger(share) || share <= 0 || share > 10_000;
  });
  const total = badShare ? 0 : filled.reduce((sum, row) => sum + Number(row.shareBps), 0);
  const pct = filled.map((row) => `${Number(row.shareBps) / 100}%`).join(' / ');
  if (badShare) {
    return <p className={`${styles.splitStatus} ${styles.bad}`}>Shares must be whole basis points between 1 and 10,000.</p>;
  }
  if (touched.length > filled.length) {
    return <p className={`${styles.splitStatus} ${styles.bad}`}>{pct || 'Split'} · a wallet is missing its share</p>;
  }
  if (total === 10_000) {
    return filled.every((row) => isAddress(row.wallet) && row.wallet.toLowerCase() !== ZERO_ADDRESS)
      ? <p className={`${styles.splitStatus} ${styles.ok}`}>{pct} · 100% allocated</p>
      : <p className={styles.splitStatus}>{pct} · 100% allocated — add recipient wallets</p>;
  }
  const label = total > 10_000 ? 'over by' : 'incomplete —';
  return <p className={`${styles.splitStatus} ${styles.bad}`}>{pct || 'No split'} · {label} {Math.abs(10_000 - total)} bps</p>;
}

/** Woven allocation tape — proportional segments for each valid share. */
function SplitTape({ rows }: { rows: SplitRow[] }) {
  const shares = rows.map((row) => Number(row.shareBps));
  if (
    !shares.some((s) => s > 0) ||
    shares.some((s) => !Number.isInteger(s) || s < 0 || s > 10_000) ||
    shares.reduce((a, b) => a + b, 0) > 10_000
  ) {
    return null;
  }
  return (
    <div className={jr.tape} aria-hidden="true">
      <div className={jr.tapeBar}>
        {shares.map((share, i) => share > 0 && <span key={i} style={{ width: `${share / 100}%` }} />)}
      </div>
    </div>
  );
}

const HEADINGS = [
  <>What counts as <em>done?</em></>,
  <>Who’s doing the <em>work?</em></>,
  <>Who gets <em>paid?</em></>,
  <>Check the <em>agreement.</em></>,
];

export function CreatePayrollClient() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const ensureBsc = useEnsureBscTestnet();
  const tx = usePayrollTx();
  const [title, setTitle] = useState('Checkout integration');
  const [note, setNote] = useState('Merge the agreed pull request and pass the required checkout tests.');
  const [builder, setBuilder] = useState('');
  const [deadlineMinutes, setDeadlineMinutes] = useState('6');
  const [rows, setRows] = useState<SplitRow[]>([
    { wallet: '', shareBps: '7000' },
    { wallet: '', shareBps: '3000' },
  ]);
  const [formError, setFormError] = useState<string | null>(null);
  const [ghSnapshot, setGhSnapshot] = useState<PullEvidence | null>(null);
  const [boundDigest, setBoundDigest] = useState('');
  const bound = Boolean(boundDigest);
  const needsRebind = bound && (!ghSnapshot || evidenceDigest(ghSnapshot) !== boundDigest);
  const [issue, setIssue] = useState('');
  const [step, setStep] = useState(1);
  const [surface, setSurface] = useState<Surface>('order');
  const [submitting, setSubmitting] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const busy = submitting || tx.isBusy || tx.status === 'success';
  const busyRef = useRef(busy);
  useEffect(() => { busyRef.current = busy; });
  const submitTried = useRef(false);

  const [now, setNow] = useState(0);
  useEffect(() => {
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);

  // in-memory surfaces — private form values never enter URL or storage
  useEffect(() => {
    const read = () => {
      if (busyRef.current) return;
      const key = window.location.hash.slice(1);
      setSurface(key === 'saved' || key === 'example' || key === 'github' ? key : 'order');
      if (key === 'create' && !submitTried.current) setStep(1);
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  // mounted-only preview: `now` is 0 until the first client tick, so SSR markup
  // never depends on the wall clock
  const deadlinePreview = useMemo(() => {
    if (!now) return null;
    const minutes = Number(deadlineMinutes);
    if (!Number.isFinite(minutes) || minutes <= 0) return null;
    return new Date(now + minutes * 60_000).toLocaleString();
  }, [deadlineMinutes, now]);

  // focus the active scene heading and return to the top on scene change
  useEffect(() => {
    stageRef.current?.querySelector<HTMLHeadingElement>(':scope > div:not([hidden]) h1')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [step, surface]);

  const updateRow = (index: number, patch: Partial<SplitRow>) => {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const issueTrim = issue.trim();

  const validateTerms = () => {
    if (!title.trim()) return 'Give the work order a title.';
    if (issueTrim) {
      const im = /^https:\/\/github\.com\/([a-z0-9-]+)\/([a-z0-9_.-]+)\/issues\/([1-9]\d{0,8})\/?$/i.exec(issueTrim);
      if (!im || im[2] === '.' || im[2] === '..') {
        return 'The GitHub issue must be a plain https://github.com/owner/repo/issues/123 URL — no query, fragment or credentials.';
      }
      if (bound && ghSnapshot && ghSnapshot.repository !== `${im[1]}/${im[2]}`.toLowerCase()) {
        return 'The issue must live in the same repository as the bound pull request.';
      }
    }
    if (needsRebind) {
      return 'The bound GitHub snapshot changed or was removed — rebind the current snapshot or clear the binding.';
    }
    return null;
  };

  const validateBuilder = () => {
    if (!isAddress(builder) || builder.toLowerCase() === ZERO_ADDRESS) {
      return 'Enter a valid builder wallet address.';
    }
    const minutes = Number(deadlineMinutes);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 24 * 60) {
      return 'Deadline must be between 1 minute and 24 hours for this demo.';
    }
    return null;
  };

  const splitResult = validSplitRows(rows);
  const stepError = (n: number) =>
    n === 1 ? validateTerms() : n === 2 ? validateBuilder() : 'error' in splitResult ? splitResult.error ?? 'Invalid split table.' : null;

  const next = () => {
    const err = stepError(step);
    setFormError(err);
    if (!err) setStep(step + 1);
  };

  const back = () => {
    setFormError(null);
    if (step > 1) setStep(step - 1);
  };

  const createMilestone = async () => {
    if (step !== 4 || submitting || tx.isBusy || tx.status === 'success') return;
    setFormError(null);
    const firstBad = [1, 2, 3].find((n) => stepError(n));
    if (firstBad) {
      setFormError(stepError(firstBad));
      setStep(firstBad);
      return;
    }
    if (!isConnected || !address) {
      setFormError('Connect a wallet before creating a sealed payroll milestone.');
      return;
    }
    if (!('splits' in splitResult)) return;
    const minutes = Number(deadlineMinutes);
    submitTried.current = true;
    setSubmitting(true);
    try {
      await ensureBsc();
      const deadline = BigInt(Math.floor(Date.now() / 1000) + Math.round(minutes * 60));
      const createdAt = Date.now();
      const metadataHash = payrollMetadataHash({
        title: title.trim(),
        builder,
        note: note.trim() || undefined,
        amountHint: 'hidden — encrypted at funding time',
        createdAt,
        ...(boundDigest ? { githubEvidenceRoot: boundDigest as `0x${string}` } : {}),
        ...(issueTrim ? { githubIssue: issueTrim } : {}),
      });
      const milestoneHash = payrollObjectHash({
        title: title.trim(),
        sponsor: address,
        builder,
        deadline,
        metadataHash,
      });

      const hash = await tx.run(() =>
        tx.writeContractAsync({
          chainId: BNB_TESTNET_CHAIN_ID,
          address: BNB_PAYROLL.payroll,
          abi: WeftSealedPayrollAbi,
          functionName: 'createMilestone',
          args: [milestoneHash, builder, deadline, metadataHash, splitResult.splits],
        }),
      );
      if (!hash) return;
      rememberPayrollMetadata(milestoneHash, {
        title: title.trim(),
        note: note.trim() || undefined,
        amountHint: 'hidden — encrypted at funding time',
        createdAt,
        ...(boundDigest ? { githubEvidenceRoot: boundDigest as `0x${string}` } : {}),
        ...(issueTrim ? { githubIssue: issueTrim } : {}),
      });
      router.push(`/confidential/payroll/${milestoneHash}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div ref={stageRef}>
      {/* ---------- the four-step work order ---------- */}
      <div hidden={surface !== 'order'}>
        <section className={jr.stage} aria-label="Work order">
          <div className={jr.progressWrap}><StitchProgress step={step} total={4} /></div>

          {step === 1 && (
            <section aria-label="Terms">
              <p className={jr.kicker}>Work order · BSC testnet</p>
              <h1 className={jr.heading} tabIndex={-1}>{HEADINGS[0]}</h1>
              <p className={jr.lede}>Describe what the builder must deliver.</p>
              <label className={styles.field}>
                <span>Work order title</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Agent evaluation milestone" />
              </label>
              <label className={styles.field}>
                <span>Acceptance criteria</span>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
                <small>The title and criteria stay on this device. Only a commitment goes onchain.</small>
              </label>
              <label className={styles.field}>
                <span>Linked GitHub issue — optional, text only</span>
                <input className="mono" value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="https://github.com/owner/repo/issues/123" spellCheck={false} />
                <small>Included in the commitment. Weft won’t fetch the issue.</small>
              </label>
              {bound ? (
                <p className={jr.status}>
                  Bound snapshot <span className="mono">{boundDigest}</span>
                  {' '}<a href="#github">Manage binding →</a>
                  {needsRebind && (
                    <small className={styles.ghWarn}>
                      The loaded snapshot no longer matches. <a href="#github">Fix the binding →</a>
                    </small>
                  )}
                </p>
              ) : (
                <a href="#github" className={jr.quiet}>Check a GitHub pull request →</a>
              )}
              <div className={jr.navRow}>
                <button type="button" className={jr.next} onClick={next}>Next: builder &amp; deadline</button>
              </div>
              <a href="#example" className={jr.quiet}>Trace a recorded payout →</a>
            </section>
          )}

          {step === 2 && (
            <section aria-label="Builder and deadline">
              <p className={jr.kicker}>Work order · BSC testnet</p>
              <h1 className={jr.heading} tabIndex={-1}>{HEADINGS[1]}</h1>
              <label className={styles.field}>
                <span>Builder / agent wallet</span>
                <input className="mono" value={builder} onChange={(e) => setBuilder(e.target.value)} placeholder="0x…" spellCheck={false} />
                <small>The builder is not automatically a payout recipient — add wallets on the next step.</small>
              </label>
              <label className={styles.field}>
                <span>Evidence deadline — voting opens in</span>
                <div className={styles.inlineInput}>
                  <input inputMode="numeric" value={deadlineMinutes} onChange={(e) => setDeadlineMinutes(e.target.value)} />
                  <span>minutes</span>
                </div>
                {deadlinePreview && <small>Voting opens at approximately {deadlinePreview}.</small>}
              </label>
              <div className={jr.navRow}>
                <button type="button" className={jr.back} onClick={back}>Back</button>
                <button type="button" className={jr.next} onClick={next}>Next: payout split</button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section aria-label="Payout split">
              <p className={jr.kicker}>Work order · BSC testnet</p>
              <h1 className={jr.heading} tabIndex={-1}>{HEADINGS[2]}</h1>
              <p className={jr.lede}>
                Public basis points, private amounts. <b>10,000 basis points = 100%</b> across
                at most three recipients.
              </p>
              <SplitTape rows={rows} />
              <SplitStatus rows={rows} />
              <div>
                {rows.map((row, index) => (
                  <div className={styles.splitRow} key={index}>
                    <input
                      className="mono"
                      value={row.wallet}
                      onChange={(e) => updateRow(index, { wallet: e.target.value })}
                      placeholder="Recipient 0x…"
                      spellCheck={false}
                      aria-label={`Recipient ${index + 1} wallet address`}
                    />
                    <input
                      inputMode="numeric"
                      value={row.shareBps}
                      onChange={(e) => updateRow(index, { shareBps: e.target.value })}
                      placeholder="bps"
                      aria-label={`Recipient ${index + 1} share in basis points`}
                    />
                    <button
                      type="button"
                      className={styles.removeBtn}
                      onClick={() => setRows((c) => c.filter((_, i) => i !== index))}
                      disabled={rows.length <= 1}
                      aria-label={`Remove recipient ${index + 1}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
              <button type="button" className={styles.iconBtn} onClick={() => setRows((c) => [...c, { wallet: '', shareBps: '' }])} disabled={rows.length >= 3}>
                <Plus size={15} /> Add recipient
              </button>
              <div className={jr.navRow}>
                <button type="button" className={jr.back} onClick={back}>Back</button>
                <button type="button" className={jr.next} onClick={next}>Review work order</button>
              </div>
            </section>
          )}

          {step === 4 && (
            <section aria-label="Review the agreement">
              <p className={jr.kicker}>Work order · BSC testnet</p>
              <h1 className={jr.heading} tabIndex={-1}>{HEADINGS[3]}</h1>
              <div className={jr.review}>
                <dl>
                  <div className={jr.termLine}><dt>Title</dt><dd>{title.trim() || '—'}</dd></div>
                  <div className={jr.termLine}><dt>Criteria</dt><dd className={jr.preWrap}>{note.trim() || '—'}</dd></div>
                  <div className={jr.termLine}><dt>Issue</dt><dd>{issueTrim ? <span className="mono">{issueTrim}</span> : '—'}</dd></div>
                  <div className={jr.termLine}>
                    <dt>Bound snapshot</dt>
                    <dd>{bound ? <span className="mono">{boundDigest}</span> : '—'}
                      {needsRebind && (
                        <small className={styles.ghWarn}>
                          {' '}Snapshot changed or removed — <a href="#github">fix the binding →</a>
                        </small>
                      )}
                    </dd>
                  </div>
                  <div className={jr.termLine}><dt>Builder</dt><dd>{builder ? <span className="mono">{builder}</span> : '—'}</dd></div>
                  {rows.filter((row) => row.wallet.trim() || row.shareBps.trim()).map((row, i) => (
                    <div className={jr.termLine} key={i}>
                      <dt>Recipient {i + 1}</dt>
                      <dd><span className="mono">{row.wallet || '—'}</span> · {row.shareBps || '—'} bps · {Number(row.shareBps) / 100 || 0}%</dd>
                    </div>
                  ))}
                  <div className={jr.termLine}><dt>Voting opens</dt><dd>in {deadlineMinutes} min{deadlinePreview ? ` — about ${deadlinePreview}` : ''}</dd></div>
                  <div className={jr.termLine}><dt>Network</dt><dd>BSC testnet</dd></div>
                  <div className={jr.termLine}><dt>Sponsor</dt><dd>{isConnected && address ? <span className="mono">{address}</span> : 'not connected'}</dd></div>
                </dl>
                <p className={jr.reviewNote}>
                  Public: sponsor, builder, recipients, deadline, split
                  percentages, ballot timing and the confirmed verdict. The
                  title, criteria and issue stay local; the contract records a
                  commitment. Votes, scores and amounts stay encrypted.
                </p>
                <div className={jr.addrRow}>
                  <a href={payrollAddressUrl(BNB_PAYROLL.payroll)} target="_blank" rel="noreferrer">Payroll {shortHex(BNB_PAYROLL.payroll, 10, 8)} ↗</a>
                  <a href={payrollAddressUrl(BNB_PAYROLL.registry)} target="_blank" rel="noreferrer">Registry {shortHex(BNB_PAYROLL.registry, 10, 8)} ↗</a>
                  <a href={payrollAddressUrl(BNB_PAYROLL.confidentialToken)} target="_blank" rel="noreferrer">cUSDC {shortHex(BNB_PAYROLL.confidentialToken, 10, 8)} ↗</a>
                </div>
                <p className={jr.reviewWarn}>
                  Mock test tokens. Wrapping exactly the payment amount in public
                  just before funding can reveal it; the policy threshold is
                  owner-adjustable on this demo contract.
                </p>
                <p className={jr.signNote}>
                  Signing creates the public work order. Funding is a separate transaction.
                </p>
              </div>
              <div className={jr.navRow}>
                <button type="button" className={jr.back} onClick={back} disabled={busy}>Back</button>
                <span className={styles.walletWrap}><ConnectButton /></span>
                {isConnected && (
                  <button type="button" className={jr.next} onClick={() => void createMilestone()} disabled={busy}>
                    <WalletCards size={17} />
                    {txButtonLabel(tx.status, 'Sign + create work order')}
                  </button>
                )}
              </div>
              {!isConnected && (
                <p className={jr.caption}>Connect a wallet to sign the public terms. The amounts stay encrypted.</p>
              )}
            </section>
          )}

        </section>
      </div>

      {/* kept outside the hidden surfaces so an in-flight submit stays visible
          even if a fragment navigation lands mid-write */}
      {(formError || tx.error) && <div className={`${jr.stage} ${jr.error}`} role="alert">{formError || tx.error}</div>}
      {tx.hash && (
        <div className={jr.stage}>
          <a className={styles.txLink} href={payrollTxUrl(tx.hash)} target="_blank" rel="noreferrer">
            {tx.status === 'success' ? 'Creation transaction confirmed' : 'Creation transaction submitted'} <ArrowRight size={14} />
          </a>
        </div>
      )}

      {/* ---------- standalone GitHub evidence task (kept mounted) ---------- */}
      <div hidden={surface !== 'github'}>
        <section className={jr.stage} aria-label="GitHub evidence">
          <p className={jr.kicker}>Work order · GitHub</p>
          <h1 className={jr.heading} tabIndex={-1}>Public <em>pull request</em></h1>
          <GitHubEvidence onChange={(m) => setGhSnapshot(m)} />
          {ghSnapshot && !bound && (
            <label className={styles.ghBind}>
              <input type="checkbox" checked={false} onChange={() => setBoundDigest(evidenceDigest(ghSnapshot))} />
              <span>
                Bind this snapshot to the work order{' '}
                <small className="mono">{evidenceDigest(ghSnapshot)}</small>
              </span>
            </label>
          )}
          {bound && (
            <div className={styles.ghBind} role="status">
              <span>
                Bound snapshot digest{' '}
                <small className="mono">{boundDigest}</small>
                {needsRebind && <small className={styles.ghWarn}>The loaded snapshot no longer matches — re-load the intended PR, or clear the binding.</small>}
                <button type="button" className={styles.ghBtn} onClick={() => setBoundDigest('')}>
                  Remove binding
                </button>
              </span>
            </div>
          )}
          <div className={jr.navRow}>
            <a href="#order" className={styles.cta}>Continue to work order</a>
          </div>
        </section>
      </div>

      {/* ---------- saved receipts task (mounted only while visible) ---------- */}
      {surface === 'saved' && (
        <div>
          <section className={jr.stage} aria-label="Saved receipts">
            <SavedReceipts />
            <a href="#order" className={jr.quiet}>← Return to work order</a>
          </section>
        </div>
      )}

      {/* ---------- recorded example task (mounted only while visible) ---------- */}
      {surface === 'example' && (
        <div>
          <section aria-label="Recorded example">
            <ReceiptReplay />
            <div className={jr.stage}><a href="#order" className={jr.quiet}>← Return to work order</a></div>
          </section>
        </div>
      )}
    </div>
  );
}
