'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useReadContracts } from 'wagmi';
import type { Abi, Hex } from 'viem';
import { RefreshCw, Link2 } from 'lucide-react';
import {
  BNB_PAYROLL, BNB_TESTNET_CHAIN_ID, WeftSealedPayrollAbi,
  normalizePayrollCore, payrollAddressUrl, shortHex, type PayrollCore,
} from '@/lib/bnbPayroll';
import { drawWeave } from '../confidential/payroll/weave';
import { useSavedReceipts } from '../confidential/payroll/ReceiptActions';
import { EXAMPLE_HASH } from '../confidential/payroll/ReceiptReplay';
import { LIMIT, REFUND_EXAMPLE, portfolioPath } from './selection';
import { StitchProgress } from '@/components/StitchProgress';
import styles from './portfolio.module.css';
import jr from '../confidential/payroll/journey.module.css';

const ID_RE = /^0x[0-9a-fA-F]{64}$/;

/** Status strictly from the core flags — 'In progress' when nothing settled. */
function folioStatus(core: PayrollCore): { label: string; phase: string } {
  if (core.released) return { label: 'Released', phase: 'released' };
  if (core.refunded) return { label: 'Refunded', phase: 'refunded' };
  if (core.resultConfirmed) return core.resultVerified
    ? { label: 'Verified', phase: 'verified' }
    : { label: 'Rejected', phase: 'rejected' };
  if (core.finalized) return { label: 'Awaiting proof', phase: 'awaiting-proof' };
  return { label: 'In progress', phase: 'in-progress' };
}

/** One folio of the quilt: a strip of the same woven language. */
function Folio({ hash, core, ord, wide }: { hash: Hex; core: PayrollCore; ord: number; wide: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const st = folioStatus(core);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = wide ? 1400 : 840; c.height = 560;
    drawWeave(c, { hash, ballots: core.verifierCount, phase: st.phase, resultConfirmed: core.resultConfirmed });
  }, [hash, core.verifierCount, core.resultConfirmed, st.phase, wide]);
  return (
    // hard navigation: the receipt route runs under different COOP/COEP headers
    <a className={styles.folio} href={`/confidential/payroll/${hash}`}>
      <canvas ref={ref} aria-hidden="true" />
      <span className={styles.folioMeta}>
        <span className={styles.folioOrd}>{String(ord).padStart(2, '0')}</span>
        <span className={styles.folioState}>{st.label}</span>
        <span className={styles.folioCount}>{core.verifierCount} ballot{core.verifierCount === 1 ? '' : 's'}</span>
        <span className={styles.folioHash}>{shortHex(hash, 8, 6)}</span>
      </span>
    </a>
  );
}

/** Tiny identity motif for a picker row — no verdict implied. */
function PickThumb({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = 96; c.height = 64;
    drawWeave(c, { hash: id, ballots: 0, phase: 'funded' });
  }, [id]);
  return <canvas ref={ref} className={styles.pickThumb} aria-hidden="true" />;
}

