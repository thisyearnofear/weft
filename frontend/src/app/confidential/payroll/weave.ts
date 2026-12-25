/**
 * weave.ts — the woven receipt. One deterministic drawing routine renders the
 * public identity of a sealed payroll milestone: hash → motif, ballot count →
 * vermilion stitches, phase → binding/hem marks. Counts only, never values.
 */

export type PublicWeave = {
  hash: string;
  ballots: number;
  phase: string;
  /** bound-edge mark also set on a confirmed-but-rejected refund */
  resultConfirmed?: boolean;
};

const INK = '#181c23';
const WARP = ['#152f8f', '#193ca6', '#1f43b8'];
const IVORY = ['#efe9d6', '#e4dcc2', '#d8cdaa'];
const RED = '#b23818';
const RED_HI = '#e05a2c';

export function mulberry(a: number) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedOf(hash: string) {
  let seed = 2166136261;
  for (const ch of hash.toLowerCase().slice(2)) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  return seed >>> 0;
}

/** Cloth silhouette: softly undulated top/bottom hems, near-straight selvedges. */
function clothPath(ctx: CanvasRenderingContext2D, W: number, H: number, rnd: () => number) {
  const a1 = 2 + rnd() * 2, a2 = 1.4 + rnd() * 2, p1 = rnd() * 6.28, p2 = rnd() * 6.28;
  const top = (u: number) => H * (0.055 + 0.028 * Math.sin(6.28 * (a1 * u) + p1) + 0.012 * Math.sin(6.28 * 3.1 * u + p2));
  const bot = (u: number) => H * (0.935 - 0.026 * Math.sin(6.28 * (a2 * u) + p2) - 0.010 * Math.cos(6.28 * 2.4 * u + p1));
  const N = 80;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const u = i / N; const x = u * W; if (i) ctx.lineTo(x, top(u)); else ctx.moveTo(x, top(u)); }
  for (let i = N; i >= 0; i--) { const u = i / N; ctx.lineTo(u * W, bot(u)); }
  ctx.closePath();
  return { top, bot };
}

