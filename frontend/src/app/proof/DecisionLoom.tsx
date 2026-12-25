'use client';

import { useState } from 'react';
import styles from './proof.module.css';

const CAPTIONS = [
  'Three reviewers seal their votes and scores.',
  'Only yes votes add points to the private tally.',
  'The verdict is public. Each vote stays private.',
] as const;

const STEPS = ['Sealed votes', 'Private tally', 'Public verdict'] as const;

/**
 * The decision loom — an original cutaway of a mechanical loom. Three sealed
 * envelopes feed threads into the machine; a shuttle weaves the tally and the
 * flywheel turns it; a stamped slip comes out showing only the verdict.
 */
export function DecisionLoom() {
  const [step, setStep] = useState(0);
  return (
    <figure className={styles.loom} data-step={step}>
      <svg viewBox="0 0 560 218" className={styles.loomSvg} role="img" aria-label="A mechanical loom weaving three sealed envelopes into a stamped receipt" preserveAspectRatio="xMidYMid meet">
        <defs>
          <pattern id="dl-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" stroke="#181c23" strokeWidth="0.6" opacity="0.35" />
          </pattern>
          <pattern id="dl-warp" width="6" height="8" patternUnits="userSpaceOnUse">
            <rect width="6" height="8" fill="#1e3fae" />
            <rect x="0" width="2" height="8" fill="#f6f3eb" opacity="0.85" />
            <rect x="4" width="1" height="8" fill="#c22f1e" opacity="0.8" />
          </pattern>
        </defs>

        {/* hatched ground shadow */}
        <g className={styles.lShadow}>
          <ellipse cx="330" cy="204" rx="185" ry="9" fill="url(#dl-hatch)" />
          <ellipse cx="62" cy="198" rx="58" ry="6" fill="url(#dl-hatch)" />
        </g>

        {/* ---- three sealed envelopes (outer g carries position, inner animates) ---- */}
        <g className={styles.lEnvelopes}>
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(20, ${26 + i * 52})`}>
              <g className={styles.lEnvelope}>
                <rect x="0" y="0" width="72" height="42" rx="1.5" fill="#efe7d3" stroke="#181c23" strokeWidth="1.4" />
                <path d="M0 0 L36 20 L72 0" fill="none" stroke="#181c23" strokeWidth="1.1" />
                <path d="M0 42 L26 24 M72 42 L46 24" fill="none" stroke="#181c23" strokeWidth="0.8" opacity="0.6" />
                <circle cx="36" cy="24" r="7.5" fill="#c22f1e" stroke="#8f1f14" strokeWidth="1" />
                {/* line-art padlock on the wax seal */}
                <path d="M33.8 23.4 v-1.9 a2.2 2.2 0 0 1 4.4 0 v1.9" fill="none" stroke="#f6f3eb" strokeWidth="1.15" strokeLinecap="round" />
                <rect x="32.8" y="23.4" width="6.4" height="5" rx="0.9" fill="none" stroke="#f6f3eb" strokeWidth="1.15" />
              </g>
            </g>
          ))}
        </g>

        {/* threads running to the loom, aligned to envelope centres */}
        <g className={styles.lThreads} fill="none" stroke="#c22f1e" strokeWidth="1.1" strokeDasharray="4 3">
          <path d="M94 47 C150 47 180 60 226 78" />
          <path d="M94 99 C150 99 178 98 226 98" />
          <path d="M94 151 C150 151 180 136 226 118" />
        </g>

        {/* ---- the loom body (3/4 cutaway, deep side panels) ---- */}
        <g className={styles.lBody}>
          {/* dark offset side panel behind the frame */}
          <path d="M228 88 L216 98 L216 194 L228 196 Z" fill="#10141c" />
          <path d="M404 88 L416 98 L414 192 L404 196 Z" fill="#10141c" opacity="0.85" />
          {/* chunky cobalt legs + frame with ink outlines */}
          <path d="M236 196 L252 96 L266 96 L254 196 Z" fill="#1e3fae" stroke="#181c23" strokeWidth="1.4" />
          <path d="M396 196 L378 96 L364 96 L382 196 Z" fill="#1e3fae" stroke="#181c23" strokeWidth="1.4" />
          <rect x="226" y="86" width="180" height="12" fill="#1e3fae" stroke="#181c23" strokeWidth="1.4" />
          <rect x="226" y="148" width="180" height="10" fill="#1e3fae" stroke="#181c23" strokeWidth="1.4" />
          <line x1="228" y1="89" x2="404" y2="89" stroke="#f6f3eb" strokeWidth="1.1" opacity="0.55" />
          <line x1="228" y1="151" x2="404" y2="151" stroke="#f6f3eb" strokeWidth="0.9" opacity="0.45" />
          {/* bolt heads at the joints */}
          {[232, 400].map((x) => [91, 153].map((y) => (
            <g key={`${x}-${y}`}>
              <circle cx={x} cy={y} r="2.6" fill="#2b3240" stroke="#181c23" strokeWidth="0.8" />
              <circle cx={x - 0.7} cy={y - 0.7} r="0.8" fill="#f6f3eb" opacity="0.8" />
            </g>
          )))}
          {/* lifted suspension crossbar with a top edge plane */}
          <path d="M244 26 L402 26 L412 32 L254 32 Z" fill="#2b56c4" stroke="#181c23" strokeWidth="1" />
          <rect x="244" y="32" width="158" height="9" fill="#1e3fae" stroke="#181c23" strokeWidth="1.3" />
          <line x1="246" y1="34" x2="400" y2="34" stroke="#f6f3eb" strokeWidth="1" opacity="0.5" />
          {/* hangers from crossbar to spool rod */}
          <line x1="256" y1="41" x2="256" y2="52" stroke="#181c23" strokeWidth="1.4" />
          <line x1="390" y1="41" x2="390" y2="52" stroke="#181c23" strokeWidth="1.4" />
          {/* spool rod */}
          <rect x="240" y="52" width="152" height="6" fill="#2b3240" stroke="#181c23" strokeWidth="1" />
          {/* three staggered shaded spools with thread winding */}
          {[265, 312, 359].map((x, i) => (
            <g key={x} transform={`translate(${x}, ${50 + (i % 2) * 2})`}>
              <rect x="-9" y="0" width="18" height="14" rx="2" fill="#c9943f" stroke="#181c23" strokeWidth="1.1" />
              <ellipse cx="0" cy="1" rx="9" ry="2.6" fill="#e0b25e" stroke="#181c23" strokeWidth="1" />
              <rect x="-9" y="9" width="18" height="5" fill="#8a6420" opacity="0.55" />
              <g stroke="#c22f1e" strokeWidth="0.9" opacity="0.9">
                <line x1="-8" y1="4" x2="8" y2="4" />
                <line x1="-8" y1="6.5" x2="8" y2="6.5" />
                <line x1="-8" y1="9" x2="8" y2="9" />
              </g>
            </g>
          ))}
          {/* warp strands */}
          <g stroke="#f6f3eb" strokeWidth="0.8" opacity="0.9">
            {Array.from({ length: 17 }, (_, i) => (
              <line key={i} x1={248 + i * 8} y1="66" x2={246 + i * 8} y2="150" />
            ))}
          </g>
          <g stroke="#1e3fae" strokeWidth="0.8" opacity="0.7">
            {Array.from({ length: 17 }, (_, i) => (
              <line key={i} x1={250 + i * 8} y1="66" x2={248 + i * 8} y2="150" />
            ))}
          </g>
          {/* woven section below heddle */}
          <rect x="246" y="120" width="136" height="28" fill="url(#dl-warp)" stroke="#181c23" strokeWidth="1" />
          {/* tilted shuttle */}
          <g className={styles.lShuttle}>
            <g transform="rotate(-16 315 108)">
              <path d="M290 104 L340 104 L346 108 L340 112 L290 112 L284 108 Z" fill="#c9943f" stroke="#181c23" strokeWidth="1.2" />
              <circle cx="315" cy="108" r="3" fill="#f6f3eb" stroke="#181c23" strokeWidth="0.8" />
              <path d="M284 108 C268 112 258 118 252 126" fill="none" stroke="#c22f1e" strokeWidth="1" strokeDasharray="3 2" />
            </g>
          </g>
          {/* heddle bar */}
          <rect x="242" y="98" width="146" height="4" fill="#181c23" opacity="0.85" />
        </g>

        {/* ---- woven slip tethered under the frame, stamped with the verdict ---- */}
        <g className={styles.lReceipt}>
          {/* curved cobalt tether strip under the slip */}
          <path d="M398 152 C428 172 458 176 486 170" fill="none" stroke="#1e3fae" strokeWidth="5" opacity="0.85" />
          <path d="M398 152 C428 172 458 176 486 170" fill="none" stroke="#f6f3eb" strokeWidth="1" opacity="0.5" />
          {/* printed slip, angled like an engraving */}
          <g className={styles.lSlip} transform="rotate(-7 500 120)">
            <path d="M455 72 L544 72 L544 158
                     l-6.4 -4 l-6.4 4 l-6.4 -4 l-6.4 4 l-6.4 -4 l-6.4 4 l-6.4 -4 l-6.4 4 l-6.4 -4 l-6.4 4 l-6.4 -4 l-6.4 4 l-6.4 -4 l-6.4 4 Z"
                  fill="#efe7d3" stroke="#181c23" strokeWidth="1.3" />
            {/* folded serrated lower edge */}
            <line x1="457" y1="146" x2="542" y2="146" stroke="#181c23" strokeWidth="0.8" strokeDasharray="3 3" opacity="0.7" />
            {/* faux ink lines */}
            <g stroke="#181c23" strokeWidth="0.8" opacity="0.6">
              <line x1="462" y1="84" x2="530" y2="84" />
              <line x1="462" y1="92" x2="536" y2="92" />
              <line x1="462" y1="100" x2="522" y2="100" />
              <line x1="462" y1="108" x2="532" y2="108" />
              <line x1="462" y1="116" x2="514" y2="116" />
            </g>
            <line x1="462" y1="128" x2="536" y2="128" stroke="#181c23" strokeWidth="0.7" strokeDasharray="2 3" opacity="0.6" />
            {/* double-ring proof seal */}
            <g className={styles.lSeal}>
              <circle cx="515" cy="140" r="9.5" fill="none" stroke="#1e3fae" strokeWidth="1.8" />
              <circle cx="515" cy="140" r="6.5" fill="none" stroke="#1e3fae" strokeWidth="0.9" strokeDasharray="1.6 1.6" />
              <path d="M511.5 140 l2.2 2.6 l4 -4.6" fill="none" stroke="#1e3fae" strokeWidth="1.3" />
            </g>
          </g>
        </g>

        {/* ---- vermilion flywheel in front of the fabric ---- */}
        <g className={styles.lWheel}>
          <circle cx="424" cy="158" r="32" fill="#c22f1e" stroke="#181c23" strokeWidth="1.8" />
          <circle cx="424" cy="158" r="26" fill="none" stroke="#8f1f14" strokeWidth="1" opacity="0.7" />
          <circle cx="424" cy="158" r="21" fill="none" stroke="#f6f3eb" strokeWidth="1.4" />
          <g stroke="#f6f3eb" strokeWidth="2.2">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <line key={a} x1={424 + 7 * Math.cos((a * Math.PI) / 180)} y1={158 + 7 * Math.sin((a * Math.PI) / 180)} x2={424 + 21 * Math.cos((a * Math.PI) / 180)} y2={158 + 21 * Math.sin((a * Math.PI) / 180)} />
            ))}
          </g>
          <circle cx="424" cy="158" r="6" fill="#181c23" stroke="#f6f3eb" strokeWidth="1" />
          {/* crank handle */}
          <line x1="424" y1="158" x2="448" y2="140" stroke="#181c23" strokeWidth="2.4" />
          <circle cx="450" cy="138" r="4" fill="#2b3240" stroke="#181c23" strokeWidth="1.2" />
          {[0, 120, 240].map((a) => (
            <circle key={a} cx={424 + 27 * Math.cos((a * Math.PI) / 180)} cy={158 + 27 * Math.sin((a * Math.PI) / 180)} r="1.7" fill="#f6f3eb" />
          ))}
        </g>
      </svg>

      <figcaption>
        <div className={styles.loomBtns} role="group" aria-label="How the loom works">
          {STEPS.map((label, i) => (
            <button key={label} type="button" className={styles.loomBtn} aria-pressed={step === i} onClick={() => setStep(i)}>
              {label}
            </button>
          ))}
        </div>
        <p className={styles.loomCaption} aria-live="polite">{CAPTIONS[step]}</p>
      </figcaption>
    </figure>
  );
}
