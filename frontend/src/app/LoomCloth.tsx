'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { drawWeave, mulberry, seedOf, type PublicWeave } from './confidential/payroll/weave';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

const W = 1500;
const H = 1100;
const SRC_W = 1184;
const SRC_H = 780;
// cloth occupies the right ~86% of the field; the left is naked paper + fan
const CLOTH_X = 0.08;
const CLOTH_W = 0.86;
const STRIPS = 190;

type Drape = { lift: number; focus: number };
const NEUTRAL: Drape = { lift: 0, focus: 0.5 };

function wave(u: number) { return 2 * Math.PI * (u - 0.08); }
function centre(u: number, d: Drape) {
  return 0.5 + 0.135 * Math.sin(wave(u)) - 0.095 * u + d.lift * Math.exp(-(((u - d.focus) ** 2) / 0.032));
}
function span(u: number) { return 0.53 + 0.11 * Math.sin(wave(u) + 1.4); }

/** Resample the woven texture as narrow strips draped on a travelling wave. */
function paintDraped(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, drape: Drape, reveal: number, fr: () => number) {
  ctx.clearRect(0, 0, W, H);
  const x0 = CLOTH_X * W;
  const cw = CLOTH_W * W;
  const stripW = cw / STRIPS;
  const sw = SRC_W / STRIPS;
  const lim = Math.max(1, Math.floor(STRIPS * reveal));
  const unfurling = reveal < 1;

  // loose fanned warp threads feeding into the cloth on the left
  ctx.lineWidth = 1.4;
  const c0 = centre(0, drape), s0 = span(0);
  for (let k = 0; k < 26; k++) {
    const t = k / 25;
    const y1 = H * (0.30 + 0.40 * t);
    const y2 = H * (c0 - s0 / 2 + s0 * t);
    const midx = x0 * 0.42;
    ctx.strokeStyle = k % 5 === 0 ? 'rgba(178,56,24,.8)' : k % 3 === 0 ? 'rgba(24,28,35,.55)' : 'rgba(25,60,166,.5)';
    ctx.beginPath();
    ctx.moveTo(x0 * 0.06, y1 + (fr() - 0.5) * 14);
    ctx.quadraticCurveTo(midx, y1 + (y2 - y1) * 0.25, x0 + 2, y2);
    ctx.stroke();
  }

  // cloth strips, left to right, complete texture samples
  for (let i = 0; i < lim; i++) {
    const u = i / (STRIPS - 1);
    const c = centre(u, drape), s = span(u);
    ctx.drawImage(src, i * sw, 0, sw, SRC_H, x0 + i * stripW, (c - s / 2) * H, stripW + 1, s * H);
  }

  // directional fold shading clipped to whatever is already painted
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const shade = ctx.createLinearGradient(x0, 0, x0 + cw, 0);
  shade.addColorStop(0, 'rgba(8,14,44,.30)');
  shade.addColorStop(0.24, 'rgba(226,232,255,.14)');
  shade.addColorStop(0.42, 'rgba(8,14,44,.26)');
  shade.addColorStop(0.62, 'rgba(226,232,255,.12)');
  shade.addColorStop(0.8, 'rgba(8,14,44,.30)');
  shade.addColorStop(1, 'rgba(226,232,255,.10)');
  ctx.fillStyle = shade;
  ctx.fillRect(x0, 0, cw, H);
  ctx.restore();

  // frayed trailing edge on the right — only once the cloth is fully unfurled
  if (!unfurling) {
    const ce = centre(1, drape), se = span(1);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = 'rgba(228,220,194,.8)';
    for (let k = 0; k < 30; k++) {
      const t = k / 29;
      const y = (ce - se / 2 + se * t) * H;
      const len = 4 + fr() * 16;
      ctx.beginPath();
      ctx.moveTo(x0 + cw - 1, y);
      ctx.lineTo(x0 + cw + len, y + (fr() - 0.5) * 6);
      ctx.stroke();
    }
  }
}

/**
 * LoomCloth — the home signature object. The receipt weave resampled onto a
 * suspended drape: loose threads at left, curved silk, pointer tension on
 * fine pointers, no perpetual loop. Unfurls once; later stages repaint in place.
 */
export function LoomCloth({ hash, ballots, phase }: PublicWeave) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const srcRef = useRef<HTMLCanvasElement | null>(null);
  const raf = useRef(0);
  const reveal = useRef(1);
  const painted = useRef(false);
  const drape = useRef<Drape>({ ...NEUTRAL });
  const target = useRef<Drape>({ ...NEUTRAL });
  const reduced = usePrefersReducedMotion();

  const render = useCallback(() => {
    const cv = canvasRef.current, src = srcRef.current;
    if (!cv || !src) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    paintDraped(ctx, src, drape.current, reveal.current, mulberry(seedOf(hash) ^ 0xf1ea));
  }, [hash]);

  // pointer-driven drape — a damped spring, rAF only while settling.
  // refs are written only inside effects and inline event handlers.
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (reduced) {
      target.current = { ...NEUTRAL };
      drape.current = { ...NEUTRAL };
      render();
      return;
    }
    if (!active) return;
    const tick = () => {
      const d = drape.current, t = target.current;
      d.lift += (t.lift - d.lift) * 0.10;
      d.focus += (t.focus - d.focus) * 0.10;
      if (reveal.current < 1) reveal.current = Math.min(1, reveal.current + 0.045);
      render();
      if (
        Math.abs(t.lift - d.lift) < 0.0004 &&
        Math.abs(t.focus - d.focus) < 0.0004 &&
        reveal.current >= 1
      ) {
        raf.current = 0;
        setActive(false);
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) { cancelAnimationFrame(raf.current); raf.current = 0; }
    };
  }, [active, reduced, render]);

  // repaint source texture when inputs change; unfurl only on first paint
  useEffect(() => {
    const src = document.createElement('canvas');
    src.width = SRC_W; src.height = SRC_H;
    drawWeave(src, { hash, ballots, phase });
    srcRef.current = src;
    if (!painted.current && !reduced) {
      reveal.current = 0;
      painted.current = true;
    } else {
      reveal.current = 1;
    }
    render();
    if (reveal.current < 1) setActive(true);
  }, [hash, ballots, phase, reduced, render]);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== 'mouse' || !canvasRef.current) return;
        const r = canvasRef.current.getBoundingClientRect();
        const u = (e.clientX - r.left) / r.width;
        const v = (e.clientY - r.top) / r.height;
        target.current = { lift: (v - 0.5) * 0.10, focus: Math.min(1, Math.max(0, (u - CLOTH_X) / CLOTH_W)) };
        setActive(true);
      }}
      onPointerLeave={() => {
        if (reduced) return;
        target.current = { ...NEUTRAL };
        setActive(true);
      }}
      role="img"
      aria-label={`Woven payroll receipt, draped — ${phase}, ${ballots} ballot thread${ballots === 1 ? '' : 's'}`}
    />
  );
}
