import styles from './StitchProgress.module.css';

/** Segmented stitched progress bar — shared by the lesson and the work-order journey. */
export function StitchProgress({ step, total }: { step: number; total: number }) {
  return (
    <div className={styles.progress} role="img" aria-label={`Step ${step} of ${total}`}>
      <span className={styles.progressLine} aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`${styles.seg} ${i < step ? styles.segOn : ''}`} />
        ))}
      </span>
      <span className={styles.progressText}>{step} / {total}</span>
    </div>
  );
}
