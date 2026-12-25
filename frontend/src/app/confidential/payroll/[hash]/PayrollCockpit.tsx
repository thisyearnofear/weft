'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  Coins,
  Eye,
  EyeOff,
  FileSearch,
  GitPullRequest,
  KeyRound,
  LockKeyhole,
  RefreshCw,
  UnlockKeyhole,
  Vote,
  WalletCards,
  XCircle,
} from 'lucide-react';
import { formatUnits, isAddress, keccak256, parseUnits, stringToBytes, type Address, type Hex } from 'viem';
import { useAccount, useChainId, useReadContract } from 'wagmi';
import {
  useConfidentialBalance,
  useConfidentialIsOperator,
  useConfidentialSetOperator,
  useDecryptPublicValues,
  useDecryptValues,
  useEncrypt,
  useGrantPermit,
  useHasPermit,
  useShield,
} from '@zama-fhe/react-sdk';
import {
  BNB_PAYROLL,
  BNB_TESTNET_CHAIN_ID,
  BSC_TESTNET_SCAN,
  USDCMockAbi,
  WeftSealedPayrollAbi,
  isZeroHandle,
  payrollAddressUrl,
  payrollPhase,
  payrollPhaseLabel,
  payrollTxUrl,
  recallPayrollMetadata,
  shortHex,
  type PayrollSplitInput,
  type StoredPayrollMetadata,
} from '@/lib/bnbPayroll';
import { txButtonLabel, useEnsureBscTestnet, usePayrollTx, useSealedPayrollData, type PayrollFullMilestone, type PayrollTxStatus } from '@/hooks/useBnbPayroll';
import { Weave } from '../Weave';
import { ReceiptActions } from '../ReceiptActions';
import { EXAMPLE_SETTLEMENTS } from '../ReceiptReplay';
import { GitHubEvidence } from '../GitHubEvidence';
import { evidenceDigest, type PullEvidence } from '@/lib/payrollEvidence';
import styles from '../atelier.module.css';

