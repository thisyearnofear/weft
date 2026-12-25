import { keccak256, stringToBytes, type Address, type Hex } from "viem";
import { bscTestnet } from "wagmi/chains";

import WeftSealedPayrollAbi from "./abis/WeftSealedPayroll.json";
import VerifierRegistryBnbAbi from "./abis/VerifierRegistryBnb.json";
import ERC7984TokenAbi from "./abis/ERC7984Token.json";
import deployment from "./deployments/bsc-testnet.json";

export const BNB_TESTNET_CHAIN_ID = 97;
export const BNB_PAYROLL_CHAIN = bscTestnet;
export const BSC_TESTNET_SCAN = "https://testnet.bscscan.com";
export const BSC_TESTNET_RPC = "https://bsc-testnet-rpc.publicnode.com";

export const BNB_PAYROLL = {
  payroll: (process.env.NEXT_PUBLIC_WEFT_SEALED_PAYROLL_BSC_TESTNET || deployment.contracts.WeftSealedPayroll.address) as Address,
  registry: (process.env.NEXT_PUBLIC_VERIFIER_REGISTRY_BSC_TESTNET || deployment.contracts.VerifierRegistry.address) as Address,
  confidentialToken: (process.env.NEXT_PUBLIC_CUSDC_MOCK_BSC_TESTNET || deployment.contracts.cUSDCMock.address) as Address,
  underlyingToken: (process.env.NEXT_PUBLIC_USDC_MOCK_BSC_TESTNET || deployment.contracts.USDCMock.address) as Address,
  verifiers: deployment.verifiers as Address[],
} as const;

export const USDC_MOCK_DECIMALS = 6;
export const ZERO_HANDLE = `0x${"0".repeat(64)}` as Hex;
export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;

export const USDCMockAbi = [
  {
    type: "function",
    name: "mint",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "approve",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint8" }],
  },
] as const;

export { WeftSealedPayrollAbi, VerifierRegistryBnbAbi, ERC7984TokenAbi };

export type PayrollSplitInput = {
  wallet: Address;
  shareBps: number;
};

export type PayrollCore = {
  sponsor: Address;
  builder: Address;
  deadline: bigint;
  verifierCount: number;
  finalized: boolean;
  resultConfirmed: boolean;
  resultVerified: boolean;
  released: boolean;
  refunded: boolean;
};

export function payrollTxUrl(hash: string | undefined) {
  return hash ? `${BSC_TESTNET_SCAN}/tx/${hash}` : undefined;
}

export function payrollAddressUrl(address: string | undefined) {
  return address ? `${BSC_TESTNET_SCAN}/address/${address}` : undefined;
}

export function shortHex(value: string | undefined, left = 8, right = 6) {
  if (!value) return "—";
  if (value.length <= left + right + 3) return value;
  return `${value.slice(0, left)}…${value.slice(-right)}`;
}

export function isZeroHandle(value: string | undefined) {
  return !value || value.toLowerCase() === ZERO_HANDLE;
}

export function normalizePayrollCore(data: unknown): PayrollCore | null {
  if (!data) return null;
  const get = (key: string, index: number) => {
    if (Array.isArray(data)) return data[index];
    return (data as Record<string, unknown>)[key] ?? (data as Record<string, unknown>)[index];
  };
  const sponsor = get("sponsor", 0) as Address | undefined;
  if (!sponsor || sponsor === ZERO_ADDRESS) return null;
  return {
    sponsor,
    builder: get("builder", 1) as Address,
    deadline: BigInt(get("deadline", 2) as bigint | number | string),
    verifierCount: Number(get("verifierCount", 3)),
    finalized: Boolean(get("finalized", 4)),
    resultConfirmed: Boolean(get("resultConfirmed", 5)),
    resultVerified: Boolean(get("resultVerified", 6)),
    released: Boolean(get("released", 7)),
    refunded: Boolean(get("refunded", 8)),
  };
}

export function payrollMetadataHash(input: {
  title: string;
  builder: string;
  note?: string;
  amountHint?: string;
  createdAt: number;
  githubEvidenceRoot?: Hex;
  githubIssue?: string;
}) {
  return keccak256(stringToBytes(JSON.stringify(input)));
}

export function payrollObjectHash(input: {
  title: string;
  sponsor: string;
  builder: string;
  deadline: bigint;
  metadataHash: Hex;
}) {
  return keccak256(
    stringToBytes(
      JSON.stringify({
        domain: "weft-sealed-payroll-bsc-testnet-v1",
        ...input,
        deadline: input.deadline.toString(),
      }),
    ),
  );
}

const META_KEY = "weft:bnb-payroll-metadata";

export type StoredPayrollMetadata = {
  title: string;
  note?: string;
  amountHint?: string;
  createdAt: number;
  githubEvidenceRoot?: Hex;
  githubIssue?: string;
};

export function rememberPayrollMetadata(hash: string, metadata: StoredPayrollMetadata) {
  if (typeof window === "undefined") return;
  try {
    const existing = JSON.parse(window.localStorage.getItem(META_KEY) ?? "{}") as Record<string, StoredPayrollMetadata>;
    existing[hash.toLowerCase()] = metadata;
    window.localStorage.setItem(META_KEY, JSON.stringify(existing));
  } catch {
    // localStorage is best-effort demo metadata only
  }
}

export function recallPayrollMetadata(hash: string): StoredPayrollMetadata | null {
  if (typeof window === "undefined") return null;
  try {
    const existing = JSON.parse(window.localStorage.getItem(META_KEY) ?? "{}") as Record<string, StoredPayrollMetadata>;
    return existing[hash.toLowerCase()] ?? null;
  } catch {
    return null;
  }
}

export function payrollPhase(core: PayrollCore | null, funded: boolean, nowSeconds: number) {
  if (!core) return "missing";
  if (core.released) return "released";
  if (core.refunded) return "refunded";
  if (core.resultConfirmed) return core.resultVerified ? "verified" : "rejected";
  if (core.finalized) return "awaiting-proof";
  if (nowSeconds >= Number(core.deadline)) return "voting-open";
  if (funded) return "funded";
  return "awaiting-funding";
}

export function payrollPhaseLabel(phase: string) {
  switch (phase) {
    case "released": return "Confidential payout released";
    case "refunded": return "Escrow refunded";
    case "verified": return "Verified — ready to release";
    case "rejected": return "Rejected — ready to refund";
    case "awaiting-proof": return "Voting complete — awaiting KMS proof";
    case "voting-open": return "Sealed verifier voting open";
    case "funded": return "Encrypted escrow funded";
    case "awaiting-funding": return "Awaiting encrypted funding";
    default: return "Milestone not found";
  }
}
