/**
 * End-to-end Weft Sealed Payroll rehearsal on BSC testnet (chain 97).
 *
 * Uses runtime env vars only; never prints keys:
 *   DEPLOYER_KEY, VERIFIER_1_KEY, VERIFIER_2_KEY, VERIFIER_3_KEY,
 *   BNB_DEMO_BUILDER_KEY, BNB_DEMO_COLLABORATOR_KEY
 *
 * Dependencies are resolved from frontend/node_modules when the frontend is
 * installed, with /tmp/weft-bnb-e2e as a lightweight local rehearsal fallback.
 * Writes public evidence (tx hashes, handles, gas, demo plaintext) to
 * docs/evidence/bnb-sealed-payroll-e2e.json.
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const requireCandidates = [
  join(repoRoot, 'frontend', 'package.json'),
  '/tmp/weft-bnb-e2e/package.json',
];
const requirePath = requireCandidates.find((candidate) => existsSync(join(dirname(candidate), 'node_modules')));
if (!requirePath) {
  throw new Error('No viem/@zama-fhe/sdk install found. Install frontend deps or use /tmp/weft-bnb-e2e.');
}
const req = createRequire(requirePath);
const {
  createPublicClient,
  createWalletClient,
  defineChain,
  formatEther,
  formatUnits,
  http,
  keccak256,
  size,
  stringToBytes,
} = req('viem');
const { privateKeyToAccount } = req('viem/accounts');
const { ZamaSDK } = req('@zama-fhe/sdk');
const { createConfig } = req('@zama-fhe/sdk/viem');
const { node: nodeTransport } = req('@zama-fhe/sdk/node');
const { bscTestnet } = req('@zama-fhe/sdk/chains');

const payrollAbi = req(join(repoRoot, 'frontend/src/lib/abis/WeftSealedPayroll.json'));

const RPC_URL = process.env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet-rpc.publicnode.com';
const GAS_PRICE = 100000000n; // 0.1 gwei
const UNIT = 1000000n; // cUSDCMock/USDCMock, 6 decimals
const PAYROLL = '0xaF946Fdbe5005f19da1842f683b4D2227B34964E';
const CUSDC = '0xbD875FBC6048461f703691793049Da082CeF9e78';
const USDC = '0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC';
const MINT_AMOUNT = 100n * UNIT;
const FUND_AMOUNT = 25n * UNIT;
const DEADLINE_SECONDS = Number(process.env.DEMO_DEADLINE_SECONDS || 180);
const SCENARIO = (process.env.DEMO_SCENARIO || 'positive').toLowerCase() === 'negative' ? 'negative' : 'positive';
const IS_NEGATIVE = SCENARIO === 'negative';

const usdcAbi = [
  { type: 'function', name: 'mint', stateMutability: 'nonpayable', inputs: [{ name: 'to', type: 'address' }, { name: 'amount', type: 'uint256' }], outputs: [] },
  { type: 'function', name: 'approve', stateMutability: 'nonpayable', inputs: [{ name: 'spender', type: 'address' }, { name: 'amount', type: 'uint256' }], outputs: [{ type: 'bool' }] },
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ name: 'account', type: 'address' }], outputs: [{ type: 'uint256' }] },
];
const cusdcAbi = [
  { type: 'function', name: 'wrap', stateMutability: 'nonpayable', inputs: [{ name: 'to', type: 'address' }, { name: 'amount', type: 'uint256' }], outputs: [{ type: 'bytes32' }] },
  { type: 'function', name: 'confidentialBalanceOf', stateMutability: 'view', inputs: [{ name: 'account', type: 'address' }], outputs: [{ type: 'bytes32' }] },
  { type: 'function', name: 'setOperator', stateMutability: 'nonpayable', inputs: [{ name: 'operator', type: 'address' }, { name: 'until', type: 'uint48' }], outputs: [] },
];

const chain = defineChain({
  id: 97,
  name: 'BNB Smart Chain Testnet',
  nativeCurrency: { name: 'Test BNB', symbol: 'tBNB', decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
  testnet: true,
});
const publicClient = createPublicClient({ chain, transport: http(RPC_URL) });
const GATEWAY_RPC_URL = process.env.ZAMA_GATEWAY_RPC_URL || 'https://rpc.testnet.zama.org';
const gatewayChain = defineChain({
  id: 10901,
  name: 'Zama Gateway Testnet',
  nativeCurrency: { name: 'ZAMA', symbol: 'ZAMA', decimals: 18 },
  rpcUrls: { default: { http: [GATEWAY_RPC_URL] } },
  testnet: true,
});
const gatewayClient = createPublicClient({ chain: gatewayChain, transport: http(GATEWAY_RPC_URL) });
const ciphertextCommitsAbi = [
  { type: 'function', name: 'isCiphertextMaterialAdded', stateMutability: 'view', inputs: [{ name: 'ctHandle', type: 'bytes32' }], outputs: [{ type: 'bool' }] },
];
const CIPHERTEXT_COMMITS = '0xE327808C4aD514D6bd405e1f12cC86Fcd08e5228';
const ZERO_HANDLE = `0x${'0'.repeat(64)}`;

function requiredKey(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var ${name}`);
  return value.startsWith('0x') ? value : `0x${value}`;
}

function role(name, envName) {
  const account = privateKeyToAccount(requiredKey(envName));
  return {
    name,
    account,
    address: account.address,
    walletClient: createWalletClient({ account, chain, transport: http(RPC_URL) }),
  };
}

const roles = {
  sponsor: role('sponsor', 'DEPLOYER_KEY'),
  verifier1: role('verifier1', 'VERIFIER_1_KEY'),
  verifier2: role('verifier2', 'VERIFIER_2_KEY'),
  verifier3: role('verifier3', 'VERIFIER_3_KEY'),
  builder: role('builder', 'BNB_DEMO_BUILDER_KEY'),
  collaborator: role('collaborator', 'BNB_DEMO_COLLABORATOR_KEY'),
};

function zamaSdkFor(roleName) {
  const fheChain = { ...bscTestnet, network: RPC_URL };
  const config = createConfig({
    chains: [fheChain],
    publicClient,
    walletClient: roles[roleName].walletClient,
    relayers: { [fheChain.id]: nodeTransport() },
  });
  return new ZamaSDK(config);
}

async function encryptValues(sdk, contractAddress, userAddress, values) {
  const result = await sdk.encrypt({
    values,
    contractAddress,
    userAddress,
  });
  return { encryptedValues: [...result.encryptedValues], inputProof: result.inputProof };
}

function evidencePath() {
  if (process.env.E2E_EVIDENCE_PATH) return process.env.E2E_EVIDENCE_PATH;
  return join(repoRoot, 'docs', 'evidence', IS_NEGATIVE ? 'bnb-sealed-payroll-e2e-negative.json' : 'bnb-sealed-payroll-e2e.json');
}

function loadState() {
  const path = evidencePath();
  if (!existsSync(path)) return { schema: 'weft-bnb-sealed-payroll-e2e/v1', steps: {}, plaintextDemoValues: {} };
  return JSON.parse(readFileSync(path, 'utf8'));
}
const state = loadState();
function saveState() {
  mkdirSync(dirname(evidencePath()), { recursive: true });
  writeFileSync(evidencePath(), JSON.stringify(state, null, 2) + '\n');
}

async function send(roleName, label, request) {
  if (state.steps[label]) {
    console.log(`= ${label}: already done (${state.steps[label].hash})`);
    return state.steps[label];
  }
  const { address, walletClient } = roles[roleName];
  const estimate = await publicClient.estimateContractGas({ account: address, ...request });
  const gas = (estimate * 135n) / 100n;
  const cost = gas * GAS_PRICE;
  const balance = await publicClient.getBalance({ address });
  console.log(`> ${label}: estimate=${estimate} gas limit=${gas} maxCost=${formatEther(cost)} tBNB balance=${formatEther(balance)}`);
  if (cost > balance) throw new Error(`INSUFFICIENT_GAS ${roleName} ${formatEther(balance)} < ${formatEther(cost)} at ${label}`);
  const hash = await walletClient.writeContract({ ...request, gas, gasPrice: GAS_PRICE });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(`${label} reverted: ${hash}`);
  const record = {
    hash,
    role: roleName,
    gasUsed: receipt.gasUsed.toString(),
    blockNumber: receipt.blockNumber.toString(),
    explorer: `https://testnet.bscscan.com/tx/${hash}`,
  };
  state.steps[label] = record;
  saveState();
  console.log(`  ok ${hash} gasUsed=${receipt.gasUsed} block=${receipt.blockNumber}`);
  return record;
}

function clearValueForHandle(clearValues, handle) {
  const key = Object.keys(clearValues).find((candidate) => candidate.toLowerCase() === handle.toLowerCase());
  return key === undefined ? undefined : clearValues[key];
}

async function assertGatewayMaterialsReady(handles, label) {
  const missing = [];
  for (const handle of handles) {
    if (!handle || handle.toLowerCase() === ZERO_HANDLE) continue;
    const added = await gatewayClient.readContract({
      address: CIPHERTEXT_COMMITS,
      abi: ciphertextCommitsAbi,
      functionName: 'isCiphertextMaterialAdded',
      args: [handle],
    }).catch(() => false);
    if (!added) missing.push(handle);
  }
  if (missing.length) {
    throw new Error(`GATEWAY_CIPHERTEXT_NOT_READY for ${label}: ${missing.join(', ')}. Coprocessor material consensus is still pending; rerun this resumable script later instead of redesigning the contract.`);
  }
}

async function decryptUserValues(sdk, contractAddress, handles, label) {
  await assertGatewayMaterialsReady(handles, label);
  let lastError;
  const maxAttempts = Number(process.env.DECRYPT_ATTEMPTS || 2);
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const clear = await sdk.decryption.decryptValues(
        handles.map((encryptedValue) => ({ encryptedValue, contractAddress })),
      );
      return handles.map((handle) => clearValueForHandle(clear, handle));
    } catch (error) {
      lastError = error;
      console.log(`  ${label} decrypt attempt ${attempt} failed: ${error.message ?? error}`);
      if (attempt < maxAttempts) await new Promise((resolve) => setTimeout(resolve, 10_000));
    }
  }
  throw lastError;
}

async function readMilestone(milestoneHash) {
  const raw = await publicClient.readContract({
    address: PAYROLL,
    abi: payrollAbi,
    functionName: 'milestones',
    args: [milestoneHash],
  });
  const get = (key, index) => Array.isArray(raw) ? raw[index] : raw[key] ?? raw[index];
  return {
    escrowedAmount: get('escrowedAmount', 5),
    verifierCount: Number(get('verifierCount', 6)),
    verifiedVotes: get('verifiedVotes', 7),
    weightedTally: get('weightedTally', 8),
    verified: get('verified', 9),
    finalized: Boolean(get('finalized', 10)),
    finalEvidenceRoot: get('finalEvidenceRoot', 11),
    resultConfirmed: Boolean(get('resultConfirmed', 12)),
    resultVerified: Boolean(get('resultVerified', 13)),
    released: Boolean(get('released', 14)),
    refunded: Boolean(get('refunded', 15)),
  };
}

async function waitUntil(unixSeconds) {
  while (true) {
    const remaining = unixSeconds - Math.floor(Date.now() / 1000);
    if (remaining <= 0) return;
    console.log(`  waiting ${remaining}s for evidence deadline…`);
    await new Promise((resolve) => setTimeout(resolve, Math.min(20_000, remaining * 1000)));
  }
}

async function main() {
  console.log(`RPC ${RPC_URL} chainId=${await publicClient.getChainId()}`);
  delete state.error;
  state.result = 'in-progress';
  state.chainId = 97;
  state.rpc = RPC_URL;
  state.contracts = {
    payroll: PAYROLL,
    cUSDCMock: CUSDC,
    USDCMock: USDC,
  };
  state.demoDesign = {
    scenario: SCENARIO,
    mintAmount: formatUnits(MINT_AMOUNT, 6),
    fundingAmount: formatUnits(FUND_AMOUNT, 6),
    note: 'The public wrap is intentionally larger than the encrypted payroll funding amount; production privacy requires pre-shielded treasury liquidity.',
    verifierInputs: IS_NEGATIVE ? [
      { verifier: 'verifier1', didComplete: true, confidence: 5 },
      { verifier: 'verifier2', didComplete: true, confidence: 5 },
      { verifier: 'verifier3', didComplete: false, confidence: 90 },
    ] : [
      { verifier: 'verifier1', didComplete: true, confidence: 90 },
      { verifier: 'verifier2', didComplete: true, confidence: 80 },
      { verifier: 'verifier3', didComplete: false, confidence: 25 },
    ],
  };
  saveState();

  if (!state.milestoneHash) {
    state.milestoneHash = `0x${randomBytes(32).toString('hex')}`;
    state.createdAt = new Date().toISOString();
    saveState();
  }
  const milestoneHash = state.milestoneHash;
  console.log(`milestoneHash=${milestoneHash}`);

  const sponsor = roles.sponsor.address;
  const builder = roles.builder.address;
  const collaborator = roles.collaborator.address;
  state.participants = {
    sponsor,
    builder,
    collaborator,
    verifier1: roles.verifier1.address,
    verifier2: roles.verifier2.address,
    verifier3: roles.verifier3.address,
  };
  saveState();

  if (!state.deadline) {
    state.deadline = Math.floor(Date.now() / 1000) + DEADLINE_SECONDS;
    saveState();
  }
  const deadline = BigInt(state.deadline);
  const metadata = {
    title: IS_NEGATIVE ? 'Weft sealed payroll — encrypted refund path' : 'Weft sealed payroll — confidential agent evaluation',
    evidence: 'benchmark report, delivery commit, reviewer notes',
    amount: 'hidden at funding time',
  };
  const metadataHash = keccak256(stringToBytes(JSON.stringify(metadata)));
  state.metadata = metadata;
  state.metadataHash = metadataHash;
  saveState();

  await send('sponsor', 'createMilestone', {
    address: PAYROLL,
    abi: payrollAbi,
    functionName: 'createMilestone',
    args: [
      milestoneHash,
      builder,
      deadline,
      metadataHash,
      [
        { wallet: builder, shareBps: 7000 },
        { wallet: collaborator, shareBps: 3000 },
      ],
    ],
  });

  await send('sponsor', 'mintUSDCMock', {
    address: USDC,
    abi: usdcAbi,
    functionName: 'mint',
    args: [sponsor, MINT_AMOUNT],
  });
  await send('sponsor', 'approveWrapper', {
    address: USDC,
    abi: usdcAbi,
    functionName: 'approve',
    args: [CUSDC, MINT_AMOUNT],
  });
  await send('sponsor', 'wrapToConfidentialUSDC', {
    address: CUSDC,
    abi: cusdcAbi,
    functionName: 'wrap',
    args: [sponsor, MINT_AMOUNT],
  });

  const operatorUntil = Math.floor(Date.now() / 1000) + 15 * 60;
  if (!state.steps.setPayrollOperator) {
    state.operatorApproval = { operator: PAYROLL, until: operatorUntil, deliberatelyShortLived: true };
  }
  await send('sponsor', 'setPayrollOperator', {
    address: CUSDC,
    abi: cusdcAbi,
    functionName: 'setOperator',
    args: [PAYROLL, operatorUntil],
  });

  const sponsorSdk = zamaSdkFor('sponsor');
  if (!state.steps.fundMilestone) {
    const encrypted = await encryptValues(
      sponsorSdk,
      PAYROLL,
      sponsor,
      [{ value: FUND_AMOUNT, type: 'euint64' }],
    );
    state.fundingInput = {
      encryptedAmount: encrypted.encryptedValues[0],
      inputProofBytes: (encrypted.inputProof.length - 2) / 2,
      inputProofHexLength: encrypted.inputProof.length,
    };
    await send('sponsor', 'fundMilestone', {
      address: PAYROLL,
      abi: payrollAbi,
      functionName: 'fundMilestone',
      args: [milestoneHash, encrypted.encryptedValues[0], encrypted.inputProof],
    });
  } else {
    console.log(`= fundMilestone: already done (${state.steps.fundMilestone.hash})`);
  }

  for (const [label, viewer] of [
    ['grantBuilderEscrowAccess', builder],
    ['grantVerifier1EscrowAccess', roles.verifier1.address],
    ['grantVerifier2EscrowAccess', roles.verifier2.address],
    ['grantVerifier3EscrowAccess', roles.verifier3.address],
  ]) {
    await send('sponsor', label, {
      address: PAYROLL,
      abi: payrollAbi,
      functionName: 'grantEscrowAccess',
      args: [milestoneHash, viewer],
    });
  }

  let milestone = await readMilestone(milestoneHash);
  state.handles = {
    escrowedAmount: milestone.escrowedAmount,
    verifiedVotes: undefined,
    weightedTally: undefined,
    finalVerdict: milestone.verified,
  };
  saveState();

  const skipUserDecrypt = ['1', 'true', 'yes'].includes((process.env.SKIP_USER_DECRYPT || '').toLowerCase());
  if (!skipUserDecrypt && (!state.plaintextDemoValues.escrowSponsor || !state.plaintextDemoValues.escrowVerifier1)) {
    try {
      if (!state.plaintextDemoValues.escrowSponsor) {
        const [sponsorEscrow] = await decryptUserValues(sponsorSdk, PAYROLL, [milestone.escrowedAmount], 'sponsor escrow');
        state.plaintextDemoValues.escrowSponsor = formatUnits(BigInt(String(sponsorEscrow)), 6);
        delete state.userDecryptionWarning;
        saveState();
        console.log(`sponsor decrypts escrow=${state.plaintextDemoValues.escrowSponsor} cUSDC`);
      }
      if (!state.plaintextDemoValues.escrowVerifier1) {
        const verifier1Sdk = zamaSdkFor('verifier1');
        const [verifierEscrow] = await decryptUserValues(verifier1Sdk, PAYROLL, [milestone.escrowedAmount], 'verifier escrow');
        state.plaintextDemoValues.escrowVerifier1 = formatUnits(BigInt(String(verifierEscrow)), 6);
        delete state.userDecryptionWarning;
        saveState();
        console.log(`granted verifier decrypts escrow=${state.plaintextDemoValues.escrowVerifier1} cUSDC`);
      }
    } catch (error) {
      state.userDecryptionWarning = error instanceof Error ? error.message : String(error);
      saveState();
      console.log('WARNING: user decryption is not available yet; continuing the onchain rehearsal.');
    }
  }

  await waitUntil(state.deadline + 2);

  const votes = IS_NEGATIVE ? [
    ['verifier1', true, 5, 'evidence/verifier-1-low-confidence-review.json'],
    ['verifier2', true, 5, 'evidence/verifier-2-low-confidence-review.json'],
    ['verifier3', false, 90, 'evidence/verifier-3-dissenting-review.json'],
  ] : [
    ['verifier1', true, 90, 'evidence/verifier-1-independent-review.json'],
    ['verifier2', true, 80, 'evidence/verifier-2-independent-review.json'],
    ['verifier3', false, 25, 'evidence/verifier-3-dissenting-review.json'],
  ];
  for (const [roleName, didComplete, confidence, evidence] of votes) {
    const label = `${roleName}SubmitVerdict`;
    if (!state.steps[label]) {
      const sdk = zamaSdkFor(roleName);
      const encrypted = await encryptValues(
        sdk,
        PAYROLL,
        roles[roleName].address,
        [
          { value: didComplete ? 1n : 0n, type: 'euint32' },
          { value: BigInt(confidence), type: 'euint32' },
        ],
      );
      const evidenceRoot = keccak256(stringToBytes(`${evidence}#${milestoneHash}`));
      await send(roleName, label, {
        address: PAYROLL,
        abi: payrollAbi,
        functionName: 'submitWeightedVerdict',
        args: [milestoneHash, encrypted.encryptedValues[0], encrypted.encryptedValues[1], encrypted.inputProof, evidenceRoot],
      });
      state.steps[label].evidenceRoot = evidenceRoot;
      state.steps[label].evidence = evidence;
      saveState();
    } else {
      console.log(`= ${label}: already done (${state.steps[label].hash})`);
    }
  }

  milestone = await readMilestone(milestoneHash);
  state.handles.verifiedVotes = milestone.verifiedVotes;
  state.handles.weightedTally = milestone.weightedTally;
  state.handles.finalVerdict = milestone.verified;
  state.finalized = {
    verifierCount: milestone.verifierCount,
    finalized: milestone.finalized,
    finalEvidenceRoot: milestone.finalEvidenceRoot,
  };
  saveState();
  if (!milestone.finalized) throw new Error('Milestone did not finalize after three verifier ballots');

  if (!state.steps.confirmResult) {
    await assertGatewayMaterialsReady([milestone.verified], 'public verdict');
    const decrypted = await sponsorSdk.decryption.decryptPublicValues([milestone.verified], { proof: true });
    const clear = clearValueForHandle(decrypted.clearValues, milestone.verified);
    state.plaintextDemoValues.finalVerdict = String(clear);
    state.publicDecryption = {
      abiEncodedClearValues: decrypted.abiEncodedClearValues,
      decryptionProofBytes: size(decrypted.decryptionProof),
    };
    saveState();
    console.log(`KMS public verdict=${clear}`);
    await send('sponsor', 'confirmResult', {
      address: PAYROLL,
      abi: payrollAbi,
      functionName: 'confirmResult',
      args: [milestoneHash, decrypted.abiEncodedClearValues, decrypted.decryptionProof],
    });
  } else {
    console.log(`= confirmResult: already done (${state.steps.confirmResult.hash})`);
  }

  milestone = await readMilestone(milestoneHash);
  if (!milestone.resultConfirmed) {
    throw new Error(`Expected confirmed verdict, got confirmed=${milestone.resultConfirmed}`);
  }
  const expectedVerified = !IS_NEGATIVE;
  if (milestone.resultVerified !== expectedVerified) {
    throw new Error(`Expected ${SCENARIO} verdict, got confirmed=${milestone.resultConfirmed} verified=${milestone.resultVerified}`);
  }

  if (IS_NEGATIVE) {
    await send('sponsor', 'refundEncryptedEscrow', {
      address: PAYROLL,
      abi: payrollAbi,
      functionName: 'refund',
      args: [milestoneHash],
    });

    const sponsorBalanceHandle = await publicClient.readContract({
      address: CUSDC,
      abi: cusdcAbi,
      functionName: 'confidentialBalanceOf',
      args: [sponsor],
    });
    state.handles.sponsorBalanceAfterRefund = sponsorBalanceHandle;
    saveState();

    await assertGatewayMaterialsReady([sponsorBalanceHandle], 'sponsor refund balance');
    const [sponsorBalance] = await decryptUserValues(sponsorSdk, CUSDC, [sponsorBalanceHandle], 'sponsor refund balance');
    state.plaintextDemoValues.sponsorBalanceAfterRefund = formatUnits(BigInt(String(sponsorBalance)), 6);
    state.completedAt = new Date().toISOString();
    delete state.error;
    state.result = 'success';
    saveState();

    console.log(`sponsor decrypts refunded balance=${state.plaintextDemoValues.sponsorBalanceAfterRefund} cUSDC`);
  } else {
    await send('sponsor', 'releaseEncryptedPayout', {
      address: PAYROLL,
      abi: payrollAbi,
      functionName: 'release',
      args: [milestoneHash],
    });

    const builderHandle = await publicClient.readContract({
      address: CUSDC,
      abi: cusdcAbi,
      functionName: 'confidentialBalanceOf',
      args: [builder],
    });
    const collaboratorHandle = await publicClient.readContract({
      address: CUSDC,
      abi: cusdcAbi,
      functionName: 'confidentialBalanceOf',
      args: [collaborator],
    });
    state.handles.builderBalanceAfterRelease = builderHandle;
    state.handles.collaboratorBalanceAfterRelease = collaboratorHandle;
    saveState();

    const builderSdk = zamaSdkFor('builder');
    const collaboratorSdk = zamaSdkFor('collaborator');
    await assertGatewayMaterialsReady([builderHandle, collaboratorHandle], 'recipient payout balances');
    const [builderBalance] = await decryptUserValues(builderSdk, CUSDC, [builderHandle], 'builder balance');
    const [collaboratorBalance] = await decryptUserValues(collaboratorSdk, CUSDC, [collaboratorHandle], 'collaborator balance');
    state.plaintextDemoValues.builderBalanceAfterRelease = formatUnits(BigInt(String(builderBalance)), 6);
    state.plaintextDemoValues.collaboratorBalanceAfterRelease = formatUnits(BigInt(String(collaboratorBalance)), 6);
    state.completedAt = new Date().toISOString();
    delete state.error;
    state.result = 'success';
    saveState();

    console.log(`builder decrypts payout=${state.plaintextDemoValues.builderBalanceAfterRelease} cUSDC`);
    console.log(`collaborator decrypts payout=${state.plaintextDemoValues.collaboratorBalanceAfterRelease} cUSDC`);
  }

  console.log(`EVIDENCE ${evidencePath()}`);
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  state.result = message.includes('GATEWAY_CIPHERTEXT_NOT_READY') ? 'blocked-gateway' : 'failed';
  state.error = message;
  saveState();
  console.error(error);
  process.exitCode = 1;
});
