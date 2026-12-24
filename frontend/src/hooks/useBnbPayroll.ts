'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useAccount,
  useChainId,
  usePublicClient,
  useReadContract,
  useSwitchChain,
  useWriteContract,
} from 'wagmi';
import type { Address, Hex } from 'viem';
import {
  BNB_PAYROLL,
  BNB_TESTNET_CHAIN_ID,
  VerifierRegistryBnbAbi,
  WeftSealedPayrollAbi,
  normalizePayrollCore,
  type PayrollCore,
  type PayrollSplitInput,
  ZERO_ADDRESS,
} from '@/lib/bnbPayroll';

export type PayrollFullMilestone = PayrollCore & {
  metadataHash: Hex;
  createdAt: bigint;
  escrowedAmountHandle: Hex;
  verifiedVotesHandle: Hex;
  weightedTallyHandle: Hex;
  verifiedHandle: Hex;
  finalEvidenceRoot: Hex;
};

function tupleGet(data: unknown, key: string, index: number) {
  if (Array.isArray(data)) return data[index];
  return (data as Record<string, unknown> | null)?.[key] ?? (data as Record<string, unknown> | null)?.[index];
}

function normalizeFullMilestone(data: unknown): PayrollFullMilestone | null {
  const core = normalizePayrollCore({
    sponsor: tupleGet(data, 'sponsor', 1),
    builder: tupleGet(data, 'builder', 2),
    deadline: tupleGet(data, 'deadline', 4),
    verifierCount: tupleGet(data, 'verifierCount', 6),
    finalized: tupleGet(data, 'finalized', 10),
    resultConfirmed: tupleGet(data, 'resultConfirmed', 12),
    resultVerified: tupleGet(data, 'resultVerified', 13),
    released: tupleGet(data, 'released', 14),
    refunded: tupleGet(data, 'refunded', 15),
  });
  if (!core) return null;
  return {
    ...core,
    metadataHash: tupleGet(data, 'metadataHash', 0) as Hex,
    createdAt: BigInt(tupleGet(data, 'createdAt', 3) as bigint | number | string),
    escrowedAmountHandle: tupleGet(data, 'escrowedAmount', 5) as Hex,
    verifiedVotesHandle: tupleGet(data, 'verifiedVotes', 7) as Hex,
    weightedTallyHandle: tupleGet(data, 'weightedTally', 8) as Hex,
    verifiedHandle: tupleGet(data, 'verified', 9) as Hex,
    finalEvidenceRoot: tupleGet(data, 'finalEvidenceRoot', 11) as Hex,
  };
}

export function useSealedPayrollData(milestoneHash: Hex) {
  const { address } = useAccount();
  const common = {
    chainId: BNB_TESTNET_CHAIN_ID,
    address: BNB_PAYROLL.payroll,
    abi: WeftSealedPayrollAbi,
  } as const;

  const milestoneQuery = useReadContract({
    ...common,
    functionName: 'milestones',
    args: [milestoneHash],
    query: { refetchInterval: 8_000 },
  });

  const splitsQuery = useReadContract({
    ...common,
    functionName: 'getSplits',
    args: [milestoneHash],
    query: { refetchInterval: 15_000 },
  });

  const viewersQuery = useReadContract({
    ...common,
    functionName: 'getEscrowViewers',
    args: [milestoneHash],
    query: { refetchInterval: 15_000 },
  });

  const maxVerifiersQuery = useReadContract({
    ...common,
    functionName: 'maxVerifiers',
  });

  const quorumQuery = useReadContract({
    ...common,
    functionName: 'quorum',
  });

  const thresholdQuery = useReadContract({
    ...common,
    functionName: 'weightedThreshold',
  });

  const isVerifierQuery = useReadContract({
    chainId: BNB_TESTNET_CHAIN_ID,
    address: BNB_PAYROLL.registry,
    abi: VerifierRegistryBnbAbi,
    functionName: 'isVerifier',
    args: [address ?? ZERO_ADDRESS],
    query: { enabled: Boolean(address), refetchInterval: 15_000 },
  });

  const votedQuery = useReadContract({
    ...common,
    functionName: 'verifierVoted',
    args: [milestoneHash, address ?? ZERO_ADDRESS],
    query: { enabled: Boolean(address), refetchInterval: 10_000 },
  });

  const evidenceQuery = useReadContract({
    ...common,
    functionName: 'evidenceByVerifier',
    args: [milestoneHash, address ?? ZERO_ADDRESS],
    query: { enabled: Boolean(address), refetchInterval: 10_000 },
  });

  const milestone = normalizeFullMilestone(milestoneQuery.data);
  const splits = (splitsQuery.data as PayrollSplitInput[] | undefined) ?? [];

  return {
    milestone,
    splits,
    viewers: (viewersQuery.data as Address[] | undefined) ?? [],
    maxVerifiers: maxVerifiersQuery.data === undefined ? undefined : Number(maxVerifiersQuery.data),
    quorum: quorumQuery.data === undefined ? undefined : Number(quorumQuery.data),
    weightedThreshold: thresholdQuery.data === undefined ? undefined : Number(thresholdQuery.data),
    isVerifier: Boolean(isVerifierQuery.data),
    hasVoted: Boolean(votedQuery.data),
    evidenceRoot: evidenceQuery.data as Hex | undefined,
    isLoading: milestoneQuery.isLoading,
    error: milestoneQuery.error,
    refetch: milestoneQuery.refetch,
  };
}

export function useEnsureBscTestnet() {
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();

  return async () => {
    if (chainId !== BNB_TESTNET_CHAIN_ID) {
      await switchChainAsync({ chainId: BNB_TESTNET_CHAIN_ID });
    }
  };
}

export type PayrollTxStatus = 'idle' | 'signing' | 'confirming' | 'success' | 'error';

export function usePayrollTx() {
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient({ chainId: BNB_TESTNET_CHAIN_ID });
  const queryClient = useQueryClient();
  const [hash, setHash] = useState<Hex | undefined>();
  const [status, setStatus] = useState<PayrollTxStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<Hex>) => {
    setError(null);
    setStatus('signing');
    try {
      const txHash = await action();
      setHash(txHash);
      setStatus('confirming');
      if (publicClient) {
        const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
        if (receipt.status !== 'success') throw new Error('Transaction reverted on BSC testnet.');
      }
      setStatus('success');
      await queryClient.invalidateQueries();
      return txHash;
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : String(err));
      return null;
    }
  };

  return {
    writeContractAsync,
    run,
    hash,
    status,
    error,
    isBusy: status === 'signing' || status === 'confirming',
  };
}

export function txButtonLabel(status: PayrollTxStatus, idle: string, signing = 'Sign in wallet…') {
  if (status === 'signing') return signing;
  if (status === 'confirming') return 'Confirming on BSC…';
  if (status === 'success') return 'Confirmed';
  return idle;
}
