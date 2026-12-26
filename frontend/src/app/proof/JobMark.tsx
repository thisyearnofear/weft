'use client';

import styles from './proof.module.css';

/**
 * Engraved deliverable illustrations for the work tickets — a checkout basket,
 * a tracked parcel and a gift card. Original black/cobalt line art, same ink as
 * the reviewer portraits.
 */
export function JobMark({ job }: { job: 'A' | 'B' | 'C' }) {
  return (
    <svg viewBox="0 0 76 60" className={styles.jobMark} aria-hidden="true">
      {job === 'A' && (
        <g stroke="#181c23" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* basket body with woven sides */}
          <path d="M16 26 L60 26 L54 52 L22 52 Z" fill="#efe7d3" />
          <path d="M18 33 L58 33 M19.5 40 L56.5 40 M21 47 L55 47" strokeWidth="0.9" opacity="0.55" />
          {/* handle */}
          <path d="M28 26 L34 12 M48 26 L42 12" stroke="#1e3fae" strokeWidth="1.6" />
          <circle cx="38" cy="11" r="1.6" fill="#1e3fae" stroke="none" />
          {/* goods peeking out: box + bottle */}
          <path d="M30 26 L30 17 L41 17 L41 26" fill="#f6f3eb" />
          <path d="M30 21.5 h11" strokeWidth="0.8" opacity="0.6" />
          <path d="M47 26 L47 15 M51 26 L51 15 M47 15 q2 -3 4 0" />
          <path d="M46 15 h6" strokeWidth="0.8" />
          {/* price tag hanging off the rim */}
          <path d="M60 26 l8 3 -3 8 -8 -3 Z" fill="#efe7d3" />
          <circle cx="62" cy="29.5" r="1" fill="#181c23" stroke="none" />
          {/* stitch underlay */}
          <path d="M14 56 q24 -5 48 0" stroke="#1e3fae" strokeWidth="1" strokeDasharray="3 3" />
        </g>
      )}
      {job === 'B' && (
        <g stroke="#181c23" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* parcel */}
          <path d="M22 20 L54 20 L54 46 L22 46 Z" fill="#efe7d3" />
          <path d="M22 20 L38 14 L54 20" fill="#f6f3eb" />
          <path d="M38 14 L38 46 M22 33 H54" strokeWidth="0.9" opacity="0.6" />
          {/* string bow on top */}
          <path d="M38 14 q-7 -8 -11 -4 M38 14 q7 -8 11 -4" stroke="#c22f1e" strokeWidth="1.2" />
          {/* address label */}
          <rect x="40" y="36" width="11" height="7" fill="#f6f3eb" strokeWidth="1" />
          <line x1="42" y1="38.5" x2="49" y2="38.5" strokeWidth="0.8" />
          <line x1="42" y1="41" x2="47" y2="41" strokeWidth="0.8" />
          {/* tracking trail: dashed route with waypoints + pin */}
          <path d="M8 54 q10 -8 16 -2 t18 -6 t22 -2" stroke="#1e3fae" strokeWidth="1.1" strokeDasharray="3 3" />
          <circle cx="24" cy="52" r="1.7" fill="#1e3fae" stroke="none" />
          <circle cx="42" cy="44" r="1.7" fill="#1e3fae" stroke="none" />
          <path d="M64 42 a4.6 4.6 0 1 1 9.2 0 c0 3.4 -4.6 7 -4.6 7 s-4.6 -3.6 -4.6 -7 Z" fill="#1e3fae" stroke="#181c23" strokeWidth="1" />
          <circle cx="68.6" cy="42.4" r="1.5" fill="#f6f3eb" stroke="none" />
        </g>
      )}
      {job === 'C' && (
        <g stroke="#181c23" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* gift card */}
          <rect x="14" y="18" width="48" height="30" rx="3" fill="#efe7d3" transform="rotate(-4 38 33)" />
          <path d="M16.5 27.5 l46.5 -3.2" strokeWidth="0.9" opacity="0.55" transform="rotate(-4 38 33)" />
          <path d="M17.5 40 l46.5 -3.2" strokeWidth="0.9" opacity="0.55" transform="rotate(-4 38 33)" />
          {/* ribbon cross + bow */}
          <path d="M36.4 16.2 l2.8 30.4 M15.2 31.4 l47.6 -3.4" stroke="#c22f1e" strokeWidth="1.6" transform="rotate(-4 38 33)" />
          <path d="M37 14 q-6 -7 -10 -3 q5 5 10 3 q6 -7 10 -3 q-5 5 -10 3" fill="#f6f3eb" stroke="#c22f1e" strokeWidth="1.2" transform="rotate(-4 38 33)" />
          {/* denomination stamp */}
          <path d="M50 40 q8 -6 14 -3" stroke="#1e3fae" strokeWidth="1.1" strokeDasharray="3 3" />
        </g>
      )}
    </svg>
  );
}
