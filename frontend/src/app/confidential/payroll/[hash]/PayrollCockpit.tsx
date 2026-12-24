'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bot,
  CheckCircle2,
  Clock3,
  Coins,
  Eye,
  EyeOff,
  FileSearch,
  KeyRound,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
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
import styles from './cockpit.module.css';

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

function OverviewPanel({
  milestoneHash,
  milestone,
  splits,
  phase,
  now,
  maxVerifiers,
  quorum,
  weightedThreshold,
  metadata,
}: {
  milestoneHash: Hex;
  milestone: PayrollFullMilestone;
  splits: PayrollSplitInput[];
  phase: string;
  now: number;
  maxVerifiers?: number;
  quorum?: number;
  weightedThreshold?: number;
  metadata: StoredPayrollMetadata | null;
}) {
  const deadline = Number(milestone.deadline);
  const untilDeadline = deadline - now;
  const date = new Date(deadline * 1000).toLocaleString();

  return (
    <section className={styles.overview}>
      <div className={styles.overviewMain}>
        <div className={styles.crumbRow}>
          <Link href="/confidential/payroll" className={styles.backLink}><ArrowLeft size={14} /> Sealed payroll</Link>
          <span className={`${styles.phase} ${styles[`phase_${phase}`] || ''}`}>{payrollPhaseLabel(phase)}</span>
        </div>
        <h1>{metadata?.title ?? 'Confidential payroll milestone'}</h1>
        {metadata?.note && <p className={styles.note}>{metadata.note}</p>}
        <div className={styles.hashLine}>
          <span>Milestone</span>
          <a className="mono" href={`${BSC_TESTNET_SCAN}/readContract?a=${BNB_PAYROLL.payroll}`} target="_blank" rel="noreferrer">{shortHex(milestoneHash, 14, 12)}</a>
        </div>
        <div className={styles.statGrid}>
          <div className={styles.stat}><Clock3 size={17} /><span>Voting opens</span><strong>{untilDeadline > 0 ? `in ${formatCountdown(untilDeadline)}` : 'open now'}</strong><small>{date}</small></div>
          <div className={styles.stat}><Vote size={17} /><span>Verifier ballots</span><strong>{milestone.verifierCount}{maxVerifiers ? ` / ${maxVerifiers}` : ''}</strong><small>{quorum ?? '—'}-of-{maxVerifiers ?? '—'} binary quorum · weighted threshold {weightedThreshold ?? '—'}</small></div>
          <div className={styles.stat}><Coins size={17} /><span>Escrow amount</span><strong>encrypted</strong><small>visible only to sponsor-approved viewers</small></div>
          <div className={styles.stat}><ShieldCheck size={17} /><span>Final disclosure</span><strong>{milestone.resultConfirmed ? (milestone.resultVerified ? 'verified' : 'rejected') : 'one boolean'}</strong><small>ballots and confidence never become plaintext</small></div>
        </div>
      </div>
      <aside className={styles.overviewSide}>
        <h2>Public terms</h2>
        <dl className={styles.termList}>
          <div><dt>Sponsor</dt><dd><a className="mono" href={payrollAddressUrl(milestone.sponsor)} target="_blank" rel="noreferrer">{shortHex(milestone.sponsor, 10, 8)}</a></dd></div>
          <div><dt>Builder</dt><dd><a className="mono" href={payrollAddressUrl(milestone.builder)} target="_blank" rel="noreferrer">{shortHex(milestone.builder, 10, 8)}</a></dd></div>
          <div><dt>Created</dt><dd>{new Date(Number(milestone.createdAt) * 1000).toLocaleString()}</dd></div>
          <div><dt>Metadata root</dt><dd className="mono">{shortHex(milestone.metadataHash, 10, 8)}</dd></div>
          <div><dt>Evidence root</dt><dd className="mono">{isZeroHandle(milestone.finalEvidenceRoot) ? 'not finalized' : shortHex(milestone.finalEvidenceRoot, 10, 8)}</dd></div>
        </dl>
        <h3>Split table</h3>
        <div className={styles.splitList}>
          {splits.map((split) => (
            <div key={split.wallet} className={styles.splitItem}>
              <a className="mono" href={payrollAddressUrl(split.wallet)} target="_blank" rel="noreferrer">{shortHex(split.wallet, 10, 8)}</a>
              <strong>{(split.shareBps / 100).toFixed(2)}%</strong>
            </div>
          ))}
        </div>
      </aside>
    </section>
  );
}

