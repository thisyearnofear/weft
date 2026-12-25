import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// static woven motif: sine bands built from thin slices (no svg in satori)
function Sine({ color, amp, phase, y, thickness }: { color: string; amp: number; phase: number; y: number; thickness: number }) {
  const slices = 72;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'flex', alignItems: 'flex-start' }}>
      {Array.from({ length: slices }, (_, i) => {
        const u = i / (slices - 1);
        const yy = y + amp * Math.sin(u * Math.PI * 4.2 + phase) + 14 * Math.cos(u * Math.PI * 2.6 - phase);
        return (
          <div
            key={i}
            style={{
              width: 500 / slices + 1,
              height: thickness,
              marginTop: yy,
              background: color,
              flexShrink: 0,
            }}
          />
        );
      })}
    </div>
  );
}

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          background: '#f6f3eb',
          color: '#181c23',
          fontFamily: 'Georgia, serif',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* flowing weave */}
        <div style={{ position: 'absolute', left: 700, top: 0, width: 500, height: '100%', display: 'flex', overflow: 'hidden' }}>
          <Sine color="rgba(25,60,166,.16)" amp={120} phase={0.4} y={330} thickness={120} />
          <Sine color="rgba(25,60,166,.5)" amp={110} phase={1.1} y={300} thickness={56} />
          <Sine color="rgba(24,28,35,.7)" amp={100} phase={2.0} y={360} thickness={22} />
          <Sine color="#efe9d8" amp={105} phase={1.5} y={350} thickness={14} />
          <Sine color="#193ca6" amp={95} phase={0.2} y={390} thickness={8} />
          <Sine color="#b23818" amp={90} phase={2.6} y={420} thickness={5} />
        </div>

        {/* masthead */}
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '44px 56px 0', fontSize: 22, letterSpacing: 3, position: 'relative' }}>
          <span style={{ fontStyle: 'italic', fontWeight: 700 }}>Weft</span>
          <span style={{ fontFamily: 'monospace', fontSize: 18 }}>SEALED PAYROLL · BSC TESTNET</span>
        </div>

        {/* headline */}
        <div style={{ display: 'flex', flexDirection: 'column', padding: '0 56px', marginTop: 150, position: 'relative' }}>
          <div style={{ fontSize: 84, lineHeight: 1.05, letterSpacing: -3, display: 'flex', flexDirection: 'column' }}>
            <span>Prove the work.</span>
            <span style={{ fontStyle: 'italic', color: '#193ca6' }}>Protect the pay.</span>
          </div>
          <div style={{ fontFamily: 'monospace', fontSize: 20, color: 'rgba(24,28,35,.72)', marginTop: 26 }}>
            Public outcomes. Private votes and amounts.
          </div>
        </div>

        {/* foot rule */}
        <div style={{ position: 'absolute', left: 56, right: 56, bottom: 40, borderTop: '1px solid rgba(24,28,35,.4)', display: 'flex', justifyContent: 'space-between', paddingTop: 14, fontFamily: 'monospace', fontSize: 16, color: 'rgba(24,28,35,.6)' }}>
          <span>weft.persidian.com/confidential/payroll</span>
          <span>Woven public receipt</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
