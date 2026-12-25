'use client';

import { useCallback, useEffect, useRef } from 'react';
import { drawWeave, type PublicWeave } from './weave';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import styles from './atelier.module.css';

const ART_W = 1184;
const ART_H = 780;

export function weaveCanvas(canvas: HTMLCanvasElement, weave: PublicWeave) {
  canvas.width = ART_W;
  canvas.height = ART_H;
  drawWeave(canvas, weave);
}

/**
 * Weave — the identity of a public receipt. Rendered once per input change;
 * pointer tilt on fine pointers only; "Inspect weave" enlarges into a dialog.
 */
export function Weave({
  hash,
  ballots,
  phase,
  resultConfirmed,
  caption,
  tag,
  animate,
}: PublicWeave & { caption: string; tag?: string; animate?: boolean }) {
  const reduced = usePrefersReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prevRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<HTMLCanvasElement>(null);
  const dlgRef = useRef<HTMLDialogElement>(null);
  const weave: PublicWeave = { hash, ballots, phase, resultConfirmed };

  // repaint only when the public inputs change; wipe-reveal via the old frame
  useEffect(() => {
    const cv = canvasRef.current, prev = prevRef.current;
    if (!cv || !prev) return;
    prev.getAnimations().forEach((a) => a.cancel());
    const doAnimate = Boolean(animate) && !reduced && cv.dataset.painted === '1';
    if (doAnimate) prev.getContext('2d')?.drawImage(cv, 0, 0);
    weaveCanvas(cv, weave);
    if (dlgRef.current?.open && zoomRef.current) weaveCanvas(zoomRef.current, weave);
    cv.dataset.painted = '1';
    if (doAnimate) {
      prev.animate(
        [{ visibility: 'visible', clipPath: 'inset(0 0 0 0)' },
         { visibility: 'visible', clipPath: 'inset(0 0 0 100%)' }],
        { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hash, ballots, phase, resultConfirmed, animate, reduced]);

  const tilt = useCallback((e: React.PointerEvent) => {
    if (reduced || e.pointerType !== 'mouse' || !stageRef.current) return;
    const r = stageRef.current.getBoundingClientRect();
    const u = (e.clientX - r.left) / r.width - 0.5;
    const v = (e.clientY - r.top) / r.height - 0.5;
    stageRef.current.style.setProperty('--ry', `${u * 4.5}deg`);
    stageRef.current.style.setProperty('--rx', `${-v * 3.5}deg`);
  }, [reduced]);
  const untilt = useCallback(() => {
    stageRef.current?.style.setProperty('--rx', '0deg');
    stageRef.current?.style.setProperty('--ry', '0deg');
  }, []);

  const inspect = () => {
    const dlg = dlgRef.current;
    if (!dlg) return;
    if (!dlg.open) dlg.showModal();
    requestAnimationFrame(() => { if (zoomRef.current) weaveCanvas(zoomRef.current, weave); });
  };
  const closeInspect = () => dlgRef.current?.close();

  return (
    <figure className={styles.fig}>
      <div
        ref={stageRef}
        className={styles.weaveStage}
        onPointerMove={tilt}
        onPointerLeave={untilt}
      >
        <canvas ref={canvasRef} width={ART_W} height={ART_H}
          role="img" aria-label={`Woven receipt motif — ${phase}, ${ballots} ballot thread${ballots === 1 ? '' : 's'}`} />
        <canvas ref={prevRef} className={styles.prevCanvas} width={ART_W} height={ART_H} aria-hidden="true" />
      </div>
      <figcaption className={styles.weaveToolbar}>
        {tag ? <span className={styles.tag}>{tag}</span> : null}
        <span className={styles.caption}>Fig. 01&ensp;/&ensp;{caption}</span>
        <button type="button" className={styles.inspectBtn} onClick={inspect}>
          Inspect weave
        </button>
      </figcaption>

      <dialog ref={dlgRef} className={styles.dlgWide} aria-label="Woven receipt detail">
        <div className={styles.dlg}>
          <h3>The weave, enlarged</h3>
          <canvas ref={zoomRef} width={ART_W} height={ART_H} />
          <p>{caption}.</p>
          <p className={styles.fine}>
            Motif derives from the public milestone hash. Threads mark counts —
            ballots, binding, hem — never votes, confidence or amounts.
          </p>
          <form method="dialog"><button className={styles.dlgClose} onClick={closeInspect}>Close</button></form>
        </div>
      </dialog>
    </figure>
  );
}
