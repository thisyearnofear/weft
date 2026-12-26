'use client';

import styles from './proof.module.css';

export type View = 'Public' | 'Sponsor' | 'Recipient';
const VIEWS: { value: View; label: string }[] = [
  { value: 'Public', label: 'Public' },
  { value: 'Sponsor', label: 'Client' },
  { value: 'Recipient', label: 'Recipient' },
];
const CAPTIONS: Record<View, string> = {
  Public: 'The public sees the split and verdict, not the amount. Try another view.',
  Sponsor: 'Clients see what they set aside, but not individual votes.',
  Recipient: 'Recipients see their own balance, not the job total unless granted access. Try another view.',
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
 * Who-can-see-what lens over one deliberately fictional paid receipt. Starts
 * with no viewer chosen so nothing is answered for the reader; after a choice
 * the values reveal or stay sealed in place. Sealed fields are never present
 * in the DOM, only woven redaction strips. Controlled: the scene owns the view.
 */
export function PrivacyLens({ view, onChange }: { view: View | null; onChange: (v: View) => void }) {
  return (
    <div className={styles.lens}>
      <div className={styles.lensBtns} role="group" aria-label="View the receipt as">
        {VIEWS.map(({ value, label }) => (
          <button key={value} type="button" className={styles.lensBtn} aria-pressed={view === value} onClick={() => onChange(value)}>
            {label}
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
      <p className={styles.lensCaption} aria-live="polite">
        {view ? CAPTIONS[view] : 'Pick a view — watch which lines open and which stay sealed.'}
      </p>
    </div>
  );
}