/** Chooser: pick public IDs for a shareable strip. Two steps — pick, then review. */
function Chooser({ initial = [], onReview }: { initial?: string[]; onReview?: (next: string[]) => void }) {
  const router = useRouter();
  const saved = useSavedReceipts();
  const [picked, setPicked] = useState<string[]>(initial.map((i) => i.toLowerCase()));
  const [paste, setPaste] = useState('');
  const [pasteError, setPasteError] = useState('');
  const [step, setStep] = useState(1);
  const headRef = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(false);
  const reviewBtn = useRef<HTMLButtonElement>(null);
  const backBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    headRef.current?.focus();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [step]);

  const removePicked = (id: string) => {
    const idx = picked.indexOf(id);
    setPicked((p) => p.filter((x) => x !== id));
    // keep focus somewhere predictable after a removal
    requestAnimationFrame(() => {
      const list = document.getElementById('pick-review');
      const next = list?.querySelector<HTMLButtonElement>(`li:nth-child(${Math.max(1, idx)}) button`);
      (next ?? backBtn.current)?.focus();
    });
  };

  const candidates = useMemo(() => {
    const seen = new Set<string>();
    const out: { id: string; note: string }[] = [];
    for (const [id, note] of [[EXAMPLE_HASH, 'Example · payout'], [REFUND_EXAMPLE, 'Example · refund']] as const) {
      const lc = id.toLowerCase();
      if (!seen.has(lc)) { seen.add(lc); out.push({ id: lc, note }); }
    }
    for (const id of saved) {
      const lc = id.toLowerCase();
      if (ID_RE.test(lc) && !seen.has(lc)) { seen.add(lc); out.push({ id: lc, note: 'Saved on this device' }); }
    }
    for (const id of picked) {
      if (!seen.has(id)) { seen.add(id); out.push({ id, note: 'Added ID' }); }
    }
    return out;
  }, [picked, saved]);

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= LIMIT ? p : [...p, id]));

  const addPasted = () => {
    const v = paste.trim().toLowerCase();
    if (!ID_RE.test(v)) { setPasteError('That is not a milestone ID — expected 0x followed by 64 hex characters.'); return; }
    if (picked.includes(v)) { setPasteError('Already in the selection.'); return; }
    if (picked.length >= LIMIT) { setPasteError(`A portfolio holds at most ${LIMIT} receipts.`); return; }
    setPicked((p) => [...p, v]);
    setPaste(''); setPasteError('');
  };

  const review = () => {
    if (!picked.length) return;
    if (onReview) onReview(picked);
    else router.push(portfolioPath(picked));
  };

  const full = picked.length >= LIMIT;
  return (
    <div className={jr.stage}>
      <div className={jr.progressWrap}><StitchProgress step={step} total={2} /></div>

      {step === 1 && (
        <div className={styles.page} style={{ maxWidth: 'none', padding: 0 }}>
          <p className={jr.kicker}>Woven portfolio · BSC testnet</p>
          <h1 className={jr.heading} tabIndex={-1} ref={headRef}>Pick the <em>receipts</em></h1>
          <p className={styles.lede}>
            Choose up to {LIMIT} receipts for one builder. You’ll review the IDs
            before opening a link.
          </p>
          <ul className={styles.pickList}>
            {candidates.map((c) => {
              const on = picked.includes(c.id);
              return (
                <li key={c.id}>
                  <label className={styles.pickRow}>
                    <input type="checkbox" checked={on} disabled={!on && full} onChange={() => toggle(c.id)} />
                    <PickThumb id={c.id} />
                    <span className={styles.pickText}>
                      <span className={styles.pickId}>{shortHex(c.id, 10, 8)}</span>
                      <span className={styles.pickNote}>{c.note}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <form className={styles.pasteRow} onSubmit={(e) => { e.preventDefault(); addPasted(); }}>
            <input
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              placeholder="Paste a milestone ID 0x…"
              spellCheck={false}
              className={styles.pasteInput}
              aria-label="Paste a milestone ID"
            />
            <button type="submit" className={styles.ghostBtn}>Add</button>
          </form>
          {pasteError && <p role="alert" className={styles.error}>{pasteError}</p>}
          <div className={jr.navRow}>
            <button type="button" className={jr.next} onClick={() => setStep(2)} disabled={!picked.length}>
              Review selection{picked.length ? ` (${picked.length})` : ''}
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className={styles.page} style={{ maxWidth: 'none', padding: 0 }}>
          <p className={jr.kicker}>Woven portfolio · BSC testnet</p>
          <h1 className={jr.heading} tabIndex={-1} ref={headRef}>Review the <em>selection</em></h1>
          <ul className={styles.reviewIds} id="pick-review">
            {picked.map((id) => (
              <li key={id}>
                <span className={styles.fullId}>{id}</span>
                <button type="button" className={styles.inlineBtn} onClick={() => removePicked(id)}>Remove</button>
              </li>
            ))}
          </ul>
          {picked.length === 0 && <p className={styles.fine}>No receipts selected.</p>}
          <p className={styles.fine}>
            Opening builds a link from the selected public IDs. Anyone with it
            can see the wallets, splits and evidence hashes — local notes and
            decrypted amounts are never included.
          </p>
          <div className={jr.navRow}>
            <button type="button" className={jr.back} ref={backBtn} onClick={() => setStep(1)}>Back</button>
            <button type="button" className={jr.next} ref={reviewBtn} onClick={review} disabled={!picked.length}>
              Open portfolio
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Reader: a quilt of explicitly selected public receipts. */
export function Portfolio({ ids }: { ids?: Hex[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [shareNote, setShareNote] = useState('');
  const [shareUrl, setShareUrl] = useState('');

  const contracts = useMemo(
    () => (ids ?? []).map((hash) => ({
      chainId: BNB_TESTNET_CHAIN_ID,
      address: BNB_PAYROLL.payroll,
      abi: WeftSealedPayrollAbi as Abi,
      functionName: 'getMilestoneCore',
      args: [hash] as const,
    })),
    [ids],
  );
  const query = useReadContracts({ contracts, query: {
    enabled: Boolean(ids?.length) && !editing,
    refetchInterval: ({ state }) => state.data?.some((r) => {
      const core = r.status === 'success' ? normalizePayrollCore(r.result) : null;
      return core && !core.released && !core.refunded;
    }) ? 30_000 : false,
  } });
  const cores = useMemo(
    () => (query.data ?? []).map((r) => (r.status === 'success' ? normalizePayrollCore(r.result) : null)),
    [query.data],
  );

  const edit = (next: string[]) => {
    if (ids && portfolioPath(next) === portfolioPath(ids)) setEditing(false);
    else router.push(portfolioPath(next));
  };

  if (!ids?.length || editing) {
    return <Chooser initial={ids ?? []} onReview={edit} />;
  }

  const failed = query.isError || query.data?.some((r) => r.status !== 'success');
  if (query.isPending && !query.isPaused) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Reading the receipts…</h1>
        <p className={styles.lede}>{ids.length} public milestone{ids.length === 1 ? '' : 's'} on BSC testnet.</p>
      </div>
    );
  }

  if (failed || !query.data || cores.length !== ids.length || cores.some((c) => !c)) {
    const missing = !failed && cores.some((c) => !c);
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>
          {missing ? 'One of these receipts does not exist onchain.' : 'The chain read failed.'}
        </h1>
        <p className={styles.lede}>
          {missing
            ? 'Every ID in a portfolio must be a real sealed-payroll milestone. Check the link or edit the selection.'
            : 'Could not reach BSC testnet just now — you may be offline. Nothing was assumed.'}
        </p>
        <div className={styles.rowBtns}>
          <button type="button" className={styles.solidBtn} onClick={() => void query.refetch()}>
            <RefreshCw size={13} /> Retry
          </button>
          <button type="button" className={styles.ghostBtn} onClick={() => setEditing(true)}>Edit selection</button>
        </div>
      </div>
    );
  }

  const typed = cores as PayrollCore[];
  const builders = new Set(typed.map((c) => c.builder.toLowerCase()));
  if (builders.size > 1) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>These receipts name different builders.</h1>
        <p className={styles.lede}>
          A woven portfolio is one builder&apos;s strip — mixing wallets would be
          misleading, so this selection is not shown. Edit it to keep one builder.
        </p>
        <button type="button" className={styles.ghostBtn} onClick={() => setEditing(true)}>Edit selection</button>
      </div>
    );
  }

  const builder = typed[0].builder;
  const copyLink = async () => {
    const url = new URL(portfolioPath(ids), window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setShareNote('Link copied.');
      setShareUrl('');
    } catch {
      setShareUrl(url);
      setShareNote('Clipboard is blocked — copy the link below.');
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.headRow}>
        <div>
          <div className={styles.kicker}>Woven portfolio · BSC testnet</div>
          <h1 className={styles.title}>{ids.length} public receipt{ids.length === 1 ? '' : 's'}</h1>
          <p className={styles.lede}>
            One builder onchain:{' '}
            <a className={styles.addr} href={payrollAddressUrl(builder)} target="_blank" rel="noreferrer">
              {shortHex(builder, 10, 8)} ↗
            </a>
          </p>
        </div>
        <div className={styles.headBtns}>
          <button type="button" className={styles.ghostLink} onClick={() => setEditing(true)}>Edit selection</button>
        </div>
      </div>

      <div className={styles.quilt} role="group" aria-label="Selected receipts">
        {ids.map((h, i) => (
          <Folio key={h} hash={h} core={typed[i]} ord={i + 1} wide={ids.length === 1} />
        ))}
      </div>

      <div className={styles.shareBox}>
        <p className={styles.fine}>
          This link contains only the selected IDs. They connect public wallets,
          splits, evidence hashes and ciphertext handles. Local notes, decrypted
          amounts and ballot choices are not included.
        </p>
        <div className={styles.shareRow}>
          <button type="button" className={styles.solidBtn} onClick={() => void copyLink()}>
            <Link2 size={13} /> Copy portfolio link
          </button>
          {shareNote && <p className={styles.fine} role="status">{shareNote}</p>}
        </div>
        {shareUrl && <p className={styles.urlLine}>{shareUrl}</p>}
      </div>
    </div>
  );
}
