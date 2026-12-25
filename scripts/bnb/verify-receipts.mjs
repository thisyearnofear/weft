// Read-only reconciliation of the two recorded BSC testnet work orders.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../frontend/package.json', import.meta.url));
const { createPublicClient, decodeFunctionData, getAddress, http, parseEventLogs, size } = require('viem');
const { bscTestnet } = require('viem/chains');
const abi = require('./src/lib/abis/WeftSealedPayroll.json');
const deployment = require('../contracts-bnb/deployments/bsc-testnet.json');
const address = getAddress(deployment.contracts.WeftSealedPayroll.address);
const client = createPublicClient({
  chain: bscTestnet,
  transport: http(process.env.BSC_TESTNET_RPC_URL || undefined),
});

async function reconcile(record, approved) {
  const { milestoneHash: id, participants, steps } = record;
  const sponsor = getAddress(participants.sponsor);
  const builder = getAddress(participants.builder);
  assert.equal(record.chainId, 97);
  assert.equal(getAddress(record.contracts.payroll), address);
  const settlement = approved ? 'releaseEncryptedPayout' : 'refundEncryptedEscrow';
  const keys = ['createMilestone', 'fundMilestone', 'verifier1SubmitVerdict',
    'verifier2SubmitVerdict', 'verifier3SubmitVerdict', 'confirmResult', settlement];
  let previous;
  for (const key of keys) {
    const step = steps[key];
    const receipt = await client.getTransactionReceipt({ hash: step.hash });
    assert.equal(receipt.status, 'success', key);
    assert.equal(receipt.transactionHash, step.hash);
    assert.equal(getAddress(receipt.to), address);
    assert.equal(receipt.blockNumber, BigInt(step.blockNumber), key);
    assert.equal(receipt.gasUsed, BigInt(step.gasUsed), key);
    if (previous) {
      assert.ok(receipt.blockNumber > previous.blockNumber ||
        (receipt.blockNumber === previous.blockNumber && receipt.transactionIndex > previous.transactionIndex),
      `Unexpected transaction order at ${key}`);
    }
    previous = receipt;
    const logs = receipt.logs.filter((log) => getAddress(log.address) === address);
    function event(eventName) {
      const events = parseEventLogs({ abi, logs, eventName, strict: true });
      assert.equal(events.length, 1, `${key}: expected one ${eventName}`);
      assert.equal(events[0].args.milestoneHash, id, key);
      return events[0].args;
    }

    if (key === 'createMilestone') {
      const created = event('MilestoneCreated');
      assert.equal(created.sponsor, sponsor);
      assert.equal(created.builder, builder);
      assert.equal(created.metadataHash, record.metadataHash);
      assert.equal(created.deadline, BigInt(record.deadline));
    } else if (key === 'fundMilestone') {
      assert.equal(event('Funded').sponsor, sponsor);
    } else if (key.endsWith('SubmitVerdict')) {
      const ballot = event('VerdictSubmitted');
      const role = key.replace('SubmitVerdict', '');
      assert.equal(ballot.verifier, getAddress(participants[role]));
      assert.equal(ballot.evidenceRoot, step.evidenceRoot);
      if (role === 'verifier3') {
        assert.equal(event('MilestoneFinalized').finalEvidenceRoot, ballot.evidenceRoot);
      }
    } else if (key === 'confirmResult') {
      assert.equal(event('ResultConfirmed').verified, approved);
      const tx = await client.getTransaction({ hash: step.hash });
      const { functionName, args } = decodeFunctionData({ abi, data: tx.input });
      assert.equal(functionName, 'confirmResult');
      assert.equal(args[0], id);
      assert.equal(args[1], record.publicDecryption.abiEncodedClearValues);
      assert.equal(BigInt(args[1]), approved ? 1n : 0n);
      assert.equal(size(args[2]), record.publicDecryption.decryptionProofBytes);
    } else if (approved) {
      event('Released');
    } else {
      assert.equal(event('Refunded').sponsor, sponsor);
    }
  }

  const core = await client.readContract({ address, abi, functionName: 'getMilestoneCore', args: [id] });
  assert.deepEqual(core, [sponsor, builder, BigInt(record.deadline), 3, true, true, approved, approved, !approved]);
  console.log(`${id}: ${keys.length} mined transactions matched; confirmed verdict=${approved}, ${approved ? 'released' : 'refunded'}`);
}

assert.equal(await client.getChainId(), 97, 'Expected BSC testnet');
const payout = require('../docs/evidence/bnb-sealed-payroll-e2e.json');
const refund = require('../docs/evidence/bnb-sealed-payroll-e2e-negative.json');
assert.notEqual(payout.milestoneHash, refund.milestoneHash);
assert.equal(getAddress(payout.participants.builder), getAddress(refund.participants.builder));
await reconcile(payout, true);
await reconcile(refund, false);
console.log('Public events and state only. No private inputs, balances or work quality verified.');