function PrivacyLens({ isSponsor, isBuilder, isVerifier }: { isSponsor: boolean; isBuilder: boolean; isVerifier: boolean }) {
  return (
    <section className={styles.lens}>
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
            <li>Cannot infer funded amount, individual ballots, confidence, weighted tally, payout or refund amount.</li>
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
    </section>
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
        <strong>{balance.data !== undefined ? formatUsdc(balance.data) : 'encrypted'}</strong>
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

  return (
    <section className={styles.actionPanel} id="sponsor-controls">
      <div className={styles.panelTitle}><WalletCards size={19} /><div><h2>Sponsor controls</h2><p>Prepare shielded liquidity, then move only ciphertext into escrow.</p></div></div>

      <div className={styles.stepCard}>
        <div className={styles.stepHeader}><span>1</span><h3>Prepare demo liquidity</h3></div>
        <div className={styles.twoCol}>
          <label>Mock USDC to mint<input inputMode="decimal" value={mintAmount} onChange={(event) => setMintAmount(event.target.value)} /></label>
          <label>Amount to shield<input inputMode="decimal" value={shieldAmount} onChange={(event) => setShieldAmount(event.target.value)} /></label>
        </div>
        <div className={styles.balanceRow}>
          <span>Public USDCMock balance: <strong>{underlyingBalance.data !== undefined ? `${formatUnits(underlyingBalance.data, 6)} USDC` : '—'}</strong></span>
        </div>
        <DecryptableTokenBalance account={address} />
        <div className={styles.buttonRow}>
          <button type="button" onClick={mint} disabled={mintTx.isBusy}>{txButtonLabel(mintTx.status, 'Mint test USDC')}</button>
          <button type="button" onClick={shieldFunds} disabled={shield.isPending}>{shield.isPending ? 'Approving + shielding…' : 'Shield into cUSDC'}</button>
        </div>
        <TxFeedback status={mintTx.status} error={mintTx.error} hash={mintTx.hash} />
        {shield.data?.txHash && <a className={styles.txLink} href={payrollTxUrl(shield.data.txHash)} target="_blank" rel="noreferrer">Shield transaction <ArrowRight size={13} /></a>}
        <p className={styles.hint}>Privacy caveat: a just-in-time public wrap can reveal the amount. Prefer a pre-shielded treasury balance outside the demo path.</p>
      </div>

      <div className={styles.stepCard}>
        <div className={styles.stepHeader}><span>2</span><h3>Short-lived operator approval</h3>{operatorStatus.data ? <BadgeCheck size={17} className={styles.ok} /> : null}</div>
        <p>
          ERC-7984 operators can move your confidential tokens. This demo grants the payroll contract a deliberately short
          <strong> 15-minute</strong> approval — enough for funding, not a standing allowance.
        </p>
        <button type="button" onClick={approveOperator} disabled={setOperator.isPending}>
          <KeyRound size={15} /> {setOperator.isPending ? 'Approving…' : operatorStatus.data ? 'Refresh 15-minute operator approval' : 'Approve payroll for 15 minutes'}
        </button>
        {setOperator.data?.txHash && <a className={styles.txLink} href={payrollTxUrl(setOperator.data.txHash)} target="_blank" rel="noreferrer">Operator approval <ArrowRight size={13} /></a>}
      </div>

      <div className={styles.stepCard}>
        <div className={styles.stepHeader}><span>3</span><h3>Encrypt + fund escrow</h3></div>
        <label>Funding amount (cUSDC)<input inputMode="decimal" value={fundAmount} onChange={(event) => setFundAmount(event.target.value)} /></label>
        <button type="button" onClick={fund} disabled={fundTx.isBusy || encrypt.isPending || fundingClosed}>
          <LockKeyhole size={15} /> {encrypt.isPending ? 'Generating encrypted input…' : txButtonLabel(fundTx.status, fundingClosed ? 'Funding closed' : 'Encrypt amount + fund milestone')}
        </button>
        <TxFeedback status={fundTx.status} error={fundTx.error} hash={fundTx.hash} />
      </div>

      <div className={styles.stepCard}>
        <div className={styles.stepHeader}><span>4</span><h3>Selective escrow disclosure</h3></div>
        <p>Grant ACL rights only to participants who need to verify funding adequacy. The public still sees a ciphertext handle.</p>
        <div className={styles.viewerInput}>
          <input className="mono" value={viewer} onChange={(event) => setViewer(event.target.value)} placeholder="Viewer 0x…" spellCheck={false} />
          <button type="button" onClick={() => void grantViewer()} disabled={grantTx.isBusy}>Grant</button>
        </div>
        <div className={styles.quickGrants}>
          <button type="button" onClick={() => void grantViewer(milestone.builder)} disabled={grantTx.isBusy}>Grant builder</button>
          {BNB_PAYROLL.verifiers.map((verifier, index) => (
            <button key={verifier} type="button" onClick={() => void grantViewer(verifier)} disabled={grantTx.isBusy}>Verifier {index + 1}</button>
          ))}
        </div>
        <TxFeedback status={grantTx.status} error={grantTx.error} hash={grantTx.hash} />
      </div>

      {(actionError || encrypt.error || shield.error || setOperator.error) && (
        <div className={styles.error}>{actionError || encrypt.error?.message || shield.error?.message || setOperator.error?.message}</div>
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
  const [evidence, setEvidence] = useState('ipfs://evidence-bundle-or-0g-storage-reference');
  const [actionError, setActionError] = useState<string | null>(null);
  const votingOpen = now >= Number(milestone.deadline) && !milestone.finalized;

  const submit = async () => {
    setActionError(null);
    if (!address) return;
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
          <div className={styles.voteChoice} role="radiogroup" aria-label="Completion verdict">
            <button type="button" className={approve ? styles.voteActive : ''} onClick={() => setApprove(true)}><CheckCircle2 size={16} /> Complete</button>
            <button type="button" className={!approve ? styles.voteActiveDanger : ''} onClick={() => setApprove(false)}><XCircle size={16} /> Not complete</button>
          </div>
          <label className={styles.fieldLabel}>Encrypted confidence: {confidence}/100
            <input type="range" min="1" max="100" value={confidence} onChange={(event) => setConfidence(event.target.value)} />
          </label>
          <label className={styles.fieldLabel}>Evidence URI or note (public root only)
            <textarea value={evidence} onChange={(event) => setEvidence(event.target.value)} rows={3} />
          </label>
          <div className={styles.rootPreview}>Evidence root <span className="mono">{shortHex(evidenceRootFromInput(evidence || 'empty'), 10, 8)}</span></div>
          <button className={styles.primaryAction} type="button" onClick={submit} disabled={!votingOpen || voteTx.isBusy || encrypt.isPending}>
            <Vote size={16} /> {encrypt.isPending ? 'Encrypting ballot + confidence…' : txButtonLabel(voteTx.status, votingOpen ? 'Submit encrypted verdict' : 'Wait for evidence deadline')}
          </button>
          <TxFeedback status={voteTx.status} error={voteTx.error} hash={voteTx.hash} />
          {(actionError || encrypt.error) && <div className={styles.error}>{actionError || encrypt.error?.message}</div>}
        </>
      )}
    </section>
  );
}

function SettlementPanel({ milestoneHash, milestone, now }: { milestoneHash: Hex; milestone: PayrollFullMilestone; now: number }) {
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
      await settleTx.run(() =>
        settleTx.writeContractAsync({
          chainId: BNB_TESTNET_CHAIN_ID,
          address: BNB_PAYROLL.payroll,
          abi: WeftSealedPayrollAbi,
          functionName: fn,
          args: [milestoneHash],
        }),
      );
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

function CiphertextPanel({ milestone, viewers }: { milestone: PayrollFullMilestone; viewers: Address[] }) {
  const { address } = useAccount();
  const [decryptRequested, setDecryptRequested] = useState(false);
  const permit = useHasPermit({ contractAddresses: [BNB_PAYROLL.payroll] });
  const grantPermit = useGrantPermit();
  const inputs = useMemo(() => (
    isZeroHandle(milestone.escrowedAmountHandle)
      ? []
      : [{ encryptedValue: milestone.escrowedAmountHandle, contractAddress: BNB_PAYROLL.payroll }]
  ), [milestone.escrowedAmountHandle]);
  const decrypt = useDecryptValues(inputs, { enabled: decryptRequested && inputs.length > 0 });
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

      <div className={styles.decryptBox}>
        <div>
          <span>Authorized escrow decryption</span>
          <strong>{escrowAmount !== undefined ? formatUsdc(escrowAmount) : 'encrypted'}</strong>
        </div>
        <button type="button" onClick={() => void decryptEscrow().catch(() => undefined)} disabled={grantPermit.isPending || decrypt.isFetching || inputs.length === 0}>
          {grantPermit.isPending || decrypt.isFetching ? <RefreshCw size={14} className={styles.spin} /> : <Eye size={14} />}
          {permit.data === true ? 'Decrypt escrow' : 'Authorize + decrypt escrow'}
        </button>
      </div>
      {(grantPermit.error || decrypt.error) && (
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

  useEffect(() => {
    const timer = window.setTimeout(() => setMetadata(recallPayrollMetadata(milestoneHash)), 0);
    return () => window.clearTimeout(timer);
  }, [milestoneHash]);

  if (data.isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}><RefreshCw size={18} className={styles.spin} /> Reading encrypted milestone state from BSC testnet…</div>
      </div>
    );
  }

  if (!data.milestone) {
    return (
      <div className={styles.page}>
        <div className={styles.notFound}>
          <h1>Milestone not found</h1>
          <p>No sealed payroll milestone exists at <span className="mono">{shortHex(milestoneHash, 14, 12)}</span> on the deployed BSC testnet contract.</p>
          <Link href="/confidential/payroll" className={styles.primaryLink}>Create a sealed payroll milestone</Link>
        </div>
      </div>
    );
  }

  const milestone = data.milestone;
  const funded = !isZeroHandle(milestone.escrowedAmountHandle);
  const phase = payrollPhase(milestone, funded, now);
  const isSponsor = Boolean(address && address.toLowerCase() === milestone.sponsor.toLowerCase());
  const isBuilder = Boolean(address && address.toLowerCase() === milestone.builder.toLowerCase());

  return (
    <div className={styles.page}>
      <NetworkBanner />
      <OverviewPanel
        milestoneHash={milestoneHash}
        milestone={milestone}
        splits={data.splits}
        phase={phase}
        now={now}
        maxVerifiers={data.maxVerifiers}
        quorum={data.quorum}
        weightedThreshold={data.weightedThreshold}
        metadata={metadata}
      />
      <PrivacyLens isSponsor={isSponsor} isBuilder={isBuilder} isVerifier={data.isVerifier} />
      {!isConnected && (
        <div className={styles.connectNotice}>
          <WalletCards size={18} /> Connect a sponsor, builder, verifier, or observer wallet. Read-only inspection works without signing.
        </div>
      )}
      <div className={styles.actionGrid}>
        <SponsorPanel milestoneHash={milestoneHash} milestone={milestone} now={now} />
        <VerifierPanel
          milestoneHash={milestoneHash}
          milestone={milestone}
          isVerifier={data.isVerifier}
          hasVoted={data.hasVoted}
          evidenceRoot={data.evidenceRoot}
          now={now}
        />
        <SettlementPanel milestoneHash={milestoneHash} milestone={milestone} now={now} />
      </div>
      <CiphertextPanel milestone={milestone} viewers={data.viewers} />
    </div>
  );
}
