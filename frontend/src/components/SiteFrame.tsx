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
import { WarpMark } from '@/components/WarpMark';
import layoutStyles from '@/app/layout.module.css';
import atelier from '@/app/confidential/payroll/atelier.module.css';

/**
 * PaperShell — one shared editorial chrome for home, verify, payroll and
 * portfolio. Contextual nav per surface; wallet control where signing lives.
 */
function PaperShell({ children, nav, wallet, hardBrand, appFooter }: {
  children: React.ReactNode;
  nav: React.ReactNode;
  wallet?: boolean;
  hardBrand?: boolean;
  /** app routes get Challenge/Verify in the footer; home/verify already link
      them in the masthead */
  appFooter?: boolean;
}) {
  return (
    <div className={atelier.atelier}>
      <a href="#main-content" className={atelier.skipLink}>Skip to content</a>
      <div className={atelier.shell}>
        <header className={atelier.mast} role="banner">
          {/* brand is a hard anchor only when leaving the COOP/COEP payroll surface */}
          {hardBrand ? (
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a href="/" className={atelier.brand}><WarpMark /><b>Weft</b></a>
          ) : (
            <Link href="/" className={atelier.brand}><WarpMark /><b>Weft</b></Link>
          )}
          <nav className={atelier.mastNav} aria-label="Sections">{nav}</nav>
          {wallet && <span className={atelier.walletWrap}><ConnectButton /></span>}
        </header>
        <main id="main-content">
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
        <footer className={atelier.foot}>
          <span>BSC testnet · Test tokens</span>
          {appFooter && <><a href="/proof">Challenge</a><a href="/verify">Verify</a></>}
          <a href="/overview">All tools</a>
        </footer>
      </div>
      <ClientToasts />
    </div>
  );
}

/** Links that cross the payroll COOP/COEP boundary stay hard anchors. */
function AppNav() {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/confidential/payroll">Open app</a>
    </>
  );
}

/** Contextual in-app nav for payroll + portfolio surfaces. */
function WorkNav() {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/confidential/payroll#create">Work order</a>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/confidential/payroll#saved">Saved</a>
      <a href="/portfolio">Portfolio</a>
    </>
  );
}

/**
 * SiteFrame — picks the page chrome per route. Payroll and portfolio keep the
 * editorial "woven receipt" shell; home and /verify share a narrow masthead;
 * /proof renders its own focused lesson chrome (single top row in the page);
 * every other route keeps the legacy dark chrome untouched.
 */
export function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const payrollRoot = pathname === '/confidential/payroll';
  const payrollReceipt = pathname.startsWith('/confidential/payroll/');

  if (pathname === '/proof') {
    return (
      <div className={atelier.atelier}>
        <a href="#main-content" className={atelier.skipLink}>Skip to content</a>
        <main id="main-content" className={atelier.shell}>
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      </div>
    );
  }

  if (payrollRoot || payrollReceipt) {
    // wallet control stays on the receipt routes where signing happens;
    // the work-order builder manages connection inside its final review
    return <PaperShell nav={<WorkNav />} wallet={payrollReceipt} hardBrand appFooter>{children}</PaperShell>;
  }

  if (pathname === '/portfolio') {
    return <PaperShell nav={<WorkNav />} hardBrand appFooter>{children}</PaperShell>;
  }

  if (pathname === '/verify') return <PaperShell nav={<><a href="/proof">Challenge</a><AppNav /></>}>{children}</PaperShell>;
  if (pathname === '/') return <PaperShell nav={<><a href="/verify">Verify</a><AppNav /></>}>{children}</PaperShell>;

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
