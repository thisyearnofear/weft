'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ConnectButton } from '@/components/ConnectButton';
import { Nav } from '@/components/Nav';
import { Footer } from '@/components/Footer';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ClientToasts } from '@/components/ClientToasts';
import { SmoothScroll } from '@/components/SmoothScroll';
import { GuidedDemoLauncher } from '@/components/GuidedDemoLauncher';
import { BNB_PAYROLL, payrollAddressUrl } from '@/lib/bnbPayroll';
import layoutStyles from '@/app/layout.module.css';
import atelier from '@/app/confidential/payroll/atelier.module.css';

function WarpMark() {
  return (
    <svg width="30" height="22" viewBox="0 0 34 26" aria-hidden="true" className={atelier.warpMark}>
      <rect x="0" y="0" width="30" height="3.4" fill="#193ca6" />
      <rect x="0" y="5.6" width="30" height="3.4" fill="#b23818" />
      <rect x="0" y="11.2" width="30" height="3.4" fill="#193ca6" />
      <rect x="0" y="16.8" width="30" height="3.4" fill="#193ca6" />
      <rect x="0" y="22.4" width="30" height="3.4" fill="#b23818" />
      <rect x="3" y="0" width="2.4" height="26" fill="#181c23" opacity=".85" />
      <rect x="15" y="0" width="2.4" height="26" fill="#181c23" opacity=".85" />
      <rect x="27" y="0" width="2.4" height="26" fill="#181c23" opacity=".85" />
    </svg>
  );
}

function AtelierChrome({ children, wallet, payroll }: { children: React.ReactNode; wallet: boolean; payroll: boolean }) {
  return (
    <div className={atelier.atelier}>
      <a href="#main-content" className={atelier.skipLink}>Skip to content</a>
      <div className={atelier.shell}>
        <header className={atelier.mast} role="banner">
          {/* hard links: payroll runs under different COOP/COEP headers either way */}
          {/* brand is a hard anchor only when leaving the COOP/COEP payroll surface */}
          {payroll ? (
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a href="/" className={atelier.brand}><WarpMark /><b>Weft</b></a>
          ) : (
            <Link href="/" className={atelier.brand}><WarpMark /><b>Weft</b></Link>
          )}
          <span className={atelier.rule} aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/confidential/payroll" className={atelier.job}>Sealed payroll</a>
          <nav className={atelier.mastNav} aria-label="Sections">
            <a href="/proof">Proof</a>
            <a href="/portfolio">Portfolio</a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/confidential/payroll#saved">Saved</a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/confidential/payroll#create">Create</a>
          </nav>
          {wallet && <span className={atelier.walletWrap}><ConnectButton /></span>}
        </header>
        <main id="main-content">
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
        <footer className={atelier.foot}>
          <span>BSC testnet · Zama FHEVM</span>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/confidential/payroll">Sealed payroll</a>
          <a href={payrollAddressUrl(BNB_PAYROLL.payroll)} target="_blank" rel="noreferrer">Payroll contract ↗</a>
          <a href="/overview">All tools</a>
        </footer>
      </div>
      <ClientToasts />
    </div>
  );
}

/**
 * SiteFrame — picks the page chrome per route. Home, portfolio and
 * /confidential/payroll get the editorial "woven receipt" shell; every other
 * route keeps the legacy dark chrome untouched.
 */
export function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const payroll = pathname === '/confidential/payroll' || pathname.startsWith('/confidential/payroll/');
  const editorial = payroll || pathname === '/' || pathname === '/portfolio' || pathname === '/proof';

  if (editorial) return <AtelierChrome wallet={payroll} payroll={payroll}>{children}</AtelierChrome>;

  return (
    <>
      <SmoothScroll />
      <a href="#main-content" className={layoutStyles.skipLink}>Skip to content</a>
      <header className={layoutStyles.header} role="banner">
        <Link href="/" className={layoutStyles.logo}>⬡ Weft</Link>
        <Nav />
        <ConnectButton />
      </header>
      <main id="main-content" className={layoutStyles.main}>
        <ErrorBoundary>{children}</ErrorBoundary>
      </main>
      <Footer />
      <ClientToasts />
      <GuidedDemoLauncher />
    </>
  );
}