export function drawWeave(canvas: HTMLCanvasElement, { hash, ballots, phase, resultConfirmed }: PublicWeave) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const seed = seedOf(hash);
  const theta = ((seed % 360) * Math.PI) / 180;
  const ribbonFreq = 4.3 + ((seed >>> 8) % 27) / 10;
  // timeout refunds carry no proven verdict — no ivory binding
  const bound = phase === 'verified' || phase === 'rejected' || phase === 'released' || (phase === 'refunded' && resultConfirmed === true);
  const released = phase === 'released';
  const refunded = phase === 'refunded';

  ctx.clearRect(0, 0, W, H);

  // — cloth silhouette → everything woven lives inside —
  ctx.save();
  const edges = clothPath(ctx, W, H, mulberry(seed ^ 0x5f3d));
  ctx.clip();

  // — ultramarine ground: warp fields + fine weft —
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, WARP[1]); g.addColorStop(0.55, WARP[0]); g.addColorStop(1, WARP[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // broad fold shading (pleats)
  for (let k = 0; k < 4; k++) {
    const cx = W * (0.12 + 0.24 * k + 0.05 * Math.sin(theta + k));
    const wg = ctx.createLinearGradient(cx - W * 0.12, 0, cx + W * 0.12, 0);
    wg.addColorStop(0, 'rgba(9,18,58,0)');
    wg.addColorStop(0.5, `rgba(9,18,58,${0.16 + 0.05 * Math.sin(theta + k * 2)})`);
    wg.addColorStop(1, 'rgba(9,18,58,0)');
    ctx.fillStyle = wg;
    ctx.fillRect(0, 0, W, H);
  }

  // fold glints: silk highlights riding between the shadowed pleats
  for (let k = 0; k < 4; k++) {
    const cx = W * (0.24 + 0.24 * k + 0.05 * Math.cos(theta + k * 1.7));
    const hg = ctx.createLinearGradient(cx - W * 0.09, 0, cx + W * 0.09, 0);
    hg.addColorStop(0, 'rgba(210,220,255,0)');
    hg.addColorStop(0.5, `rgba(210,220,255,${0.05 + 0.04 * Math.sin(theta + k * 2.3)})`);
    hg.addColorStop(1, 'rgba(210,220,255,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, W, H);
  }

  // weft grain: hairline horizontal threads, brightness jittered per row
  const rowNoise = mulberry(seed ^ 0x9e37);
  for (let y = 0; y < H; y += 2) {
    const l = rowNoise();
    ctx.strokeStyle = `rgba(255,255,255,${0.02 + l * 0.05})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke();
  }
  // warp grain: sparse vertical fibres
  const colNoise = mulberry(seed ^ 0x77aa);
  for (let x = 0; x < W; x += 3) {
    const l = colNoise();
    ctx.strokeStyle = `rgba(6,12,40,${0.03 + l * 0.06})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke();
  }

  // over/under flecks: seeded plain-weave tooth — tiny alternating crossings
  const fleck = mulberry(seed ^ 0x51f1);
  for (let y = 4; y < H; y += 9) {
    const odd = (y / 9) & 1;
    for (let x = odd ? 7 : 2; x < W; x += 14) {
      const over = fleck() > 0.5;
      ctx.fillStyle = over ? `rgba(232,238,255,${0.03 + fleck() * 0.05})` : `rgba(5,10,34,${0.03 + fleck() * 0.05})`;
      ctx.fillRect(x, y, 5, 2);
    }
  }

  // — jacquard ribbons: families of fine curvilinear lines —
  const ribbons = [
    { count: 120, palette: IVORY, alpha: 0.75, lift: 0.0, wMin: 0.7, wMax: 2.6 },
    { count: 90, palette: ['#8fa3e8', '#6d83d8', '#b9c4f0'], alpha: 0.5, lift: 0.06, wMin: 0.5, wMax: 1.6 },
    { count: 70, palette: ['#0d1f66', '#0a1748', '#122a80'], alpha: 0.55, lift: -0.05, wMin: 0.6, wMax: 2.0 },
  ];
  ribbons.forEach((ribbon, family) => {
    const fr = mulberry(seed ^ (0x31 * (family + 1)));
    for (let k = 0; k < ribbon.count; k++) {
      const t = k / (ribbon.count - 1);
      ctx.beginPath();
      const SEG = 72;
      for (let s = 0; s <= SEG; s++) {
        const u = s / SEG;
        const y = (0.46
          + 0.21 * Math.sin(ribbonFreq * u + theta + 2.1 * t + family * 1.3)
          + 0.13 * Math.cos(3.6 * u - 3 * t + theta)
          + (t - 0.5) * 0.59
          + ribbon.lift) * H;
        const x = u * W;
        if (s) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      const w = ribbon.wMin + (ribbon.wMax - ribbon.wMin) * Math.abs(Math.sin(t * 9 + theta + family));
      const col = ribbon.palette[Math.floor(fr() * ribbon.palette.length)];
      ctx.strokeStyle = col;
      ctx.globalAlpha = ribbon.alpha * (0.55 + 0.45 * Math.abs(Math.sin(t * 13 + family)));
      ctx.lineWidth = w;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  });

  // — phase marks —
  const lineY = (k: number, n: number) => H * (0.30 + k * (0.32 / Math.max(2, n - 1)));
  // ballot stitches: vermilion threads in relief
  for (let k = 0; k < ballots; k++) {
    const y = lineY(k, ballots);
    ctx.strokeStyle = 'rgba(24,10,6,.55)'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(0, y + 1.5); ctx.lineTo(W, y + 1.5); ctx.stroke();
    ctx.strokeStyle = RED; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    ctx.strokeStyle = RED_HI; ctx.lineWidth = 1.4;
    for (let x = W * 0.04; x < W * 0.97; x += 30) {
      ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 15, y + 5); ctx.stroke();
    }
  }
  // confirmed: ivory binding on the right selvedge
  if (bound) {
    const bw = Math.max(10, W * 0.028);
    const bx = W * 0.965;
    ctx.fillStyle = IVORY[0];
    ctx.fillRect(bx, 0, bw, H);
    ctx.strokeStyle = 'rgba(24,28,35,.5)'; ctx.lineWidth = 1;
    for (let x = bx + 2; x < bx + bw; x += 3) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
  }
  // released: double vermilion hem; refunded: alternating return stitch
  const hem = (y: number, flip: boolean) => {
    ctx.strokeStyle = 'rgba(24,10,6,.5)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, y + 1); ctx.lineTo(W, y + 1); ctx.stroke();
    ctx.strokeStyle = RED; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    ctx.strokeStyle = RED_HI; ctx.lineWidth = 1.3;
    for (let x = W * 0.03; x < W * 0.97; x += 24) {
      ctx.beginPath();
      if (flip) { ctx.moveTo(x + 12, y - 4); ctx.lineTo(x, y + 4); }
      else { ctx.moveTo(x, y - 4); ctx.lineTo(x + 12, y + 4); }
      ctx.stroke();
    }
  };
  if (released) { hem(H * 0.86, false); hem(H * 0.90, false); }
  if (refunded) { hem(H * 0.86, true); }

  // woven selvedge hairlines
  ctx.strokeStyle = 'rgba(239,233,214,.5)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(W * 0.012, 0); ctx.lineTo(W * 0.012, H); ctx.stroke();

  ctx.restore();

  // — uneven short fringe anchored to the cloth's bottom edge —
  const fr2 = mulberry(seed ^ 0xabcd);
  ctx.strokeStyle = 'rgba(228,220,194,.75)'; ctx.lineWidth = 1.2;
  for (let x = W * 0.02; x < W * 0.98; x += 3 + fr2() * 5) {
    const len = 4 + fr2() * 13;
    const yb = edges.bot(x / W) - 1;
    ctx.beginPath(); ctx.moveTo(x, yb); ctx.lineTo(x + (fr2() - 0.5) * 3, yb + len); ctx.stroke();
  }
}

/* ── Share poster: same drawing language, editorial frame ──── */

export type PosterInfo = PublicWeave & { phaseLabel: string; url: string };

export function drawPoster(canvas: HTMLCanvasElement, info: PosterInfo) {
  canvas.width = 1200; canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#f6f3eb';
  ctx.fillRect(0, 0, 1200, 630);

  // woven field on the right
  const art = document.createElement('canvas');
  art.width = 560; art.height = 430;
  drawWeave(art, info);
  ctx.drawImage(art, 588, 96);

  // hairline rules
  ctx.strokeStyle = INK; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(56, 84); ctx.lineTo(1144, 84); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(56, 548); ctx.lineTo(1144, 548); ctx.stroke();

  // warp mark
  ctx.fillStyle = '#193ca6';
  [0, 11.2, 16.8].forEach((y) => ctx.fillRect(56, 42 + y, 26, 3));
  ctx.fillStyle = '#b23818';
  [5.6, 22.4].forEach((y) => ctx.fillRect(56, 42 + y, 26, 3));
  ctx.fillStyle = INK;
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText('Weft', 94, 66);
  ctx.font = '12px Menlo, Consolas, monospace';
  ctx.fillStyle = 'rgba(24,28,35,.75)';
  ctx.textAlign = 'right';
  ctx.fillText('PUBLIC RECEIPT · BSC TESTNET', 1144, 62);
  ctx.textAlign = 'left';

  // headline: short phase label — canvas maxWidth condenses if ever wider
  ctx.fillStyle = INK;
  const words = info.phaseLabel.split(' ');
  const first = words.slice(0, -1).join(' ') || info.phaseLabel;
  const last = words.length > 1 ? words[words.length - 1] : '';
  ctx.font = '700 78px "Iowan Old Style", Baskerville, Georgia, serif';
  ctx.fillText(first, 56, 220, 505);
  ctx.font = 'italic 400 78px "Iowan Old Style", Baskerville, Georgia, serif';
  ctx.fillText(last, 56, 300, 505);

  // public facts only
  ctx.font = '15px "Avenir Next","Gill Sans","Trebuchet MS",sans-serif';
  ctx.fillStyle = 'rgba(24,28,35,.85)';
  ctx.fillText(`Sealed payroll receipt — ${info.ballots} verifier ballot${info.ballots === 1 ? '' : 's'} recorded`, 56, 360);
  ctx.font = '12px Menlo, Consolas, monospace';
  ctx.fillStyle = 'rgba(24,28,35,.7)';
  ctx.fillText(info.hash, 56, 400, 505);
  ctx.fillText('weft.persidian.com/confidential/payroll', 56, 428);

  ctx.font = '11px Menlo, Consolas, monospace';
  ctx.fillStyle = 'rgba(24,28,35,.55)';
  ctx.fillText('THREADS RECORD COUNTS — VOTES, CONFIDENCE AND AMOUNTS STAY ENCRYPTED', 56, 584);
  ctx.textAlign = 'right';
  ctx.fillText('WEFT · SEALED PAYROLL', 1144, 584);
  ctx.textAlign = 'left';
}
