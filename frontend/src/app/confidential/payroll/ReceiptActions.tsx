'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bookmark, BookmarkCheck, Link2, Share2 } from 'lucide-react';
import { drawPoster, drawWeave, type PublicWeave } from './weave';
import { shortHex } from '@/lib/bnbPayroll';
import { EXAMPLE_HASH } from './ReceiptReplay';
import styles from './atelier.module.css';

const STORE_KEY = 'weft:payroll:saved:v1';
const MAX_SAVED = 24;
const HASH_RE = /^0x[0-9a-fA-F]{64}$/;
const NOTIFY = 'weft:payroll:saved-changed';
/** Canonical origin for shared links — never localhost or a preview URL. */
const PUBLIC_ORIGIN = 'https://weft.persidian.com';

function readSaved(): string[] {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((e) => (typeof e === 'string' ? e : (e as { hash?: unknown })?.hash))
      .filter((h): h is string => typeof h === 'string' && HASH_RE.test(h))
      .slice(0, MAX_SAVED);
  } catch {
    return [];
  }
}

/** Returns true when the list was persisted; false when storage is denied. */
function writeSaved(list: string[]) {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, MAX_SAVED)));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(NOTIFY));
  return true;
}

export function useSavedReceipts() {
  const [list, setList] = useState<string[]>([]);
  useEffect(() => {
    const refresh = () => setList(readSaved());
    refresh();
    window.addEventListener(NOTIFY, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(NOTIFY, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  return list;
}

function receiptUrl(hash: string) {
  return new URL(`/confidential/payroll/${hash.toLowerCase()}`, PUBLIC_ORIGIN).href;
}

/** Short phase labels for the poster headline — never long status strings. */
const POSTER_LABEL: Record<string, string> = {
  released: 'Payout released',
  refunded: 'Escrow returned',
  verified: 'Work verified',
  rejected: 'Work rejected',
  'awaiting-proof': 'Proof pending',
  'voting-open': 'Voting open',
  funded: 'Escrow funded',
  'awaiting-funding': 'Awaiting funding',
};

/** Save / share / restart row shown on a live receipt. */
export function ReceiptActions({ hash, ballots, phase, resultConfirmed }: PublicWeave) {
  const savedList = useSavedReceipts();
  const saved = savedList.some((h) => h.toLowerCase() === hash.toLowerCase());
  const dlgRef = useRef<HTMLDialogElement>(null);
  const posterRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState('');
  const [saveNote, setSaveNote] = useState('');
  const [canShare, setCanShare] = useState(false);
  const url = receiptUrl(hash);
  const phaseLabel = POSTER_LABEL[phase] ?? 'Sealed payroll';

  // repaint the poster whenever the public inputs change while it exists —
  // only on input change or dialog open, never on a timer
  useEffect(() => {
    const c = posterRef.current;
    if (c) drawPoster(c, { hash, ballots, phase, resultConfirmed, phaseLabel, url });
  }, [hash, ballots, phase, resultConfirmed, phaseLabel, url]);

  const toggleSave = () => {
    if (saved) {
      const next = savedList.filter((h) => h.toLowerCase() !== hash.toLowerCase());
      setSaveNote(writeSaved(next) ? 'Removed.' : 'Storage is blocked — the receipt could not be removed.');
      return;
    }
    if (savedList.length >= MAX_SAVED) {
      setSaveNote(`Saved list is full (${MAX_SAVED}). Remove one below before saving another.`);
      return;
    }
    const next = [hash.toLowerCase(), ...savedList];
    setSaveNote(writeSaved(next) ? 'Saved on this device.' : 'Storage is blocked — the receipt was not saved.');
  };

  const openShare = () => {
    setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
    setStatus('');
    dlgRef.current?.showModal();
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Link copied.');
    } catch {
      setStatus('Copy failed — select the link above to copy it manually.');
    }
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ title: 'Weft sealed payroll receipt', url });
      setStatus('Shared.');
    } catch (err) {
      if ((err as DOMException)?.name !== 'AbortError') setStatus('Share failed — copy the link instead.');
    }
  };

  const downloadPoster = () => {
    const c = posterRef.current;
    if (!c) return;
    c.toBlob((blob) => {
      if (!blob) { setStatus('Poster render failed.'); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `weft-receipt-${shortHex(hash, 8, 6)}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
      setStatus('Poster downloaded.');
    }, 'image/png');
  };

  return (
    <div className={styles.actions}>
      <button
        type="button"
        className={styles.ctaGhost}
        aria-pressed={saved}
        onClick={toggleSave}
      >
        {saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
        {saved ? 'Saved on this device' : 'Save on this device'}
      </button>
      <button type="button" className={styles.ctaGhost} onClick={openShare}>
        <Share2 size={15} /> Share receipt
      </button>
      <Link href="/confidential/payroll#create" className={styles.linkbtn}>
        Start another
      </Link>
      {saveNote && <span className={styles.hint} role="status">{saveNote}</span>}

      <dialog ref={dlgRef} aria-labelledby="share-title">
        <div className={styles.dlg}>
          <h3 id="share-title">Share this receipt</h3>
          <canvas ref={posterRef} width="1200" height="630" />
          <p className={styles.shareUrl}>{url}</p>
          <p className={styles.fine}>
            The poster includes the public milestone ID, status and submission
            count. Anyone with the ID or link can look up wallet addresses,
            split percentages and evidence hashes. No local notes or decrypted
            amounts are included.
          </p>
          <div className={styles.dlgActions}>
            <button type="button" className={styles.dlgClose} onClick={copyLink}>
              <Link2 size={14} style={{ verticalAlign: '-2px' }} /> Copy link
            </button>
            {canShare && (
              <button type="button" className={styles.dlgClose} onClick={nativeShare}>
                Share…
              </button>
            )}
            <button type="button" className={styles.dlgClose} onClick={downloadPoster}>
              Download poster (PNG)
            </button>
            <form method="dialog"><button className={styles.dlgClose}>Close</button></form>
          </div>
          {status && <p className={styles.fine} role="status">{status}</p>}
        </div>
      </dialog>
    </div>
  );
}

/** Miniature motif for the saved register. Identity only — never a verdict. */
function SavedThumb({ hash }: { hash: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = 400; c.height = 264;
    drawWeave(c, { hash, ballots: 0, phase: 'funded' });
  }, [hash]);
  return <canvas ref={ref} aria-hidden="true" />;
}

/** The saved register on the entry page. */
export function SavedReceipts() {
  const list = useSavedReceipts();
  const [removeError, setRemoveError] = useState('');
  return (
    <section className={styles.saved} id="saved" aria-label="Saved receipts">
      <div className={styles.traceHead}>
        <h2>Saved receipts</h2>
        <span className={styles.tag}>Only on this device</span>
        {/* hard link: leaving the COOP/COEP payroll document */}
        {list.length > 0 && <a className={styles.primaryLink} href="/portfolio">Build a portfolio</a>}
      </div>
      {removeError && <p role="alert">{removeError}</p>}
      {list.length === 0 ? (
        <div className={styles.savedEmpty}>
          <Bookmark size={17} />
          <span>Nothing saved yet. Receipts you save stay in this browser — no account, no sync.</span>
          <Link className={styles.ctaGhost} href={`/confidential/payroll/${EXAMPLE_HASH}`}>
            Inspect the recorded example
          </Link>
        </div>
      ) : (
        <div className={styles.savedGrid}>
          {list.map((hash) => (
            <div key={hash} className={styles.savedCard}>
              <Link href={`/confidential/payroll/${hash}`} aria-label={`Open receipt ${shortHex(hash)}`}>
                <SavedThumb hash={hash} />
              </Link>
              <div className={styles.savedMeta}>
                <Link href={`/confidential/payroll/${hash}`}>{shortHex(hash, 10, 8)}</Link>
                <button
                  type="button"
                  className={styles.inspectBtn}
                  onClick={() => {
                    setRemoveError(
                      writeSaved(readSaved().filter((h) => h.toLowerCase() !== hash.toLowerCase()))
                        ? ''
                        : 'Storage is blocked. Could not remove this receipt.',
                    );
                  }}
                  aria-label={`Remove saved receipt ${shortHex(hash)}`}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
