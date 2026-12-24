import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const requireCandidates = [
  join(repoRoot, 'frontend', 'package.json'),
  '/tmp/weft-bnb-e2e/package.json',
];
const requirePath = requireCandidates.find((candidate) => existsSync(join(dirname(candidate), 'node_modules')));
if (!requirePath) throw new Error('No viem install found. Install frontend deps or use /tmp/weft-bnb-e2e.');
const req = createRequire(requirePath);
const { createPublicClient, defineChain, http, parseAbi, parseAbiItem } = req('viem');

const GATEWAY_RPC = process.env.ZAMA_GATEWAY_RPC_URL || 'https://rpc.testnet.zama.org';
const CIPHERTEXT_COMMITS = '0xE327808C4aD514D6bd405e1f12cC86Fcd08e5228';
const DEFAULT_FROM_BLOCK = BigInt(process.env.GATEWAY_SCAN_FROM_BLOCK || 40_000_000);
const gatewayChain = defineChain({
  id: 10901,
  name: 'Zama Gateway Testnet',
  nativeCurrency: { name: 'ZAMA', symbol: 'ZAMA', decimals: 18 },
  rpcUrls: { default: { http: [GATEWAY_RPC] } },
  testnet: true,
});
const client = createPublicClient({ chain: gatewayChain, transport: http(GATEWAY_RPC) });
const addEvent = parseAbiItem('event AddCiphertextMaterial(bytes32 indexed ctHandle,uint256 keyId,bytes32 ciphertextDigest,bytes32 snsCiphertextDigest,address coprocessorTxSender)');
const consensusEvent = parseAbiItem('event AddCiphertextMaterialConsensus(bytes32 indexed ctHandle,uint256 keyId,bytes32 ciphertextDigest,bytes32 snsCiphertextDigest,address[] coprocessorTxSenders)');
const commitAbi = parseAbi(['function isCiphertextMaterialAdded(bytes32) view returns (bool)']);

function artifactHandles() {
  const path = join(repoRoot, 'docs', 'evidence', 'bnb-sealed-payroll-e2e.json');
  if (!existsSync(path)) return [];
  const artifact = JSON.parse(readFileSync(path, 'utf8'));
  return [
    ['escrowedAmount', artifact.handles?.escrowedAmount],
    ['verifiedVotes', artifact.handles?.verifiedVotes],
    ['weightedTally', artifact.handles?.weightedTally],
    ['finalVerdict', artifact.handles?.finalVerdict],
  ].filter(([, handle]) => typeof handle === 'string' && /^0x[0-9a-fA-F]{64}$/.test(handle));
}

function cliHandles() {
  const positional = process.argv.slice(2).filter((arg) => arg.startsWith('0x'));
  return positional.map((handle, index) => [`handle${index + 1}`, handle]);
}

async function checkHandle(label, handle) {
  const [logs, consensusLogs, added, latest] = await Promise.all([
    client.getLogs({
      address: CIPHERTEXT_COMMITS,
      event: addEvent,
      args: { ctHandle: handle },
      fromBlock: DEFAULT_FROM_BLOCK,
      toBlock: 'latest',
    }),
    client.getLogs({
      address: CIPHERTEXT_COMMITS,
      event: consensusEvent,
      args: { ctHandle: handle },
      fromBlock: DEFAULT_FROM_BLOCK,
      toBlock: 'latest',
    }),
    client.readContract({
      address: CIPHERTEXT_COMMITS,
      abi: commitAbi,
      functionName: 'isCiphertextMaterialAdded',
      args: [handle],
    }).catch(() => undefined),
    client.getBlockNumber(),
  ]);
  const senders = [...new Set(logs.map((log) => log.args.coprocessorTxSender))];
  return {
    label,
    handle,
    ready: added,
    submissions: logs.length,
    distinctCoprocessors: senders.length,
    senders,
    materials: logs.map((log) => ({
      keyId: log.args.keyId?.toString(),
      ciphertextDigest: log.args.ciphertextDigest,
      snsCiphertextDigest: log.args.snsCiphertextDigest,
      sender: log.args.coprocessorTxSender,
      gatewayBlock: Number(log.blockNumber),
      transaction: log.transactionHash,
    })),
    gatewayBlocks: logs.map((log) => Number(log.blockNumber)),
    transactions: logs.map((log) => log.transactionHash),
    consensus: consensusLogs.map((log) => ({
      gatewayBlock: Number(log.blockNumber),
      transaction: log.transactionHash,
      coprocessorTxSenders: log.args.coprocessorTxSenders,
    })),
    latestGatewayBlock: Number(latest),
  };
}

async function scanOnce() {
  const handles = cliHandles();
  const selected = handles.length ? handles : artifactHandles();
  if (!selected.length) throw new Error('No handles supplied and no handles found in docs/evidence/bnb-sealed-payroll-e2e.json');
  const rows = [];
  for (const [label, handle] of selected) rows.push(await checkHandle(label, handle));
  console.log(JSON.stringify({ checkedAt: new Date().toISOString(), rows }, null, 2));
  return rows;
}

const watch = process.argv.includes('--watch');
if (!watch) {
  await scanOnce();
} else {
  for (;;) {
    const rows = await scanOnce();
    if (rows.every((row) => row.ready === true)) break;
    await new Promise((resolve) => setTimeout(resolve, Number(process.env.GATEWAY_WATCH_INTERVAL_MS || 60_000)));
  }
}
