'use client';

import { useEffect, useRef, useState } from 'react';
import { keccak256 } from 'viem';
import { Download, FileCheck2, RefreshCw } from 'lucide-react';
import { collectPull, evidenceDigest, type PullEvidence } from '@/lib/payrollEvidence';
import styles from './atelier.module.css';

const EXAMPLE_URL = 'https://github.com/thisyearnofear/weft/pull/2';
const MAX_FILE = 256 * 1024;
const BYTES32 = /^0x[0-9a-fA-F]{64}$/;

const BAD_CONCLUSIONS = new Set(['failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure']);

/**
 * Explicit, wallet-free GitHub pull evidence. Fetches only on button press,
 * never on typing; aborts stale reads; clears the snapshot on edit/failure.
 * File/digest verification below works with or without a loaded snapshot —
 * it compares local bytes only.
 */
export function GitHubEvidence({ onChange }: { onChange: (m: PullEvidence | null) => void }) {
  const [url, setUrl] = useState('');
  const [snapshot, setSnapshot] = useState<PullEvidence | null>(null);
  const [digest, setDigest] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileDigest, setFileDigest] = useState('');
  const [expected, setExpected] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');
  const [mode, setMode] = useState<'pr' | 'compare'>('pr');
  const abortRef = useRef<AbortController | null>(null);
  const fileGen = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);

  // abort any in-flight read on unmount
  useEffect(() => () => abortRef.current?.abort(), []);

  const clearSnapshot = (notice = '') => {
    abortRef.current?.abort();
    fileGen.current++;
    if (fileInput.current) fileInput.current.value = '';
    setSnapshot(null); setDigest(''); setBusy(false);
    setFileName(''); setFileDigest(''); setVerifyMsg('');
    setError(notice);
    onChange(null);
  };

  const load = async () => {
    if (!url.trim() || busy) return;
    clearSnapshot();
    const ctl = new AbortController();
    abortRef.current = ctl;
    setBusy(true);
    try {
      const m = await collectPull(url, ctl.signal);
      if (ctl.signal.aborted) return;
      setSnapshot(m);
      setDigest(evidenceDigest(m));
      onChange(m);
    } catch (err) {
      if (!ctl.signal.aborted) {
        setError(err instanceof Error ? err.message : String(err));
        onChange(null);
      }
    } finally {
      if (!ctl.signal.aborted) setBusy(false);
    }
  };

  const download = () => {
    if (!snapshot) return;
    const blob = new Blob([JSON.stringify(snapshot)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `weft-github-pr-${snapshot.pull}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const pickFile = async (file: File | null) => {
    const gen = ++fileGen.current;
    setVerifyMsg('');
    setFileName(file?.name ?? ''); setFileDigest('');
    if (!file) return;
    if (file.size > MAX_FILE) { setVerifyMsg(`File is too large (${file.size} bytes, max ${MAX_FILE}).`); return; }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (gen !== fileGen.current) return; // a newer selection superseded this read
      setFileDigest(keccak256(bytes));
    } catch {
      if (gen === fileGen.current) setVerifyMsg('Could not read that file.');
    }
  };

  const compare = () => {
    setVerifyMsg('');
    const actual = fileDigest || digest;
    const target = expected.trim() || (fileDigest ? digest : '');
    const actualLabel = fileDigest ? 'Selected file' : 'Loaded snapshot';
    const targetLabel = expected.trim() ? 'Pasted digest' : 'Loaded snapshot';
    if (fileInput.current?.files?.length && !fileDigest) { setVerifyMsg('Wait for a valid manifest (up to 256 KiB) or clear the file.'); return; }
    if (!actual) { setVerifyMsg('Select a manifest file or load a pull request first.'); return; }
    if (!target) { setVerifyMsg('Paste an expected bytes32 digest, or load a snapshot to compare against.'); return; }
    if (!BYTES32.test(target)) { setVerifyMsg('Expected digest must be bytes32: 0x plus 64 hex characters.'); return; }
    setVerifyMsg(
      actual.toLowerCase() === target.toLowerCase()
        ? `${actualLabel} matches ${targetLabel}. The bytes match; this does not authenticate GitHub.`
        : `${actualLabel} does not match ${targetLabel}.`,
    );
  };

  const failedRuns = snapshot?.checks.filter((c) => c.conclusion && BAD_CONCLUSIONS.has(c.conclusion)) ?? [];

  return (
    <div className={styles.ghEvidence}>
      <div hidden={mode !== 'pr'} className={styles.ghBody}>
        <p className={styles.ghFine}>
          Loads a public pull request and its latest check-runs over the open
          GitHub API — no sign-in, nothing uploaded. A check-run snapshot is not
          proof that CI was required or that the work is good; statuses can
          change and legacy commit statuses are not included.
        </p>
        <div className={styles.ghRow}>
          <input
            className={styles.ghInput}
            value={url}
            onChange={(e) => { setUrl(e.target.value); clearSnapshot(); }}
            placeholder="https://github.com/owner/repo/pull/123"
            spellCheck={false}
            aria-label="Pull request URL"
          />
          <button type="button" className={styles.ghBtn} onClick={() => void load()} disabled={busy || !url.trim()}>
            {busy ? 'Reading…' : 'Load evidence'}
          </button>
          <button type="button" className={styles.ghBtn} onClick={() => { setUrl(EXAMPLE_URL); clearSnapshot(); }}>
            Use example
          </button>
        </div>
        <p className={styles.ghFine}>Example: a merged pull request with mixed check results — not a payroll transaction.</p>
        {error && <p role="alert" className={styles.ghError}>{error}</p>}
        <div className={styles.ghRow}>
          <button type="button" className={styles.ghBtn} onClick={() => setMode('compare')}>
            <FileCheck2 size={13} /> Compare a manifest
          </button>
        </div>

        {snapshot && (
          <div className={styles.ghCard}>
            <div className={styles.ghHead}>
              <b>{snapshot.repository}#{snapshot.pull}</b>
              <span className={snapshot.mergedAt ? styles.ghMerged : styles.ghOpen}>
                {snapshot.mergedAt ? 'merged' : 'open / unmerged'}
              </span>
            </div>
            <dl className={styles.ghMeta}>
              <div><dt>Head</dt><dd><a className="mono" href={`https://github.com/${snapshot.repository}/commit/${snapshot.head}`} target="_blank" rel="noreferrer">{snapshot.head}</a></dd></div>
              <div><dt>Base</dt><dd><a className="mono" href={`https://github.com/${snapshot.repository}/commit/${snapshot.base}`} target="_blank" rel="noreferrer">{snapshot.base}</a></dd></div>
              {snapshot.mergeCommit && (
                <div><dt>Merge commit</dt><dd><a className="mono" href={`https://github.com/${snapshot.repository}/commit/${snapshot.mergeCommit}`} target="_blank" rel="noreferrer">{snapshot.mergeCommit}</a></dd></div>
              )}
            </dl>
            <ul className={styles.ghChecks}>
              {snapshot.checks.length === 0 && <li className={styles.ghWarn}>No check-runs recorded on the head commit.</li>}
              {snapshot.checks.map((c) => (
                <li key={c.id} className={c.conclusion && BAD_CONCLUSIONS.has(c.conclusion) ? styles.ghBad : undefined}>
                  <span>{c.name}</span>
                  <span className="mono">{c.status}{c.conclusion ? ` · ${c.conclusion}` : ''}</span>
                </li>
              ))}
            </ul>
            {failedRuns.length > 0 && (
              <p className={styles.ghWarn}>{failedRuns.length} check{failedRuns.length === 1 ? '' : 's'} failed or were cancelled.</p>
            )}
            <p className={styles.ghDigest}>Manifest digest <span className="mono">{digest}</span></p>
            <div className={styles.ghRow}>
              <button type="button" className={styles.ghBtn} onClick={download}>
                <Download size={13} /> Download manifest
              </button>
              <button type="button" className={styles.ghBtn} onClick={() => void load()}>
                <RefreshCw size={13} /> Re-read
              </button>
              <button type="button" className={styles.ghBtn} onClick={() => clearSnapshot()}>
                Remove
              </button>
            </div>
          </div>
        )}

        </div>

        <div hidden={mode !== 'compare'} className={`${styles.ghBody} ${styles.ghVerify}`}>
          <p className={styles.ghFine}>
            Verify a manifest file you hold against the loaded snapshot or a
            pasted digest. Compares local bytes only — nothing is uploaded, and
            an older file still verifies after the live checks change.
          </p>
          <label className={styles.ghFile}>
            <FileCheck2 size={13} />
            <input type="file" accept="application/json" ref={fileInput} onChange={(e) => void pickFile(e.target.files?.[0] ?? null)} aria-label="Manifest file" />
            {fileName && <span className={styles.ghFileName}>{fileName}</span>}
            {fileName && (
              <button
                type="button"
                className={styles.ghBtn}
                onClick={() => { fileGen.current++; if (fileInput.current) fileInput.current.value = ''; setFileName(''); setFileDigest(''); setVerifyMsg(''); }}
              >
                Clear file
              </button>
            )}
          </label>
          <div className={styles.ghRow}>
            <input
              className={styles.ghInput}
              value={expected}
              onChange={(e) => { setExpected(e.target.value); setVerifyMsg(''); }}
              placeholder="0x… expected bytes32 digest"
              spellCheck={false}
              aria-label="Expected manifest digest"
            />
            <button type="button" className={styles.ghBtn} onClick={compare}>Compare</button>
          </div>
          {verifyMsg && <p className={styles.ghFine} role="status">{verifyMsg}</p>}
          <div className={styles.ghRow}>
            <button type="button" className={styles.ghBtn} onClick={() => setMode('pr')}>
              Return to pull request
            </button>
          </div>
        </div>
      </div>
  );
}
