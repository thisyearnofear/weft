import { threshold } from './examples';
import styles from './proof.module.css';

/** Stitch ruler 0–2×threshold with the threshold notch and drawn score segments. */
export function ConfidenceRule({ scores, simulation = false, className }: { scores: readonly [number, number]; simulation?: boolean; className?: string }) {
  const sum = scores[0] + scores[1];
  const total = threshold * 2;
  return (
    <div className={`${styles.rule} ${className ?? ''}`} aria-label={`Yes confidence ${scores[0]} plus ${scores[1]} totals ${sum} of ${total}; threshold ${threshold}`}>
      <div className={styles.ruleTrack}>
        <div className={styles.ruleFill}>
          <span className={styles.ruleSeg1} style={{ width: `${(scores[0] / total) * 100}%` }} />
          <span className={styles.ruleSeg2} style={{ left: `${(scores[0] / total) * 100}%`, width: `${(scores[1] / total) * 100}%` }} />
        </div>
        <span className={styles.ruleNotch} />
        <span className={styles.ruleTick} style={{ left: '50%' }}>{threshold}</span>
      </div>
      <p className={styles.ruleMath} aria-live={simulation ? 'polite' : undefined}>
        <b>{scores[0]} + {scores[1]} = {sum}</b>{' '}
        {simulation && <span>{sum >= threshold ? 'Would pay' : 'Would refund'}</span>}
      </p>
    </div>
  );
}