function useNowSeconds() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function formatCountdown(seconds: number) {
  if (seconds <= 0) return 'now';
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  const secs = seconds % 60;
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${minutes}m`;
  if (minutes) return `${minutes}m ${secs}s`;
  return `${secs}s`;
}

function formatUsdc(value: bigint | undefined) {
  if (value === undefined) return '—';
  return `${Number(formatUnits(value, 6)).toLocaleString(undefined, { maximumFractionDigits: 6 })} cUSDC`;
}

function evidenceRootFromInput(input: string): Hex {
  const trimmed = input.trim();
  if (/^0x[0-9a-fA-F]{64}$/.test(trimmed)) return trimmed as Hex;
  return keccak256(stringToBytes(trimmed));
}

function TxFeedback({ status, error, hash }: { status: PayrollTxStatus; error: string | null; hash?: Hex }) {
  return (
    <>
      {error && <div className={styles.error}>{error}</div>}
      {hash && (
        <a className={styles.txLink} href={payrollTxUrl(hash)} target="_blank" rel="noreferrer">
          {status === 'success' ? 'Confirmed' : 'Submitted'} on BscScan <ArrowRight size={13} />
        </a>
      )}
    </>
  );
}

function NetworkBanner() {
  const chainId = useChainId();
  const { isConnected } = useAccount();
  const ensureBsc = useEnsureBscTestnet();
  const [error, setError] = useState<string | null>(null);
  if (!isConnected || chainId === BNB_TESTNET_CHAIN_ID) return null;
  return (
    <div className={styles.networkBanner}>
      <span>This demo writes to BNB Smart Chain testnet (chain 97).</span>
      <button
        type="button"
        onClick={() => ensureBsc().catch((err) => setError(err instanceof Error ? err.message : String(err)))}
      >
        Switch network
      </button>
      {error && <small>{error}</small>}
    </div>
  );
}

function RoleBadge({ label, active }: { label: string; active: boolean }) {
  return <span className={`${styles.roleBadge} ${active ? styles.roleBadgeActive : ''}`}>{label}</span>;
}

const PHASE_STORY: Record<string, { noun: string; verb: string; lede: string }> = {
  'awaiting-funding': {
    noun: 'Escrow', verb: 'unfunded.',
    lede: 'The work order is public. The sponsor has not moved encrypted funds into escrow yet.',
  },
  funded: {
    noun: 'Escrow', verb: 'funded.',
    lede: 'An encrypted funding transaction was recorded. Only authorized viewers can check the balance.',
  },
  'voting-open': {
    noun: 'Ballots', verb: 'open.',
    lede: 'Registered verifiers can now submit sealed reviews. Counts are public; votes are not.',
  },
  'awaiting-proof': {
    noun: 'Voting', verb: 'closed.',
    lede: 'All reviews are in. The proof is still pending. Save this receipt to check again.',
  },
  verified: {
    noun: 'Work', verb: 'verified.',
    lede: 'The contract accepted proof that both voting rules passed. The payout can be released.',
  },
  rejected: {
    noun: 'Work', verb: 'rejected.',
    lede: 'The proven verdict rejected the work. The escrow can be returned to the sponsor.',
  },
  released: {
    noun: 'Payout', verb: 'released.',
    lede: 'The contract released the encrypted payout. Each recipient can check their own token balance.',
  },
  refunded: {
    noun: 'Escrow', verb: 'returned.',
    lede: 'The deadline and grace period passed without a final verdict. The escrow went back to the sponsor.',
  },
};

function ReceiptHero({
  milestoneHash,
  milestone,
  phase,
  now,
  maxVerifiers,
  quorum,
  weightedThreshold,
  metadata,
}: {
  milestoneHash: Hex;
  milestone: PayrollFullMilestone;
  phase: string;
  now: number;
  maxVerifiers?: number;
  quorum?: number;
  weightedThreshold?: number;
  metadata: StoredPayrollMetadata | null;
}) {
  const recorded = BNB_PAYROLL.payroll.toLowerCase() === '0xaf946fdbe5005f19da1842f683b4d2227b34964e' ? EXAMPLE_SETTLEMENTS[milestoneHash.toLowerCase()] : undefined;
  const story = PHASE_STORY[phase] ?? { noun: 'Receipt', verb: 'unreadable.', lede: 'This milestone state is not recognised.' };
  const deadline = Number(milestone.deadline);
  const untilDeadline = deadline - now;
  const inFlight = phase === 'funded' || phase === 'voting-open';

  return (
    <>
      <section className={styles.hero}>
        <div aria-live="polite">
          <div className={styles.kicker}>
            BSC TESTNET&ensp;·&ensp;{shortHex(milestoneHash, 10, 8).toUpperCase()}
            &ensp;·&ensp;<span className={styles.phase}>{payrollPhaseLabel(phase)}</span>
          </div>
          <div className={styles.work}>{metadata?.title ?? 'Confidential payroll milestone'}</div>
          <h1 className={`${styles.status} ${story.noun.length >= 10 ? styles.long : ''}`} tabIndex={-1}>
            <span>{story.noun}</span><br /><i>{story.verb}</i>
          </h1>
          <p className={styles.lede}>{phase === 'refunded' && milestone.resultConfirmed ? 'The contract accepted a negative verdict and returned the encrypted escrow to the sponsor.' : story.lede}</p>
          <ReceiptActions hash={milestoneHash} ballots={milestone.verifierCount} phase={phase} resultConfirmed={milestone.resultConfirmed} />
          {recorded?.phase === phase && milestone.resultConfirmed && (
            <nav aria-label="Recorded settlement" className={styles.proofLinks}>
              <a href={payrollTxUrl(recorded.confirmation)} target="_blank" rel="noreferrer">Verdict proof ↗</a>
              <a href={payrollTxUrl(recorded.settlement)} target="_blank" rel="noreferrer">{phase === 'released' ? 'Release' : 'Refund'} transaction ↗</a>
              <Link href={`/confidential/payroll/${recorded.other}`}>Compare {phase === 'released' ? 'refund' : 'payout'} →</Link>
            </nav>
          )}
        </div>
        <Weave
          hash={milestoneHash}
          ballots={milestone.verifierCount}
          phase={phase}
          resultConfirmed={milestone.resultConfirmed}
          caption={weaveCaption(phase, milestone.verifierCount, milestone.resultConfirmed)}
          animate
        />
      </section>
      <div className={styles.statList}>
        <div className={styles.stat}>
          <span>{inFlight ? 'Voting opens' : 'Evidence deadline'}</span>
          <strong>{untilDeadline > 0 && !milestone.finalized ? `in ${formatCountdown(untilDeadline)}` : 'passed'}</strong>
          <small>{new Date(deadline * 1000).toLocaleString()}</small>
        </div>
        <div className={styles.stat}>
          <span>Ballot submissions</span>
          <strong>{milestone.verifierCount}{maxVerifiers ? ` / ${maxVerifiers}` : ''}</strong>
          <small>{quorum != null && maxVerifiers != null && weightedThreshold != null
            ? `${quorum}-of-${maxVerifiers} quorum · weighted threshold ${weightedThreshold} (current policy)`
            : 'Policy data unavailable'}</small>
        </div>
        <div className={styles.stat}>
          <span>Escrow amount</span>
          <strong>encrypted</strong>
          <small>visible only to sponsor-approved viewers</small>
        </div>
        <div className={styles.stat}>
          <span>Final disclosure</span>
          <strong>{milestone.resultConfirmed ? (milestone.resultVerified ? 'verified' : 'rejected') : milestone.refunded ? 'No verdict' : 'pending'}</strong>
          <small>ballots and confidence never become plaintext</small>
        </div>
        <div className={styles.stat}>
          <span>Network</span>
          <strong>BSC testnet</strong>
          <small>chain {BNB_TESTNET_CHAIN_ID} · milestone {shortHex(milestoneHash, 8, 6)}</small>
        </div>
      </div>
    </>
  );
}

function weaveCaption(phase: string, ballots: number, resultConfirmed = false) {
  const threads = `${ballots} thread${ballots === 1 ? '' : 's'} = ${ballots} ballot${ballots === 1 ? '' : 's'}`;
  if (phase === 'released') return `${threads} · Bound edge: verified · Double hem: released`;
  if (phase === 'refunded') return resultConfirmed
    ? `${threads} · Bound edge: rejected · Return stitch: refunded`
    : `${threads} · Return stitch: timed out`;
  if (phase === 'verified' || phase === 'rejected') return `${threads} · Bound edge: proven`;
  if (phase === 'awaiting-proof') return `${threads} · Proof pending`;
  if (ballots > 0) return threads;
  return 'No ballots yet · escrow staged';
}

function TermsView({ splits, milestone, milestoneHash, maxVerifiers, quorum, weightedThreshold, metadata }: {
  splits: PayrollSplitInput[];
  milestone: PayrollFullMilestone;
  milestoneHash: Hex;
  maxVerifiers?: number;
  quorum?: number;
  weightedThreshold?: number;
  metadata: StoredPayrollMetadata | null;
}) {
  return (
    <section aria-label="Public terms and splits">
      <div className={styles.twoCol}>
        <dl className={styles.termList}>
          <div><dt>Sponsor</dt><dd><a className="mono" href={payrollAddressUrl(milestone.sponsor)} target="_blank" rel="noreferrer">{milestone.sponsor}</a></dd></div>
          <div><dt>Builder</dt><dd><a className="mono" href={payrollAddressUrl(milestone.builder)} target="_blank" rel="noreferrer">{milestone.builder}</a></dd></div>
          <div><dt>Created</dt><dd>{new Date(Number(milestone.createdAt) * 1000).toLocaleString()}</dd></div>
          <div><dt>Evidence deadline</dt><dd>{new Date(Number(milestone.deadline) * 1000).toLocaleString()}</dd></div>
          <div><dt>Quorum</dt><dd>{quorum != null && maxVerifiers != null && weightedThreshold != null
            ? <>{quorum} of {maxVerifiers} yes votes · ≥{weightedThreshold} points <em>(current policy)</em></>
            : 'Policy data unavailable'}</dd></div>
          <div><dt>Metadata root</dt><dd>{shortHex(milestone.metadataHash, 10, 8)}</dd></div>
          <div><dt>Evidence root</dt><dd>{isZeroHandle(milestone.finalEvidenceRoot) ? 'not finalized' : shortHex(milestone.finalEvidenceRoot, 10, 8)}</dd></div>
          <div><dt>Milestone</dt><dd><a className="mono" href={`${BSC_TESTNET_SCAN}/readContract?a=${BNB_PAYROLL.payroll}`} target="_blank" rel="noreferrer">{milestoneHash}</a></dd></div>
        </dl>
        <div className={styles.splitList}>
          {splits.map((split, i) => (
            <div key={`${i}-${split.wallet}`} className={styles.splitItem}>
              <a className="mono" href={payrollAddressUrl(split.wallet)} target="_blank" rel="noreferrer">{split.wallet}</a>
              <strong>{split.shareBps} bps · {(split.shareBps / 100).toFixed(2)}%</strong>
            </div>
          ))}
        </div>
      </div>
      {metadata && (
        <div>
          <h3 className={styles.muted}>Local notes — this device only, never published</h3>
          <p className={styles.hint}>
            Title “{metadata.title}”{metadata.note ? ` · Note “${metadata.note}”` : ''}.
          </p>
          {metadata.githubIssue && (
            <p className={styles.hint}>Linked issue recorded locally: <span className="mono">{metadata.githubIssue}</span></p>
          )}
          {metadata.githubEvidenceRoot && (
            <p className={styles.hint}>Local snapshot commitment included in metadata: <span className="mono">{metadata.githubEvidenceRoot}</span> — provide the manifest separately.</p>
          )}
        </div>
      )}
    </section>
  );
}

function PrivacyLens({ isSponsor, isBuilder, isVerifier }: { isSponsor: boolean; isBuilder: boolean; isVerifier: boolean }) {
  return (
    <div>
      <div className={styles.lensHeader}>
        <EyeOff size={18} />
        <div>
          <h2>Privacy lens</h2>
          <p>What each observer can learn from the same onchain milestone.</p>
        </div>
      </div>
      <div className={styles.lensGrid}>
        <div className={styles.lensCard}>
          <h3>Public observer</h3>
          <ul>
            <li>Sees sponsor, builder, payees, deadline, split bps, verifier count and final boolean.</li>
            <li>Amounts, votes, confidence and tallies are encrypted on this contract. A matching public wrap can still reveal the amount.</li>
            <li>BscScan shows ciphertext handles, not plaintext compensation.</li>
          </ul>
        </div>
        <div className={styles.lensCard}>
          <h3>Authorized participant</h3>
          <ul>
            <li>Sponsor can decrypt escrow because the contract grants ACL rights at funding.</li>
            <li>Builders/verifiers can decrypt escrow only after explicit sponsor grants.</li>
            <li>Payees can decrypt their own ERC-7984 balances, not the escrow or other payees.</li>
          </ul>
        </div>
        <div className={styles.lensCard}>
          <h3>Confidential compute</h3>
          <ul>
            <li><code>FHE.mul</code> computes ballot × confidence.</li>
            <li><code>FHE.and</code> combines binary and weighted quorum.</li>
            <li><code>FHE.mulDiv</code> calculates encrypted split payouts; final payee receives encrypted remainder.</li>
          </ul>
        </div>
      </div>
      <div className={styles.rolesRow}>
        <RoleBadge label="Sponsor" active={isSponsor} />
        <RoleBadge label="Builder" active={isBuilder} />
        <RoleBadge label="Registered verifier" active={isVerifier} />
      </div>
    </div>
  );
}

function DecryptableTokenBalance({ account }: { account: Address }) {
  const [decryptEnabled, setDecryptEnabled] = useState(false);
  const permit = useHasPermit({ contractAddresses: [BNB_PAYROLL.confidentialToken] });
  const grantPermit = useGrantPermit();
  const balance = useConfidentialBalance(
    { address: BNB_PAYROLL.confidentialToken, account },
    { enabled: decryptEnabled && permit.data === true },
  );

  const authorize = async () => {
    if (permit.data !== true) await grantPermit.mutateAsync([BNB_PAYROLL.confidentialToken]);
    setDecryptEnabled(true);
  };

  return (
    <div className={styles.balanceBox}>
      <div>
        <span>Shielded cUSDC balance</span>
        <strong>{decryptEnabled && permit.data === true && balance.data !== undefined ? formatUsdc(balance.data) : 'encrypted'}</strong>
      </div>
      <button type="button" onClick={() => void authorize().catch(() => undefined)} disabled={grantPermit.isPending || balance.isFetching}>
        {grantPermit.isPending || balance.isFetching ? <RefreshCw size={14} className={styles.spin} /> : <Eye size={14} />}
        {permit.data === true ? 'Decrypt balance' : 'Authorize + decrypt'}
      </button>
      {(grantPermit.error || balance.error) && <small>{String((grantPermit.error || balance.error)?.message)}</small>}
    </div>
  );
}

function SponsorPanel({ milestoneHash, milestone, now }: { milestoneHash: Hex; milestone: PayrollFullMilestone; now: number }) {
  const { address } = useAccount();
  const ensureBsc = useEnsureBscTestnet();
  const mintTx = usePayrollTx();
  const fundTx = usePayrollTx();
  const grantTx = usePayrollTx();
  const encrypt = useEncrypt();
  const shield = useShield({ address: BNB_PAYROLL.confidentialToken, optimistic: true });
  const setOperator = useConfidentialSetOperator(BNB_PAYROLL.confidentialToken);
  const [mintAmount, setMintAmount] = useState('100');
  const [shieldAmount, setShieldAmount] = useState('100');
  const [fundAmount, setFundAmount] = useState('25');
  const [viewer, setViewer] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [task, setTask] = useState<'prepare' | 'approve' | 'fund' | 'access'>('prepare');

  const underlyingBalance = useReadContract({
    chainId: BNB_TESTNET_CHAIN_ID,
    address: BNB_PAYROLL.underlyingToken,
    abi: USDCMockAbi,
    functionName: 'balanceOf',
    args: [address ?? milestone.sponsor],
    query: { enabled: Boolean(address), refetchInterval: 10_000 },
  });

  const operatorStatus = useConfidentialIsOperator({
    address: BNB_PAYROLL.confidentialToken,
    holder: address,
    spender: BNB_PAYROLL.payroll,
  });

  if (!address || address.toLowerCase() !== milestone.sponsor.toLowerCase()) {
    return (
      <section className={styles.actionPanel}>
        <div className={styles.panelTitle}><WalletCards size={19} /><h2>Sponsor controls</h2></div>
        <p className={styles.muted}>Connect the sponsor wallet to shield funds, approve a short-lived operator, fund escrow, and grant selective decryption access.</p>
      </section>
    );
  }

  const parseAmount = (label: string, value: string) => {
    try {
      const parsed = parseUnits(value, 6);
      if (parsed <= BigInt(0)) throw new Error('zero');
      return parsed;
    } catch {
      throw new Error(`${label} must be a positive USDC amount with at most 6 decimals.`);
    }
  };

  const mint = async () => {
    setActionError(null);
    try {
      await ensureBsc();
      const amount = parseAmount('Mint amount', mintAmount);
      await mintTx.run(() =>
        mintTx.writeContractAsync({
          chainId: BNB_TESTNET_CHAIN_ID,
          address: BNB_PAYROLL.underlyingToken,
          abi: USDCMockAbi,
          functionName: 'mint',
          args: [address, amount],
        }),
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const shieldFunds = async () => {
    setActionError(null);
    try {
      await ensureBsc();
      const amount = parseAmount('Shield amount', shieldAmount);
      await shield.mutateAsync({ amount });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const approveOperator = async () => {
    setActionError(null);
    try {
      await ensureBsc();
      const until = Math.floor(Date.now() / 1000) + 15 * 60;
      await setOperator.mutateAsync({ operator: BNB_PAYROLL.payroll, until });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const fund = async () => {
    setActionError(null);
    try {
      await ensureBsc();
      const amount = parseAmount('Funding amount', fundAmount);
      const encrypted = await encrypt.mutateAsync({
        values: [{ value: amount, type: 'euint64' }],
        contractAddress: BNB_PAYROLL.payroll,
        userAddress: address,
      });
      await fundTx.run(() =>
        fundTx.writeContractAsync({
          chainId: BNB_TESTNET_CHAIN_ID,
          address: BNB_PAYROLL.payroll,
          abi: WeftSealedPayrollAbi,
          functionName: 'fundMilestone',
          args: [milestoneHash, encrypted.encryptedValues[0], encrypted.inputProof],
        }),
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const grantViewer = async (target?: Address) => {
    setActionError(null);
    const recipient = target ?? viewer;
    if (!isAddress(recipient)) {
      setActionError('Enter a valid viewer wallet address.');
      return;
    }
    try {
      await ensureBsc();
      await grantTx.run(() =>
        grantTx.writeContractAsync({
          chainId: BNB_TESTNET_CHAIN_ID,
          address: BNB_PAYROLL.payroll,
          abi: WeftSealedPayrollAbi,
          functionName: 'grantEscrowAccess',
          args: [milestoneHash, recipient as Address],
        }),
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const fundingClosed = now >= Number(milestone.deadline) || milestone.finalized || milestone.released || milestone.refunded;
  const currentTask = fundingClosed ? 'access' : task;

  return (
    <section className={styles.actionPanel} id="sponsor-controls">
      <div className={styles.panelTitle}><WalletCards size={19} /><div><h2>Sponsor controls</h2><p>Prepare shielded liquidity, then move only ciphertext into escrow.</p></div></div>

      <DecryptableTokenBalance key={address} account={address} />

      {!fundingClosed && (
        <div className={styles.taskPick} role="group" aria-label="Sponsor tasks">
          {(['prepare', 'approve', 'fund', 'access'] as const).map((t, i) => (
            <button key={t} type="button" aria-pressed={currentTask === t} onClick={() => setTask(t)}>
              <span>0{i + 1}</span> {t === 'prepare' ? 'Prepare' : t === 'approve' ? 'Approve' : t === 'fund' ? 'Fund' : 'Access'}
            </button>
          ))}
        </div>
      )}

      {currentTask === 'prepare' && !fundingClosed && (
      <div className={styles.stepCard}>
        <div className={styles.stepHeader}><span>1</span><h3>Prepare demo liquidity</h3></div>
        <div className={styles.twoCol}>
          <label>Mock USDC to mint<input inputMode="decimal" value={mintAmount} onChange={(event) => setMintAmount(event.target.value)} /></label>
          <label>Amount to shield<input inputMode="decimal" value={shieldAmount} onChange={(event) => setShieldAmount(event.target.value)} /></label>
        </div>
        <div className={styles.balanceRow}>
          <span>Public USDCMock balance: <strong>{underlyingBalance.data !== undefined ? `${formatUnits(underlyingBalance.data, 6)} USDC` : '—'}</strong></span>
        </div>
        <div className={styles.buttonRow}>
          <button type="button" onClick={mint} disabled={mintTx.isBusy}>{txButtonLabel(mintTx.status, 'Mint test USDC')}</button>
          <button type="button" onClick={shieldFunds} disabled={shield.isPending}>{shield.isPending ? 'Approving + shielding…' : 'Shield into cUSDC'}</button>
        </div>
        <p className={styles.hint}>Privacy caveat: a just-in-time public wrap can reveal the amount. Prefer a pre-shielded treasury balance outside the demo path.</p>
      </div>
      )}

      {currentTask === 'approve' && !fundingClosed && (
      <div className={styles.stepCard}>
        <div className={styles.stepHeader}><span>2</span><h3>Short-lived operator approval</h3>{operatorStatus.data ? <BadgeCheck size={17} className={styles.ok} /> : null}</div>
        <p>
          ERC-7984 operators can move your confidential tokens. This demo grants the payroll contract a deliberately short
          <strong> 15-minute</strong> approval — enough for funding, not a standing allowance.
        </p>
        <p className={styles.hint}>Payroll contract <span className="mono">{BNB_PAYROLL.payroll}</span></p>
        <button type="button" onClick={approveOperator} disabled={setOperator.isPending}>
          <KeyRound size={15} /> {setOperator.isPending ? 'Approving…' : operatorStatus.data ? 'Refresh 15-minute operator approval' : 'Approve payroll for 15 minutes'}
        </button>
      </div>
      )}

      {currentTask === 'fund' && !fundingClosed && (
      <div className={styles.stepCard}>
        <div className={styles.stepHeader}><span>3</span><h3>Encrypt + fund escrow</h3></div>
        <p>Sends the chosen cUSDC amount to the payroll contract {shortHex(BNB_PAYROLL.payroll, 10, 8)} as ciphertext for this work order only.</p>
        <label>Funding amount (cUSDC)<input inputMode="decimal" value={fundAmount} onChange={(event) => setFundAmount(event.target.value)} /></label>
        <button type="button" onClick={fund} disabled={fundTx.isBusy || encrypt.isPending}>
          <LockKeyhole size={15} /> {encrypt.isPending ? 'Generating encrypted input…' : txButtonLabel(fundTx.status, 'Encrypt amount + fund milestone')}
        </button>
      </div>
      )}

      {currentTask === 'access' && (
      <div className={styles.stepCard}>
        <div className={styles.stepHeader}><span>{fundingClosed ? '1' : '4'}</span><h3>Selective escrow disclosure</h3></div>
        <p>
          Granting gives a wallet ACL rights to read the escrow amount. Grant
          only to participants who need to verify funding adequacy — the public
          still sees a ciphertext handle.
        </p>
        <div className={styles.viewerInput}>
          <input className="mono" value={viewer} onChange={(event) => setViewer(event.target.value)} placeholder="Viewer 0x…" spellCheck={false} />
          <button type="button" onClick={() => void grantViewer()} disabled={grantTx.isBusy}>Grant</button>
        </div>
        <div className={styles.quickGrants}>
          <button type="button" onClick={() => void grantViewer(milestone.builder)} disabled={grantTx.isBusy}>
            Grant builder access <span className="mono" title={milestone.builder}>{shortHex(milestone.builder, 10, 8)}</span>
          </button>
          {BNB_PAYROLL.verifiers.map((verifier, index) => (
            <button key={verifier} type="button" onClick={() => void grantViewer(verifier)} disabled={grantTx.isBusy}>
              Grant verifier {index + 1} access <span className="mono" title={verifier}>{shortHex(verifier, 10, 8)}</span>
            </button>
          ))}
        </div>
      </div>
      )}

      {/* transaction feedback stays mounted outside the task cards so switching
          tasks never hides an in-flight write */}
      <div className={styles.txTrail}>
        {(mintTx.isBusy || mintTx.error || mintTx.hash) && (
          <div role={mintTx.isBusy ? 'status' : undefined}>
            <span className={styles.txTrailLabel}>Mint test USDC</span>
            {mintTx.isBusy && <span className={styles.hint}>Submitting…</span>}
            <TxFeedback status={mintTx.status} error={mintTx.error} hash={mintTx.hash} />
          </div>
        )}
        {(shield.isPending || shield.error || shield.data?.txHash) && (
          <div role={shield.isPending ? 'status' : undefined}>
            <span className={styles.txTrailLabel}>Shield into cUSDC</span>
            {shield.isPending && <span className={styles.hint}>Approving + shielding…</span>}
            {shield.data?.txHash && <a className={styles.txLink} href={payrollTxUrl(shield.data.txHash)} target="_blank" rel="noreferrer">Shield transaction <ArrowRight size={13} /></a>}
            {shield.error && <div className={styles.error}>{shield.error.message}</div>}
          </div>
        )}
        {(setOperator.isPending || setOperator.error || setOperator.data?.txHash) && (
          <div role={setOperator.isPending ? 'status' : undefined}>
            <span className={styles.txTrailLabel}>Operator approval</span>
            {setOperator.isPending && <span className={styles.hint}>Approving…</span>}
            {setOperator.data?.txHash && <a className={styles.txLink} href={payrollTxUrl(setOperator.data.txHash)} target="_blank" rel="noreferrer">Operator approval <ArrowRight size={13} /></a>}
            {setOperator.error && <div className={styles.error}>{setOperator.error.message}</div>}
          </div>
        )}
        {(encrypt.isPending || fundTx.isBusy || fundTx.error || fundTx.hash) && (
          <div role={fundTx.isBusy || encrypt.isPending ? 'status' : undefined}>
            <span className={styles.txTrailLabel}>Fund escrow</span>
            {encrypt.isPending && <span className={styles.hint}>Encrypting…</span>}
            {fundTx.isBusy && !encrypt.isPending && <span className={styles.hint}>Submitting…</span>}
            <TxFeedback status={fundTx.status} error={fundTx.error} hash={fundTx.hash} />
          </div>
        )}
        {(grantTx.isBusy || grantTx.error || grantTx.hash) && (
          <div role={grantTx.isBusy ? 'status' : undefined}>
            <span className={styles.txTrailLabel}>Access grant</span>
            {grantTx.isBusy && <span className={styles.hint}>Submitting…</span>}
            <TxFeedback status={grantTx.status} error={grantTx.error} hash={grantTx.hash} />
          </div>
        )}
      </div>

      {(actionError || encrypt.error) && (
        <div className={styles.error}>{actionError || encrypt.error?.message}</div>
      )}
    </section>
  );
}

function VerifierPanel({ milestoneHash, milestone, isVerifier, hasVoted, evidenceRoot, now }: {
  milestoneHash: Hex;
  milestone: PayrollFullMilestone;
  isVerifier: boolean;
  hasVoted: boolean;
  evidenceRoot?: Hex;
  now: number;
}) {
  const { address } = useAccount();
  const ensureBsc = useEnsureBscTestnet();
  const encrypt = useEncrypt();
  const voteTx = usePayrollTx();
  const [approve, setApprove] = useState(true);
  const [confidence, setConfidence] = useState('85');
  const [evidence, setEvidence] = useState('');
  const [ghSnap, setGhSnap] = useState<PullEvidence | null>(null);
  const [ghOpen, setGhOpen] = useState(false);
  const appliedDigest = useRef('');
  const [actionError, setActionError] = useState<string | null>(null);

  // a direct #github link opens the evidence scene for the verifier
  useEffect(() => {
    const read = () => { if (window.location.hash === '#github') setGhOpen(true); };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const votingOpen = now >= Number(milestone.deadline) && !milestone.finalized;

  const submit = async () => {
    setActionError(null);
    if (!address || ghOpen) return;
    const confidenceNumber = Number(confidence);
    if (!Number.isInteger(confidenceNumber) || confidenceNumber < 1 || confidenceNumber > 100) {
      setActionError('Confidence must be a whole number from 1 to 100.');
      return;
    }
    if (!evidence.trim()) {
      setActionError('Enter an evidence URI, hash, or note.');
      return;
    }
    try {
      await ensureBsc();
      const encrypted = await encrypt.mutateAsync({
        values: [
          { value: approve ? BigInt(1) : BigInt(0), type: 'euint32' },
          { value: BigInt(confidenceNumber), type: 'euint32' },
        ],
        contractAddress: BNB_PAYROLL.payroll,
        userAddress: address,
      });
      const root = evidenceRootFromInput(evidence);
      await voteTx.run(() =>
        voteTx.writeContractAsync({
          chainId: BNB_TESTNET_CHAIN_ID,
          address: BNB_PAYROLL.payroll,
          abi: WeftSealedPayrollAbi,
          functionName: 'submitWeightedVerdict',
          args: [
            milestoneHash,
            encrypted.encryptedValues[0],
            encrypted.encryptedValues[1],
            encrypted.inputProof,
            root,
          ],
        }),
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <section className={styles.actionPanel} id="verifier-controls">
      <div className={styles.panelTitle}><Bot size={19} /><div><h2>Verifier controls</h2><p>Independent judgment stays encrypted; only evidence roots and timing are public.</p></div></div>

      {!isVerifier && (
        <div className={styles.emptyState}>
          <LockKeyhole size={18} />
          <p>{address ? 'The connected wallet is not in the demo verifier registry.' : 'Connect a registered verifier wallet to submit a sealed verdict.'}</p>
        </div>
      )}

      {isVerifier && hasVoted && (
        <div className={styles.successBox}>
          <CheckCircle2 size={17} /> Ballot already submitted. Evidence root: <span className="mono">{shortHex(evidenceRoot, 10, 8)}</span>
        </div>
      )}

      {isVerifier && !hasVoted && milestone.finalized && (
        <div className={styles.emptyState}><Vote size={18} /><p>Voting is closed for this milestone.</p></div>
      )}

      {isVerifier && !hasVoted && !milestone.finalized && (
        <>
          {!votingOpen && (
            <div className={styles.waitBox}>
              <Clock3 size={17} /> Voting opens in {formatCountdown(Number(milestone.deadline) - now)}. Use the time to inspect evidence and escrow funding.
            </div>
          )}
          <div className={styles.voteChoice} role="group" aria-label="Completion verdict">
            <button type="button" className={approve ? styles.voteActive : ''} aria-pressed={approve} onClick={() => setApprove(true)}><CheckCircle2 size={16} /> Complete</button>
            <button type="button" className={!approve ? styles.voteActiveDanger : ''} aria-pressed={!approve} onClick={() => setApprove(false)}><XCircle size={16} /> Not complete</button>
          </div>
          <label className={styles.fieldLabel}>Encrypted confidence: {confidence}/100
            <input type="range" min="1" max="100" value={confidence} onChange={(event) => setConfidence(event.target.value)} />
          </label>

          {/* GitHub evidence is a separate scene; the component stays mounted so
              a loaded snapshot survives a round trip */}
          <div hidden={ghOpen}>
            <button type="button" className={styles.ghostBtn} onClick={() => setGhOpen(true)}>
              <GitPullRequest size={14} /> Check GitHub evidence
            </button>
            <label className={styles.fieldLabel}>Evidence URI or note (public root only)
              <textarea value={evidence} onChange={(event) => {
                appliedDigest.current = '';
                setEvidence(event.target.value);
              }} rows={3} />
            </label>
          </div>
          <div hidden={!ghOpen}>
            <GitHubEvidence onChange={(m) => {
              setGhSnap(m);
              if (!m && appliedDigest.current && evidence === appliedDigest.current) {
                setEvidence('');
                appliedDigest.current = '';
              }
            }} />
            {ghSnap && (
              <button type="button" className={styles.ghostBtn} onClick={() => {
                const d = evidenceDigest(ghSnap);
                appliedDigest.current = d;
                setEvidence(d);
                setGhOpen(false);
              }}>
                Use manifest digest <span className="mono">{evidenceDigest(ghSnap)}</span>
              </button>
            )}
            <button type="button" className={styles.ghostBtn} onClick={() => setGhOpen(false)}>
              Enter evidence manually
            </button>
          </div>
          <div className={styles.rootPreview}>{evidence.trim() ? <>Evidence root <span className="mono">{shortHex(evidenceRootFromInput(evidence), 10, 8)}</span></> : 'No evidence selected'}</div>
          <button className={styles.primaryAction} type="button" onClick={submit} disabled={!votingOpen || voteTx.isBusy || encrypt.isPending || ghOpen}>
            <Vote size={16} /> {encrypt.isPending ? 'Encrypting ballot + confidence…' : txButtonLabel(voteTx.status, votingOpen ? 'Submit encrypted verdict' : 'Wait for evidence deadline')}
          </button>
          <TxFeedback status={voteTx.status} error={voteTx.error} hash={voteTx.hash} />
          {(actionError || encrypt.error) && <div className={styles.error}>{actionError || encrypt.error?.message}</div>}
        </>
      )}
    </section>
  );
}

function SettlementPanel({ milestoneHash, milestone, now, onSettled }: { milestoneHash: Hex; milestone: PayrollFullMilestone; now: number; onSettled?: (hash: Hex) => void }) {
  const ensureBsc = useEnsureBscTestnet();
  const decryptPublic = useDecryptPublicValues();
  const confirmTx = usePayrollTx();
  const settleTx = usePayrollTx();
  const [actionError, setActionError] = useState<string | null>(null);
  const [clearVerdict, setClearVerdict] = useState<string | null>(null);
  const timeoutRefundOpen = !milestone.finalized && now >= Number(milestone.deadline) + 7 * 86_400;

  const confirm = async () => {
    setActionError(null);
    try {
      await ensureBsc();
      const decrypted = await decryptPublic.mutateAsync([milestone.verifiedHandle]);
      const clear = decrypted.clearValues[milestone.verifiedHandle] ?? Object.values(decrypted.clearValues)[0];
      setClearVerdict(String(clear));
      await confirmTx.run(() =>
        confirmTx.writeContractAsync({
          chainId: BNB_TESTNET_CHAIN_ID,
          address: BNB_PAYROLL.payroll,
          abi: WeftSealedPayrollAbi,
          functionName: 'confirmResult',
          args: [milestoneHash, decrypted.abiEncodedClearValues, decrypted.decryptionProof],
        }),
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const settle = async (fn: 'release' | 'refund') => {
    setActionError(null);
    try {
      await ensureBsc();
      const hash = await settleTx.run(() =>
        settleTx.writeContractAsync({
          chainId: BNB_TESTNET_CHAIN_ID,
          address: BNB_PAYROLL.payroll,
          abi: WeftSealedPayrollAbi,
          functionName: fn,
          args: [milestoneHash],
        }),
      );
      // once settled the panel unmounts — hand the confirmed hash to the
      // parent so the receipt keeps its proof link
      if (hash) onSettled?.(hash);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const canConfirm = milestone.finalized && !milestone.resultConfirmed;
  const canRelease = milestone.resultConfirmed && milestone.resultVerified && !milestone.released;
  const canRefund = (milestone.resultConfirmed && !milestone.resultVerified && !milestone.refunded) || timeoutRefundOpen;

  return (
    <section className={styles.actionPanel} id="settlement">
      <div className={styles.panelTitle}><FileSearch size={19} /><div><h2>Proof-carrying settlement</h2><p>The KMS signs only the final boolean. The contract verifies that proof before release.</p></div></div>

      <div className={styles.settlementState}>
        <div><span>Final verdict ciphertext</span><code className="mono">{shortHex(milestone.verifiedHandle, 14, 12)}</code></div>
        <div><span>Plaintext result</span><strong>{milestone.resultConfirmed ? (milestone.resultVerified ? 'verified' : 'rejected') : clearVerdict ?? 'not confirmed'}</strong></div>
      </div>

      <div className={styles.buttonColumn}>
        {canConfirm && (
          <button type="button" onClick={confirm} disabled={decryptPublic.isPending || confirmTx.isBusy}>
            <UnlockKeyhole size={15} /> {decryptPublic.isPending ? 'Requesting KMS proof…' : txButtonLabel(confirmTx.status, 'Public-decrypt verdict + confirm onchain')}
          </button>
        )}
        {canRelease && (
          <button type="button" className={styles.releaseButton} onClick={() => void settle('release')} disabled={settleTx.isBusy}>
            <Coins size={15} /> {txButtonLabel(settleTx.status, 'Release encrypted payout splits')}
          </button>
        )}
        {canRefund && !milestone.released && (
          <button type="button" className={styles.refundButton} onClick={() => void settle('refund')} disabled={settleTx.isBusy}>
            <XCircle size={15} /> {txButtonLabel(settleTx.status, 'Refund encrypted escrow')}
          </button>
        )}
        {!canConfirm && !canRelease && !canRefund && (
          <div className={styles.emptyState}>
            {milestone.released ? <><CheckCircle2 size={17} /><p>Encrypted payout split has been released.</p></> :
             milestone.refunded ? <><CheckCircle2 size={17} /><p>Encrypted escrow has been refunded.</p></> :
             !milestone.finalized ? <><Clock3 size={17} /><p>Settlement unlocks after all verifier ballots finalize the milestone.</p></> :
             <><Clock3 size={17} /><p>No settlement action is currently available.</p></>}
          </div>
        )}
      </div>

      <TxFeedback status={confirmTx.status} error={confirmTx.error} hash={confirmTx.hash} />
      <TxFeedback status={settleTx.status} error={settleTx.error} hash={settleTx.hash} />
      {(actionError || decryptPublic.error) && <div className={styles.error}>{actionError || decryptPublic.error?.message}</div>}
    </section>
  );
}

function CiphertextPanel({ milestone, viewers, canDecrypt }: { milestone: PayrollFullMilestone; viewers: Address[]; canDecrypt: boolean }) {
  const { address } = useAccount();
  const [decryptRequested, setDecryptRequested] = useState(false);
  const permit = useHasPermit({ contractAddresses: [BNB_PAYROLL.payroll] });
  const grantPermit = useGrantPermit();
  const inputs = useMemo(() => (
    isZeroHandle(milestone.escrowedAmountHandle)
      ? []
      : [{ encryptedValue: milestone.escrowedAmountHandle, contractAddress: BNB_PAYROLL.payroll }]
  ), [milestone.escrowedAmountHandle]);
  const decrypt = useDecryptValues(inputs, { enabled: canDecrypt && decryptRequested && permit.data === true && inputs.length > 0 });
  const clearEscrow = decrypt.data?.[milestone.escrowedAmountHandle];
  const escrowAmount = clearEscrow === undefined ? undefined : BigInt(String(clearEscrow));

  const decryptEscrow = async () => {
    if (permit.data !== true) await grantPermit.mutateAsync([BNB_PAYROLL.payroll]);
    setDecryptRequested(true);
    if (decryptRequested) await decrypt.refetch();
  };

  return (
    <section className={styles.cipherPanel}>
      <div className={styles.panelTitle}><EyeOff size={19} /><div><h2>Ciphertext inspector</h2><p>Handles are commitments to encrypted state — useful for audit, useless as plaintext.</p></div></div>
      <div className={styles.handleGrid}>
        <div className={styles.handleCard}>
          <span>Escrowed amount</span>
          <code className="mono">{shortHex(milestone.escrowedAmountHandle, 14, 12)}</code>
          <small>{isZeroHandle(milestone.escrowedAmountHandle) ? 'zero/unfunded handle' : 'user-decryptable only for ACL-granted participants'}</small>
        </div>
        <div className={styles.handleCard}>
          <span>Verified votes</span>
          <code className="mono">{shortHex(milestone.verifiedVotesHandle, 14, 12)}</code>
          <small>never publicly decrypted</small>
        </div>
        <div className={styles.handleCard}>
          <span>Weighted tally</span>
          <code className="mono">{shortHex(milestone.weightedTallyHandle, 14, 12)}</code>
          <small>never publicly decrypted</small>
        </div>
        <div className={styles.handleCard}>
          <span>Final verdict</span>
          <code className="mono">{shortHex(milestone.verifiedHandle, 14, 12)}</code>
          <small>made publicly decryptable only after voting closes</small>
        </div>
      </div>

      {canDecrypt && (
      <div className={styles.decryptBox}>
        <div>
          <span>Authorized escrow decryption</span>
          <strong>{decryptRequested && permit.data === true && escrowAmount !== undefined ? formatUsdc(escrowAmount) : 'encrypted'}</strong>
        </div>
        <button type="button" onClick={() => void decryptEscrow().catch(() => undefined)} disabled={grantPermit.isPending || decrypt.isFetching || inputs.length === 0}>
          {grantPermit.isPending || decrypt.isFetching ? <RefreshCw size={14} className={styles.spin} /> : <Eye size={14} />}
          {permit.data === true ? 'Decrypt escrow' : 'Authorize + decrypt escrow'}
        </button>
      </div>
      )}
      {canDecrypt && (grantPermit.error || decrypt.error) && (
        <div className={styles.error}>{grantPermit.error?.message || decrypt.error?.message}</div>
      )}
      {address && !viewers.some((viewer) => viewer.toLowerCase() === address.toLowerCase()) && address.toLowerCase() !== milestone.sponsor.toLowerCase() && (
        <p className={styles.hint}>The connected wallet has not been granted escrow access. Decryption should fail even if a permit signature exists — the ACL is enforced onchain.</p>
      )}

      <h3>Granted escrow viewers</h3>
      {viewers.length ? (
        <div className={styles.viewerList}>
          {viewers.map((viewer) => <a key={viewer} className="mono" href={payrollAddressUrl(viewer)} target="_blank" rel="noreferrer">{shortHex(viewer, 10, 8)}</a>)}
        </div>
      ) : <p className={styles.muted}>No additional viewers granted yet.</p>}
    </section>
  );
}

export function PayrollCockpit({ milestoneHash }: { milestoneHash: Hex }) {
  const { address, isConnected } = useAccount();
  const now = useNowSeconds();
  const data = useSealedPayrollData(milestoneHash);
  const [metadata, setMetadata] = useState<StoredPayrollMetadata | null>(null);
  const [settledTxHash, setSettledTxHash] = useState<Hex | undefined>();
  const [view, setView] = useState<'receipt' | 'terms' | 'privacy' | 'cipher'>('receipt');
  const viewHead = useRef<HTMLHeadingElement>(null);
  const defaultWrap = useRef<HTMLDivElement>(null);
  const mountedView = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setMetadata(recallPayrollMetadata(milestoneHash)), 0);
    return () => window.clearTimeout(timer);
  }, [milestoneHash]);

  useEffect(() => {
    if (!mountedView.current) { mountedView.current = true; return; }
    if (view === 'receipt') defaultWrap.current?.querySelector('h1')?.focus({ preventScroll: true });
    else viewHead.current?.focus();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [view]);

  if (data.isLoading) {
    return (
      <div className={styles.loading}><RefreshCw size={18} className={styles.spin} /> Reading encrypted milestone state from BSC testnet…</div>
    );
  }

  if (data.error && !data.milestone) {
    return (
      <div className={styles.notFound}>
        <h1>Receipt unreadable right now</h1>
        <p>The BSC testnet RPC did not answer. This is a transport failure, not proof the milestone is missing.</p>
        <p className={styles.error}>{data.error.message}</p>
        <button type="button" className={styles.ctaGhost} onClick={() => void data.refetch()}>
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  if (!data.milestone) {
    return (
      <div className={styles.notFound}>
        <h1>Milestone not found</h1>
        <p>No sealed payroll milestone exists at <span className="mono">{shortHex(milestoneHash, 14, 12)}</span> on the deployed BSC testnet contract.</p>
        <Link href="/confidential/payroll" className={styles.primaryLink}>Create a sealed payroll milestone</Link>
      </div>
    );
  }

  const milestone = data.milestone;
  const funded = !isZeroHandle(milestone.escrowedAmountHandle);
  const phase = payrollPhase(milestone, funded, now);
  const settled = milestone.released || milestone.refunded;
  const isSponsor = Boolean(address && address.toLowerCase() === milestone.sponsor.toLowerCase());
  const isBuilder = Boolean(address && address.toLowerCase() === milestone.builder.toLowerCase());
  const isViewer = Boolean(address && data.viewers.some((v) => v.toLowerCase() === address.toLowerCase()));
  const isPayee = Boolean(address && data.splits.some((s) => s.wallet.toLowerCase() === address.toLowerCase()));
  const canDecryptEscrow = isConnected && funded && !settled && (isSponsor || isViewer);
  const showOwnBalance = (isPayee && !isSponsor) || (isSponsor && settled);
  const settlementOpen = !settled && (milestone.finalized || now >= Number(milestone.deadline) + 7 * 86_400);

  const viewTitle = view === 'terms' ? 'Public terms & splits' : view === 'privacy' ? 'Privacy & access' : view === 'cipher' ? 'Ciphertext inspector' : '';
  const canSignRoles = isConnected && ((isSponsor && !settled) || (data.isVerifier && !settled) || settlementOpen);

  return (
    <>
      <NetworkBanner />

      {/* read errors and settlement receipts stay visible above the view switch */}
      {data.error && (
        <div className={styles.networkBanner}>
          <span>Some chain reads failed — showing the last complete snapshot.</span>
          <button type="button" onClick={() => void data.refetch()}><RefreshCw size={12} /> Retry</button>
        </div>
      )}

      {settledTxHash && (
        <a className={styles.txLink} href={payrollTxUrl(settledTxHash)} target="_blank" rel="noreferrer">
          Settlement transaction confirmed on BscScan <ArrowRight size={13} />
        </a>
      )}

      {view !== 'receipt' && (
        <section aria-label={viewTitle}>
          <button type="button" className={styles.backBtn} onClick={() => setView(view === 'cipher' ? 'privacy' : 'receipt')}>
            <ChevronLeft size={14} /> {view === 'cipher' ? 'Back to privacy & access' : 'Back to receipt'}
          </button>
          <h1 ref={viewHead} tabIndex={-1} className={styles.viewHead}>{viewTitle}</h1>
          {view === 'terms' && (
            <TermsView
              splits={data.splits}
              milestone={milestone}
              milestoneHash={milestoneHash}
              maxVerifiers={data.maxVerifiers}
              quorum={data.quorum}
              weightedThreshold={data.weightedThreshold}
              metadata={metadata}
            />
          )}
          {view === 'privacy' && (
            <>
              <PrivacyLens isSponsor={isSponsor} isBuilder={isBuilder} isVerifier={data.isVerifier} />
              <p><button type="button" className={styles.textAction} onClick={() => setView('cipher')}>
                Inspect ciphertext <ArrowRight size={13} />
              </button></p>
            </>
          )}
          {view === 'cipher' && (
            <CiphertextPanel
              key={`${milestoneHash}:${address ?? 'anon'}:${milestone.escrowedAmountHandle}`}
              milestone={milestone}
              viewers={data.viewers}
              canDecrypt={canDecryptEscrow}
            />
          )}
        </section>
      )}

      <div hidden={view !== 'receipt'} ref={defaultWrap}>
        <ReceiptHero
          milestoneHash={milestoneHash}
          milestone={milestone}
          phase={phase}
          now={now}
          maxVerifiers={data.maxVerifiers}
          quorum={data.quorum}
          weightedThreshold={data.weightedThreshold}
          metadata={metadata}
        />

        {!isConnected && (
          <div className={styles.connectNotice}>
            <WalletCards size={18} /> Read-only inspection works without a wallet. Connect a sponsor, verifier, or observer wallet for actions.
          </div>
        )}

        <p className={styles.viewLinks}>
          <button type="button" className={styles.textAction} onClick={() => setView('terms')}>Public terms &amp; splits <ArrowRight size={13} /></button>
          <button type="button" className={styles.textAction} onClick={() => setView('privacy')}>Privacy &amp; access <ArrowRight size={13} /></button>
        </p>

        {canSignRoles && address && (
          <dl className={styles.termList}>
            <div><dt>Connected wallet</dt><dd className="mono">{address}</dd></div>
            <div><dt>Sponsor</dt><dd className="mono">{milestone.sponsor}</dd></div>
            <div><dt>Builder</dt><dd className="mono">{milestone.builder}</dd></div>
            <div><dt>Evidence deadline</dt><dd>{new Date(Number(milestone.deadline) * 1000).toLocaleString()}</dd></div>
            {data.splits.length
              ? data.splits.map((sp, i) => (
                <div key={i}>
                  <dt>Recipient {i + 1}</dt>
                  <dd><span className="mono">{sp.wallet}</span> · {(sp.shareBps / 100).toFixed(2)}%</dd>
                </div>
              ))
              : <div><dt>Recipients</dt><dd>No split data available</dd></div>}
          </dl>
        )}

        <div className={styles.actionGrid}>
          {isConnected && isSponsor && !settled && <SponsorPanel milestoneHash={milestoneHash} milestone={milestone} now={now} />}
          {isConnected && data.isVerifier && !settled && (
            <VerifierPanel
              milestoneHash={milestoneHash}
              milestone={milestone}
              isVerifier={data.isVerifier}
              hasVoted={data.hasVoted}
              evidenceRoot={data.evidenceRoot}
              now={now}
            />
          )}
          {isConnected && settlementOpen && (
            <SettlementPanel milestoneHash={milestoneHash} milestone={milestone} now={now} onSettled={setSettledTxHash} />
          )}
        </div>

        {isConnected && showOwnBalance && address && (
          <section className={styles.actionPanel}>
            <div className={styles.panelTitle}>
              <WalletCards size={19} />
              <div><h2>Your token balance</h2><p>Your own cUSDC balance — not the individual payout, which stays encrypted.</p></div>
            </div>
            <DecryptableTokenBalance key={address} account={address} />
          </section>
        )}
      </div>
    </>
  );
}
