'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, EyeOff, Plus, Trash2, WalletCards } from 'lucide-react';
import { isAddress, type Address } from 'viem';
import { useAccount } from 'wagmi';
import {
  BNB_PAYROLL,
  BNB_TESTNET_CHAIN_ID,
  WeftSealedPayrollAbi,
  payrollAddressUrl,
  payrollMetadataHash,
  payrollObjectHash,
  payrollTxUrl,
  rememberPayrollMetadata,
  shortHex,
} from '@/lib/bnbPayroll';
import { txButtonLabel, useEnsureBscTestnet, usePayrollTx } from '@/hooks/useBnbPayroll';
import { ConnectButton } from '@/components/ConnectButton';
import { ReceiptReplay } from './ReceiptReplay';
import { SavedReceipts } from './ReceiptActions';
import { GitHubEvidence } from './GitHubEvidence';
import { evidenceDigest, type PullEvidence } from '@/lib/payrollEvidence';
import styles from './atelier.module.css';

type SplitRow = { wallet: string; shareBps: string };

function validSplitRows(rows: SplitRow[]) {
  const filled = rows.filter((row) => row.wallet.trim() || row.shareBps.trim());
  if (filled.length === 0) return { error: 'Add at least one payout recipient.' };
  if (filled.length > 3) return { error: 'The deployed contract supports at most three payout recipients.' };
  let total = 0;
  for (const row of filled) {
    if (!isAddress(row.wallet)) return { error: `Invalid recipient address: ${row.wallet || '(empty)'}` };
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
    return filled.every((row) => isAddress(row.wallet))
      ? <p className={`${styles.splitStatus} ${styles.ok}`}>{pct} · 100% allocated</p>
      : <p className={`${styles.splitStatus} ${styles.bad}`}>{pct} · 100% allocated — add recipient wallets</p>;
  }
  const label = total > 10_000 ? 'over by' : 'incomplete —';
  return <p className={`${styles.splitStatus} ${styles.bad}`}>{pct || 'No split'} · {label} {Math.abs(10_000 - total)} bps</p>;
}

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
  const [now, setNow] = useState(0);
  useEffect(() => {
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);

  // mounted-only preview: `now` is 0 until the first client tick, so SSR markup
  // never depends on the wall clock
  const deadlinePreview = useMemo(() => {
    if (!now) return null;
    const minutes = Number(deadlineMinutes);
    if (!Number.isFinite(minutes) || minutes <= 0) return null;
    return new Date(now + minutes * 60_000).toLocaleString();
  }, [deadlineMinutes, now]);

  const updateRow = (index: number, patch: Partial<SplitRow>) => {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const createMilestone = async () => {
    setFormError(null);
    if (!isConnected || !address) {
      setFormError('Connect a wallet before creating a sealed payroll milestone.');
      return;
    }
    if (!title.trim()) {
      setFormError('Give the work order a title.');
      return;
    }
    if (!isAddress(builder)) {
      setFormError('Enter a valid builder wallet address.');
      return;
    }
    const minutes = Number(deadlineMinutes);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 24 * 60) {
      setFormError('Deadline must be between 1 minute and 24 hours for this demo.');
      return;
    }
    const issueTrim = issue.trim();
    if (issueTrim) {
      const im = /^https:\/\/github\.com\/([a-z0-9-]+)\/([a-z0-9_.-]+)\/issues\/([1-9]\d{0,8})\/?$/i.exec(issueTrim);
      if (!im || im[2] === '.' || im[2] === '..') {
        setFormError('The GitHub issue must be a plain https://github.com/owner/repo/issues/123 URL — no query, fragment or credentials.');
        return;
      }
      if (bound && ghSnapshot && ghSnapshot.repository !== `${im[1]}/${im[2]}`.toLowerCase()) {
        setFormError('The issue must live in the same repository as the bound pull request.');
        return;
      }
    }
    if (needsRebind) {
      setFormError('The bound GitHub snapshot changed or was removed — rebind the current snapshot or clear the binding.');
      return;
    }
    const splitResult = validSplitRows(rows);
    if ('error' in splitResult) {
      setFormError(splitResult.error ?? 'Invalid split table.');
      return;
    }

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
    }
  };

  return (
    <>
      <ReceiptReplay />
      <SavedReceipts />

      <section id="create" aria-label="Create a work order">
        <div className={styles.sectionTitle}>
          <span className={styles.num}>01</span>
          <h2>Draw up the agreement</h2>
        </div>
        <div className={styles.agreeGrid}>
          <div>
            <label className={styles.field}>
              <span>Work order title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Agent evaluation milestone" />
            </label>
            <label className={styles.field}>
              <span>Acceptance criteria — committed in the metadata hash</span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
              <small>The criteria text stays on this device; the contract stores a commitment.</small>
            </label>
            <label className={styles.field}>
              <span>Linked GitHub issue — optional, text only</span>
              <input className="mono" value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="https://github.com/owner/repo/issues/123" spellCheck={false} />
              <small>Recorded as a plain URL in the work-order hash. Nothing is fetched.</small>
            </label>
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
            <label className={styles.field}>
              <span>Builder / agent wallet</span>
              <input className="mono" value={builder} onChange={(e) => setBuilder(e.target.value)} placeholder="0x…" spellCheck={false} />
            </label>
            <label className={styles.field}>
              <span>Evidence deadline — voting opens in</span>
              <div className={styles.inlineInput}>
                <input inputMode="numeric" value={deadlineMinutes} onChange={(e) => setDeadlineMinutes(e.target.value)} />
                <span>minutes</span>
              </div>
              {deadlinePreview && <small>Voting opens at approximately {deadlinePreview}.</small>}
            </label>

            <div className={styles.splitHeader}>
              <div>
                <h3>Payout split table</h3>
                <p>Public basis points, private amounts. Must total exactly 10,000 bps across at most three recipients.</p>
              </div>
              <button type="button" className={styles.iconBtn} onClick={() => setRows((c) => [...c, { wallet: '', shareBps: '' }])} disabled={rows.length >= 3}>
                <Plus size={15} /> Add
              </button>
            </div>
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

            {(formError || tx.error) && <div className={styles.error}>{formError || tx.error}</div>}
            {tx.hash && (
              <a className={styles.txLink} href={payrollTxUrl(tx.hash)} target="_blank" rel="noreferrer">
                {tx.status === 'success' ? 'Creation transaction confirmed' : 'Creation transaction submitted'} <ArrowRight size={14} />
              </a>
            )}

            <div className={styles.actions}>
              {isConnected ? (
                <button type="button" className={styles.cta} onClick={createMilestone} disabled={tx.isBusy}>
                  <WalletCards size={17} />
                  {txButtonLabel(tx.status, 'Sign + create work order')}
                </button>
              ) : (
                <>
                  <span className={styles.walletWrap}><ConnectButton /></span>
                  <span className={styles.hint}>Connect a wallet to sign the public terms. The amounts stay encrypted.</span>
                </>
              )}
            </div>
          </div>

          <aside className={styles.sideGuide}>
            <span className={styles.num}>02</span>
            <h3>What the public sees</h3>
            <ul>
              <li>Sponsor, builder, recipients, deadline, split percentages.</li>
              <li>When each ballot lands — never how anyone voted.</li>
              <li>A confirmed verdict and a separate release or refund. A timeout can return funds without a verdict.</li>
            </ul>
            <h3>What stays sealed</h3>
            <ul>
              <li><EyeOff size={13} style={{ verticalAlign: '-2px' }} /> The escrowed amount, each vote, each confidence, the weighted tally, every payout.</li>
            </ul>
            <div className={styles.warn}>
              <strong>Honest privacy note</strong>
              Wrapping exactly the payroll amount right before funding can leak it through
              the public wrap transaction. The production pattern is a pre-shielded
              treasury balance — this testnet demo makes that boundary explicit.
            </div>
            <h3>Live deployment</h3>
            <dl className={styles.addrList}>
              <div><dt>Payroll</dt><dd><a href={payrollAddressUrl(BNB_PAYROLL.payroll)} target="_blank" rel="noreferrer">{shortHex(BNB_PAYROLL.payroll, 10, 8)}</a></dd></div>
              <div><dt>Registry</dt><dd><a href={payrollAddressUrl(BNB_PAYROLL.registry)} target="_blank" rel="noreferrer">{shortHex(BNB_PAYROLL.registry, 10, 8)}</a></dd></div>
              <div><dt>cUSDC</dt><dd><a href={payrollAddressUrl(BNB_PAYROLL.confidentialToken)} target="_blank" rel="noreferrer">{shortHex(BNB_PAYROLL.confidentialToken, 10, 8)}</a></dd></div>
            </dl>
          </aside>
        </div>
      </section>
    </>
  );
}
