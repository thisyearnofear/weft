import type { Metadata } from 'next';
import Link from 'next/link';
import { parseSelection } from './selection';
import { Portfolio } from './Portfolio';
import styles from './portfolio.module.css';

const PORTFOLIO_DESCRIPTION =
  'One builder’s public BSC testnet receipts: wallet, ballot counts and settlement status, without decrypted amounts or individual votes.';

export const metadata: Metadata = {
  title: 'Woven portfolio',
  description: PORTFOLIO_DESCRIPTION,
  openGraph: {
    type: 'website',
    title: 'Weft · Woven portfolio',
    description: PORTFOLIO_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Weft · Woven portfolio',
    description: PORTFOLIO_DESCRIPTION,
  },
};

export default async function PortfolioPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string | string[] }>;
}) {
  const { ids } = await searchParams;
  const selection = parseSelection(ids);

  if (selection === null) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>That portfolio link is not readable.</h1>
        <p className={styles.lede}>
          A portfolio is 1–12 public milestone IDs joined by commas. This one did
          not parse, so nothing was looked up.
        </p>
        <Link className={styles.reset} href="/portfolio">Start a fresh selection</Link>
      </div>
    );
  }

  if (selection.length === 0) {
    return <Portfolio key="chooser" />;
  }

  return <Portfolio key={selection.join(',')} ids={selection} />;
}
