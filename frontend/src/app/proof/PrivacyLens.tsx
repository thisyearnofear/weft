'use client';

import styles from './proof.module.css';

export type View = 'Public' | 'Sponsor' | 'Recipient';
const VIEWS: View[] = ['Public', 'Sponsor', 'Recipient'];
const CAPTIONS: Record<View, string> = {
  Public: 'Anyone can see wallets, splits and the verdict.',
  Sponsor: 'Sponsors can read escrow and grant access.',
  Recipient: 'Your balance isn’t a single payment. Escrow needs a separate grant.',
};

function Row({ label, value, sealed }: { label: string; value: string; sealed: boolean }) {
  return (
    <div className={styles.lensRow}>
      <dt>{label}</dt>
      <dd className={styles.lensValue} key={sealed ? 'sealed' : value}>
        {sealed ? (
          <span className={styles.redacted}>
            <span className={styles.redactStrip} aria-hidden="true" /> Sealed
          </span>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

/**
 * Who-can-see-what lens over one deliberately fictional paid receipt. Values
 * change with the viewer; sealed fields are never present in the DOM, only
 * woven redaction strips. Controlled: the parent scene owns the view.
 */
export function PrivacyLens({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  return (
    <div className={styles.lens}>
      <div className={styles.lensBtns} role="group" aria-label="View as">
        {VIEWS.map((v) => (
          <button key={v} type="button" className={styles.lensBtn} aria-pressed={view === v} onClick={() => onChange(v)}>
            {v}
          </button>
        ))}
      </div>
      <p className={styles.lensFine}>Fictional receipt · No wallet access</p>
      <div className={styles.receipt}>
        <dl>
          <Row label="Decision" value="Paid" sealed={false} />
          <Row label="Split" value="70% / 30%" sealed={false} />
          <Row label="Escrow amount" value="800 demo tokens" sealed={view !== 'Sponsor'} />
          <Row label="Recipient’s balance" value="640 demo tokens" sealed={view !== 'Recipient'} />
          <Row label="Votes & confidence" value="sealed" sealed />
        </dl>
        <div className={styles.receiptFoot} aria-hidden="true">
          <span className={styles.sigLine} />
          <span className={styles.stamp}>VERIFIED</span>
        </div>
      </div>
      <p className={styles.lensCaption} aria-live="polite">{CAPTIONS[view]}</p>
    </div>
  );
}
