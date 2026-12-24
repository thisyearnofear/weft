'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, EyeOff, LockKeyhole, Plus, ShieldCheck, Trash2, Vote, WalletCards } from 'lucide-react';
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
import styles from './page.module.css';

type SplitRow = { wallet: string; shareBps: string };

function useNowMilliseconds() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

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

export function CreatePayrollClient() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const ensureBsc = useEnsureBscTestnet();
  const tx = usePayrollTx();
  const [title, setTitle] = useState('Confidential agent payroll pilot');
  const [note, setNote] = useState('Evidence bundle: benchmark report, reviewer notes, and delivery commit.');
  const [builder, setBuilder] = useState('');
  const [deadlineMinutes, setDeadlineMinutes] = useState('6');
  const [rows, setRows] = useState<SplitRow[]>([
    { wallet: '', shareBps: '7000' },
    { wallet: '', shareBps: '3000' },
  ]);
  const [formError, setFormError] = useState<string | null>(null);
  const nowMilliseconds = useNowMilliseconds();

  const deadlinePreview = useMemo(() => {
    const minutes = Number(deadlineMinutes);
    if (!Number.isFinite(minutes) || minutes <= 0) return null;
    return new Date(nowMilliseconds + minutes * 60_000).toLocaleString();
  }, [deadlineMinutes, nowMilliseconds]);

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
      });
      router.push(`/confidential/payroll/${milestoneHash}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <div className={styles.eyebrow}><ShieldCheck size={15} /> Zama confidential onchain finance · BSC testnet</div>
          <h1>Sealed payroll for agent work.</h1>
          <p>
            Escrow cUSDC confidentially, let independent verifiers vote without seeing one another,
            then release the encrypted payout only after the final verdict is proven onchain.
          </p>
          <div className={styles.heroActions}>
            <a className={styles.secondaryLink} href={payrollAddressUrl(BNB_PAYROLL.payroll)} target="_blank" rel="noreferrer">
              Verified payroll contract <ArrowRight size={15} />
            </a>
            <Link className={styles.secondaryLink} href="/confidential">Legacy Sepolia vault</Link>
          </div>
        </div>
        <div className={styles.privacyCard} aria-label="Privacy boundary">
          <div className={styles.privacyRow}><EyeOff size={17} /><span>Encrypted forever</span><strong>ballots · confidence · tally · amounts</strong></div>
          <div className={styles.privacyRow}><Vote size={17} /><span>Public only after quorum</span><strong>one boolean verdict</strong></div>
          <div className={styles.privacyRow}><LockKeyhole size={17} /><span>Visible metadata</span><strong>addresses · deadline · split bps</strong></div>
        </div>
      </section>

      <section className={styles.grid}>
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <span className={styles.step}>01</span>
            <div>
              <h2>Create the work order</h2>
              <p>Public terms, private capital. The split table is public; amounts moving through it are ciphertexts.</p>
            </div>
          </div>

          <label className={styles.field}>
            <span>Work order title</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Agent evaluation milestone" />
          </label>

          <label className={styles.field}>
            <span>Evidence note (stored locally for the demo; only its hash goes onchain)</span>
            <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} />
          </label>

          <label className={styles.field}>
            <span>Builder / agent wallet</span>
            <input className="mono" value={builder} onChange={(event) => setBuilder(event.target.value)} placeholder="0x…" spellCheck={false} />
          </label>

          <label className={styles.field}>
            <span>Evidence deadline / voting opens in</span>
            <div className={styles.inlineInput}>
              <input inputMode="numeric" value={deadlineMinutes} onChange={(event) => setDeadlineMinutes(event.target.value)} />
              <span>minutes</span>
            </div>
            {deadlinePreview && <small>Voting opens at approximately {deadlinePreview}.</small>}
          </label>

          <div className={styles.splitHeader}>
            <div>
              <h3>Payout split table</h3>
              <p>Must total 10,000 bps across at most three recipients. Non-final recipients use encrypted <code>mulDiv</code>; the final recipient receives the encrypted remainder.</p>
            </div>
            <button type="button" className={styles.iconButton} onClick={() => setRows((current) => [...current, { wallet: '', shareBps: '' }])} disabled={rows.length >= 3}>
              <Plus size={15} /> Add
            </button>
          </div>

          <div className={styles.splits}>
            {rows.map((row, index) => (
              <div className={styles.splitRow} key={index}>
                <input
                  className="mono"
                  value={row.wallet}
                  onChange={(event) => updateRow(index, { wallet: event.target.value })}
                  placeholder="Recipient 0x…"
                  spellCheck={false}
                />
                <input
                  inputMode="numeric"
                  value={row.shareBps}
                  onChange={(event) => updateRow(index, { shareBps: event.target.value })}
                  placeholder="bps"
                  aria-label={`Recipient ${index + 1} share in basis points`}
                />
                <button
                  type="button"
                  className={styles.removeButton}
                  onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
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
              Creation transaction confirmed <ArrowRight size={14} />
            </a>
          )}

          <button type="button" className={styles.primaryButton} onClick={createMilestone} disabled={tx.isBusy || !isConnected}>
            <WalletCards size={17} />
            {txButtonLabel(tx.status, isConnected ? 'Create sealed payroll milestone' : 'Connect wallet to create')}
          </button>
        </div>

        <aside className={styles.sidePanel}>
          <div className={styles.sideBlock}>
            <span className={styles.step}>02</span>
            <h2>Judge-ready path</h2>
            <ol className={styles.demoList}>
              <li><CheckCircle2 size={15} /> Create public work-order terms</li>
              <li><CheckCircle2 size={15} /> Mint mock USDC, shield it, then fund encrypted escrow</li>
              <li><CheckCircle2 size={15} /> Grant selective ciphertext access to builder/verifiers</li>
              <li><CheckCircle2 size={15} /> After deadline, three verifiers submit encrypted ballots + confidence</li>
              <li><CheckCircle2 size={15} /> Relay the KMS proof, confirm one public boolean, release encrypted splits</li>
            </ol>
          </div>

          <div className={styles.sideBlock}>
            <h3>Live deployment</h3>
            <dl className={styles.addressList}>
              <div><dt>Payroll</dt><dd><a href={payrollAddressUrl(BNB_PAYROLL.payroll)} target="_blank" rel="noreferrer" className="mono">{shortHex(BNB_PAYROLL.payroll, 10, 8)}</a></dd></div>
              <div><dt>Registry</dt><dd><a href={payrollAddressUrl(BNB_PAYROLL.registry)} target="_blank" rel="noreferrer" className="mono">{shortHex(BNB_PAYROLL.registry, 10, 8)}</a></dd></div>
              <div><dt>cUSDC</dt><dd><a href={payrollAddressUrl(BNB_PAYROLL.confidentialToken)} target="_blank" rel="noreferrer" className="mono">{shortHex(BNB_PAYROLL.confidentialToken, 10, 8)}</a></dd></div>
            </dl>
          </div>

          <div className={styles.warningBox}>
            <strong>Honest privacy note</strong>
            <p>
              Wrapping exactly the payroll amount immediately before funding can leak that amount through the public wrap.
              The production pattern is a pre-shielded treasury balance; this demo makes that boundary explicit.
            </p>
          </div>
        </aside>
      </section>
    </div>
  );
}
