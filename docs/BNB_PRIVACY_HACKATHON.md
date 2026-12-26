# BNB Privacy Hackathon — Weft Sealed Payroll

Date designed: 2026-12-24  
Track: **Zama — Confidential Onchain Finance**  
Deadline: **2027-01-15 23:59 UTC**

**Start here:** [Judge walkthrough and evidence index](submissions/bnb-sealed-payroll.md).

## Entry wedge

**Weft Sealed Payroll** is a confidential milestone-payment contract for contractors and agentic service providers on BNB Chain testnet.

A sponsor escrows confidential stablecoins for a milestone. Independent verifier agents inspect public or privately shared evidence, then submit encrypted completion ballots and encrypted confidence scores. The contract computes binary quorum and confidence-weighted quorum on ciphertext. Only the final boolean verdict is publicly decrypted. If verified, the escrowed confidential token amount is released to the builder/payees; otherwise it is refunded to the sponsor.

The important upgrade over the existing Sepolia experiment is settlement:

- old Weft FHE contracts encrypt the vote but escrow plaintext native ETH;
- the BNB hackathon version escrows and pays in an ERC-7984 confidential token, so the payroll amount itself is not public.

## Official testnet assets

BNB Chain testnet chain id: `97`

Official Zama BSC testnet confidential-token infrastructure identified during research:

| Contract | Address |
|---|---|
| cUSDCMock | `0xbD875FBC6048461f703691793049Da082CeF9e78` |
| USDCMock underlying | `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC` |
| Wrappers Registry | `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43` |

The payroll contract should treat the ERC-7984 token address as constructor configuration rather than hard-coding it. The demo deployment can use cUSDCMock.


## Live BSC testnet deployment — 2026-12-24

- `VerifierRegistry`: `0x4621743B127978B0c4c9950c1d2696954c27610b` — [deployment tx](https://testnet.bscscan.com/tx/0xbea4e459e8c3d98e90c1f817217b5f7a79166da843c39354b444a03f3d24962f), Sourcify `match`
- `WeftSealedPayroll`: `0xaF946Fdbe5005f19da1842f683b4D2227B34964E` — [deployment tx](https://testnet.bscscan.com/tx/0x8667cd3ff14ce25cd7d9bc9185c9ba62ca6424019153c0aa24b9bae7f58ee309), Sourcify `match`
- configured token: official cUSDCMock `0xbD875FBC6048461f703691793049Da082CeF9e78`
- canonical metadata: `contracts-bnb/deployments/bsc-testnet.json`

## Implementation checkpoint — 2026-12-24

The BSC payroll surface is implemented at `/confidential/payroll` and
`/confidential/payroll/[hash]` with the pinned `@zama-fhe/*@4.0.0-alpha.16` browser SDK. It now covers:

- milestone creation with a public split table and metadata/evidence hashing;
- mock USDC minting, wrapping/shielding, short-lived ERC-7984 operator approval and encrypted funding;
- sponsor-controlled escrow ACL grants;
- verifier encrypted ballot + confidence submission;
- proof-carrying public verdict decryption, `confirmResult`, encrypted release/refund controls;
- permit-gated user decryption of escrow and token balances;
- a public/authorized/confidential-compute privacy lens and ciphertext-handle inspector.

Verification already captured:

- [Policy suite](../contracts-bnb/test/WeftSealedPayroll.t.sol) — 19/19 passing (local FHEVM test environment);
- `docs/evidence/bnb-browser-sdk-check.json` — production browser encryption generated a contract-ready ciphertext and 230-byte input proof (462 hex characters);
- `docs/evidence/bnb-payroll-create-production.png`, `docs/evidence/bnb-payroll-cockpit-production.png` and `docs/evidence/bnb-payroll-cockpit-mobile.png` — first production UI captures;
- `docs/evidence/bnb-sealed-payroll-e2e.json` — positive path: live funding, ACL grants, three verifier submissions, KMS proof confirmation, encrypted release and both recipients' balance decryptions;
- `docs/evidence/bnb-sealed-payroll-e2e-negative.json` — negative path: live through proof confirmation, encrypted refund and sponsor balance decryption;
- `docs/evidence/bnb-refund-preflight.json` — historical read-only simulation before broadcast, not a transaction receipt;
- `docs/evidence/bnb-gateway-readiness-diagnostic.json` — historical gateway ciphertext-commit evidence from the outage;
- GitHub Actions run `51668504097` — the dedicated `BNB Payroll Contract Tests` job (job `159714771877`) and `Frontend (types, lint, build)` job (job `159714771886`) both pass from a fresh checkout. Broader legacy-repo jobs still have unrelated pre-existing failures.

Important infrastructure finding: the browser encrypt worker must be self-hosted from
`/zama-v14/encrypt.worker.js` and served with COEP matching the cross-origin-isolated payroll pages.
Without that header Chromium kills the dedicated worker before ready and the SDK falls back to
main-thread encryption. The production standalone build now passes this check with no fallback warning.

### Gateway outage, recovery, and settlement checkpoint

The fully finalized rehearsal milestone is:

- milestone `0x23b5e9237c325fab30bf7ee189c593277ff83af7c08d8da7701b26cee10b3e61`
- final verdict handle `0x5180eedc902c803f574fc42b4dce1a5269c29e3018ff00000000000000610000`
- finalizing BSC transaction `0x3494cc2fac0fe7ecd893adf4adfccca7ddbec5c8c318ba4500c51c2f538104c1`

The outage evidence remains important operationally: ciphertexts created during the 2026-12-24 BSC
testnet incident initially had only one coprocessor submission, and the relayer returned
`readiness_check_timed_out`. Cohort evidence is preserved in `docs/evidence/bnb-coprocessor-lag-analysis.json`,
`docs/evidence/bnb-coprocessor-window-scan.json`, and `docs/evidence/bnb-coprocessor-cohort-analysis.json`.
`node scripts/bnb/check-gateway-readiness.mjs` prints current per-handle coprocessor submissions; add
`--watch` for a resumable readiness monitor.

Recovery checkpoint at 2026-12-24 22:20 UTC:

- `verifiedVotes`, `weightedTally`, and `finalVerdict` reached three distinct coprocessor submissions
  and `AddCiphertextMaterialConsensus` around gateway blocks 40,796,486–40,797,538.
- KMS public decryption returned the final boolean `true` with a 521-byte proof (1,044 characters including `0x`, verified against the `confirmResult` transaction input).
- `confirmResult` succeeded: [0x9295481050d133aaac71c91ba637543572159f6c4796ad3a5a09cf1fd5542a17](https://testnet.bscscan.com/tx/0x9295481050d133aaac71c91ba637543572159f6c4796ad3a5a09cf1fd5542a17).
- encrypted payout release succeeded: [0x4f4d5bc721c878c0054b3c2d8b3d6d52d3ab9681a13b5f34ce676fbdb2324111](https://testnet.bscscan.com/tx/0x4f4d5bc721c878c0054b3c2d8b3d6d52d3ab9681a13b5f34ce676fbdb2324111).
- the post-release recipient balance handles are newer ciphertexts and still need gateway consensus
  before permit-gated recipient decryption can complete; the resumable script intentionally stops there
  rather than treating infrastructure latency as a contract failure.
- the original pre-release escrow handle still shows one submission in the catch-up scan. Do not
  redesign contract logic around that until Zama clarifies whether input-era handles are replayed by
  the same catch-up window as later computed handles.

Recovery checkpoint on 2026-12-25:

- At 00:58 UTC the positive rehearsal completed. Both recipients decrypted their post-release token balances. These are account balances, not transfer amounts; the earlier escrow-viewer warning is a separate observation.
- At BSC testnet block `150449587` the second milestone had three submissions, no confirmation and no settlement. The KMS returned `false`. An `eth_call` accepted the proof. Sequential `eth_simulateV1` calls then confirmed the verdict, emitted `Refunded` for the sponsor and returned `refunded=true`, all **in simulation only**. This is not evidence of a mined refund or a decrypted sponsor balance.
- At 02:10:03 UTC [confirmResult](https://testnet.bscscan.com/tx/0xb5be433d873c0651393a09f4520fca0c1b0dad92c8e85e30d22c7f8de58b2a53) accepted the 521-byte proof and emitted `ResultConfirmed(false)` in block `150452843` (410,800 gas).
- At 02:10:08 UTC [refund](https://testnet.bscscan.com/tx/0xab1c69f7dc5888579cb709427f0e7a1d168d1484a4d070f760b83d934073ac4f) emitted `Refunded` for the original sponsor in block `150452853` (474,957 gas). Combined fees: 0.0000885757 tBNB. This was a rejected verdict, not a timeout. The contract reports `resultConfirmed=true`, `resultVerified=false`, `released=false`, `refunded=true`.
- At 02:10:46 UTC the sponsor decrypted the post-refund token balance after gateway consensus. This separate offchain check did not repeat either transaction. The earlier escrow handle warning in the log is historical; the balance is an account snapshot, not the individual refund amount.

The rehearsal runner is resumable and env-key only. Positive settlement is the default; the negative
refund branch uses a separate evidence artifact:

```bash
node scripts/bnb/sealed-payroll-e2e.mjs
DEMO_SCENARIO=negative node scripts/bnb/sealed-payroll-e2e.mjs
```

The negative scenario uses two low-confidence yes ballots and one high-confidence no ballot. That
combination tests the affirmative confidence threshold: encrypted binary yes count can pass
while the confidence-weighted threshold still fails, producing the encrypted refund path.

### Original Zama support escalation packet

This packet is preserved as incident evidence. It was accurate while consensus was missing; the
recovery checkpoint above is the current state. If a similar outage recurs, send a concise packet like
this to Zama support/Discord rather than a vague
“decryption does not work” report:

```text
BSC testnet (chain 97), FHEVM v0.14, @zama-fhe/sdk 4.0.0-alpha.16.
Milestone finalization tx:
https://testnet.bscscan.com/tx/0x3494cc2fac0fe7ecd893adf4adfccca7ddbec5c8c318ba4500c51c2f538104c1

The receipt contains the ACL/public-decryptability log for final verdict handle
0x5180eedc902c803f574fc42b4dce1a5269c29e3018ff00000000000000610000.
Related computed/input handles:
0x7446bf50d10b501f8cee6b29a34d67f1aa4fce7721ff00000000000000610500
0xe3c36871cb50c1048774e186dd58edb4ac0525ac28ff00000000000000610200
0x23e956d86339557fd792226712ecddbc007091c028ff00000000000000610400

On gateway chain 10901 / CiphertextCommits 0xE327808C4aD514D6bd405e1f12cC86Fcd08e5228,
each handle still has only one AddCiphertextMaterial submission, all from
0xefcfbE659c055e52de50Df781a14B7F3D934db79. The final verdict's first submission was gateway tx
0xa12ac75baaa85e6c345cf7ca5f6c6317752d96ae9ac0df2bf517fca8000c3931 at block 40725192.
As of 2026-12-24 21:38 UTC / gateway block 40794963 there is no second/third submission and no
AddCiphertextMaterialConsensus; relayer public decrypt returns 503 readiness_check_timed_out.

This does not appear unique to our handles: in a scan of 3,493 handles first committed in gateway
blocks 40724500-40726000, only 131 had consensus by block 40789278 while 3,362 still had exactly one
submission, even though all five registered coprocessor sender addresses were active in a recent
2,000-block window. Is the BSC coprocessor set currently backlogged or is there a malformed
integration parameter in these ciphertexts? Is there a supported way to trigger/confirm catch-up?
```

Do not paste private keys, plaintext sponsor financial data, or verifier plaintext choices beyond the
rehearsal values already intentionally disclosed in the public artifact.

2026-12-24 escalation status: posted as an independent confirmation on Zama SDK issue
[#1158](https://github.com/zama-ai/sdk/issues/1158#issuecomment-8047203171), which reports the same
BSC testnet ciphertext-readiness outage from Zama's own cUSDCMock. Discord tech-support is read-only
for new members and directs developers to the forum/GitHub support path, so the GitHub issue is now
the canonical escalation thread to watch.

## Contract design

New additive contract: `WeftSealedPayroll.sol`

It deliberately reuses the proven v2 consensus algebra from `WeftMilestoneConfidentialWeighted.sol`, while replacing native-token escrow with ERC-7984 settlement.

### Roles

- **Sponsor:** creates and funds the milestone; receives refund if verification fails or verification never completes.
- **Builder/payees:** receive confidential payout if the milestone is verified.
- **Verifier agents:** authorized in the existing `VerifierRegistry`; submit encrypted ballots after deadline.
- **Anyone:** may call release/refund after the public verdict proof is confirmed, because those functions do not expose plaintext amounts.

### State

Per milestone:

- sponsor, builder, metadata hash, deadline;
- encrypted escrowed amount: `euint64`;
- plaintext verifier count;
- encrypted yes count: `euint8`;
- encrypted confidence-weighted yes tally: `euint32`;
- encrypted final verdict: `ebool`;
- plaintext lifecycle booleans only after proof confirmation;
- plaintext split recipients and basis points.

Split recipients and basis points are public. That is acceptable for the first hackathon slice: the confidentiality target is compensation amounts and verifier judgments, not participant identity.

### Functions

1. `createMilestone(...)`
   - sponsor creates a milestone, builder, deadline and split table;
   - validates deadline and that split shares sum to 10,000 bps;
   - initializes encrypted counters and verdict.

2. `fundMilestone(milestoneHash, encryptedAmount, inputProof)`
   - callable by the sponsor;
   - sponsor must first make the payroll contract an ERC-7984 operator;
   - converts `externalEuint64` to `euint64` with `FHE.fromExternal`;
   - calls `confidentialTransferFrom(sponsor, address(this), amount)`;
   - accumulates the returned **actually transferred** ciphertext into escrowed amount;
   - closes at the milestone deadline so the payout cannot change after verification begins;
   - never emits or stores plaintext amount.

2a. `grantEscrowAccess(milestoneHash, viewer)`
   - sponsor-controlled ACL disclosure of the current escrow ciphertext;
   - intended for the builder and verifier panel, who need to verify funding adequacy without making the amount public;
   - automatically re-grants the updated escrow handle to registered viewers after later top-ups.

3. `submitWeightedVerdict(...)`
   - callable only by registered verifiers after deadline;
   - encrypted ballot is clamped to `{0,1}` so inflating the encrypted input cannot fake quorum;
   - encrypted confidence is clamped to `[1,100]`;
   - computes `weightedVote = FHE.mul(ballot, confidence)`;
   - accumulates binary and weighted tallies with `FHE.add`;
   - requires both encrypted gates:
     - binary quorum: `yesVotes >= quorum` (default 2 of 3);
     - confidence quorum: `weightedTally >= weightedThreshold` (default 100);
   - when all verifiers have voted, marks the final `ebool` publicly decryptable.

4. `confirmResult(...)`
   - verifies the KMS decryption proof with `FHE.checkSignatures`;
   - stores only the final plaintext boolean;
   - individual votes, confidence values and weighted tally remain encrypted.

5. `release(...)`
   - only after confirmed positive verdict;
   - computes encrypted split amounts with `FHE.mulDiv(total, shareBps, 10_000)`;
   - transfers each encrypted amount with ERC-7984 `confidentialTransfer`;
   - uses the final split as encrypted remainder to avoid rounding dust;
   - emits no plaintext amounts.

6. `refund(...)`
   - after confirmed negative verdict, or after deadline plus grace when quorum never finalized;
   - transfers the full encrypted escrowed amount back to sponsor;
   - emits no plaintext amount.

## Privacy model

### Encrypted onchain, with explicit authorized decryption

- sponsor deposit/payroll amount;
- actual token amount moved into escrow;
- each verifier's yes/no ballot;
- each verifier's confidence score;
- weighted tally;
- payout amounts to each split recipient;
- sponsor refund amount.

“Encrypted” here means ciphertext onchain and invisible to the public. It does **not** mean nobody can ever decrypt it: sponsor-selected viewers can user-decrypt the escrow handle, and token holders can user-decrypt their own balances.

### Public by design

- milestone existence, sponsor, builder/payee addresses, deadline and metadata hash;
- which verifier submitted, when they submitted, and their evidence-root hash;
- verifier count and lifecycle state;
- final boolean verdict after KMS proof confirmation;
- wrapping/unwrapping interactions with public underlying USDCMock if the user chooses those routes.

### Who can decrypt what

- Sponsor can decrypt their own token balance through the token ACL, knows the amount they originally encrypted, and can decrypt the escrow handle.
- Builder/payees can decrypt their own confidential token balances through the token ACL; the sponsor may also grant them escrow-handle access before voting.
- Verifiers can decrypt the escrow handle only if the sponsor grants access through `grantEscrowAccess`; this lets them verify funding adequacy without public disclosure. The payroll contract does not make individual ballots or confidence scores publicly decryptable.
- The final verdict is explicitly made publicly decryptable and then proven onchain.
- Zama coprocessor/KMS infrastructure processes encrypted values under the FHEVM trust model; this is not a claim of trustless zero-knowledge secrecy.

### Important operational caveat

If a sponsor wraps exactly the payroll amount from public USDCMock immediately before funding, an observer can infer the amount from the public wrap. The privacy-preserving operational pattern is to maintain a shielded cUSDC balance and fund payroll from that balance. The demo should explain this distinction rather than overclaim.

## Security notes

- ERC-7984 operator approval is powerful: it lets the operator move the sponsor's confidential tokens until expiry. The frontend must request a short expiry and clearly display it.
- The contract stores the token's returned transferred amount, not merely the requested amount, because confidential token transfers are branchless and may transfer less than requested if balances are insufficient.
- Encrypted branching cannot revert on encrypted comparisons. Release/refund accounting therefore always uses the actual encrypted escrow balance.
- Reentrancy guard and state updates before external token calls remain necessary even though the no-callback transfer overload is used.
- One ballot per verifier and verifier-registry authorization are unchanged from the proven Sepolia design.

## Demo flow

1. Sponsor mints or receives test USDCMock and wraps/shields a larger amount into cUSDCMock.
2. Sponsor sets the payroll contract as a short-lived ERC-7984 operator.
3. Sponsor creates a milestone for a builder and funds it with encrypted cUSDC.
4. Sponsor grants escrow-ciphertext access to the builder and verifier panel.
5. Public observer sees milestone participants and deadline, but no amount; authorized verifiers can user-decrypt the escrowed amount.
6. Three verifier agents independently inspect evidence.
7. Each submits encrypted ballot + encrypted confidence + evidence root.
8. Contract computes binary and weighted quorum on ciphertext.
9. Final verdict becomes publicly decryptable; anyone relays proof.
10. Positive verdict releases confidential payout; negative verdict refunds sponsor.
11. UI toggles between sponsor/verifier/public observer views to make the privacy boundary legible.

## Why this is differentiated

This is not merely a payment wallet or another encrypted token transfer. The novel composition is:

> confidential capital release gated by encrypted multi-agent evaluation.

The encrypted amount and encrypted judgment are both load-bearing. Removing FHE would either expose contractor compensation or allow verifier herding/free-riding before independent votes are complete.

## Frontend migration path — FHEVM v0.14 / BSC testnet

The existing frontend proves the sealed-ballot UX, but its encryption path is Sepolia-era and cannot be reused for the BNB deployment:

- `frontend/src/lib/fhe.ts` self-hosts the deprecated `@zama-fhe/relayer-sdk@0.4.x` UMD bundle and hard-codes `SepoliaConfig`;
- `frontend/src/hooks/useConfidentialMilestone.ts` and `useWeightedConfidentialMilestone.ts` hard-code Sepolia reads;
- `frontend/src/app/confidential/page.tsx` and `frontend/src/app/project/[hash]/*MilestoneView.tsx` present the old plaintext-ETH escrow demos.

Do not rewrite those production/legacy surfaces in one pass. Add an isolated hackathon surface first, then retire or relink the old demos after the BNB flow is proven.

### Target package set

Use the v0.14-aware alpha line, pinned exactly in `frontend/package.json` and committed in `package-lock.json`:

- `@zama-fhe/sdk@4.0.0-alpha.16`
- `@zama-fhe/react-sdk@4.0.0-alpha.16`

Rationale: alpha.16 already contains the real BSC testnet preset and depends on `@fhevm/sdk@0.14.8`; it is older than the very fresh late-December alphas. Upgrade to a newer alpha only after checking its release date and diff. The existing `viem@^2.48.4`, `wagmi@^3.6.5`, React 19 and TanStack Query 5 versions satisfy the alpha.16 peer ranges. Keep `.npmrc` `legacy-peer-deps=true` because RainbowKit is still the reason that setting exists.

The old `@zama-fhe/relayer-sdk` package and `scripts/sync-zama-sdk.mjs` can remain temporarily for the legacy Sepolia pages, but the BNB payroll route must not import `frontend/src/lib/fhe.ts` or `window.relayerSDK`.

### Chain and provider wiring

Add BSC testnet as a first-class wagmi chain while preserving existing chains:

- wagmi/viem chain: `bscTestnet` (`id=97`);
- Zama FHE chain preset: `bscTestnet` from `@zama-fhe/sdk/chains`;
- browser relayer transport: `web()` from `@zama-fhe/sdk/web`;
- wagmi adapter: `createConfig` from `@zama-fhe/react-sdk/wagmi`;
- provider: `<ZamaProvider config={zamaConfig}>` inside the existing wagmi/query providers.

The relevant BSC testnet preset values verified from the alpha SDK are:

- relayer: `https://relayer.testnet.zama.org`
- gateway chain id: `10901`
- ACL: `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`
- KMS verifier: `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB`
- input verifier: `0xDd378841F0125656b97818d9d371e1027Df4c424`
- wrappers registry: `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43`
- default host RPC: `https://bsc-testnet.bnbchain.org`

Allow `NEXT_PUBLIC_BSC_TESTNET_RPC_URL` to override the host RPC for reliability, but keep the preset's protocol addresses unchanged. The payroll UI should require chain `97` and show a switch-network action rather than silently reading the wrong chain.

### Contract bindings

The ABI arrays have been extracted into:

- `frontend/src/lib/abis/WeftSealedPayroll.json`
- `frontend/src/lib/abis/VerifierRegistryBnb.json`
- `frontend/src/lib/abis/ERC7984Token.json` — concise frontend surface for the official wrapper token (`setOperator`, `isOperator`, `confidentialBalanceOf`, metadata)

Add a separate BNB contract config module rather than overloading `CONTRACT_ADDRESSES.sepolia`:

- `NEXT_PUBLIC_WEFT_SEALED_PAYROLL_BSC_TESTNET`
- `NEXT_PUBLIC_VERIFIER_REGISTRY_BSC_TESTNET`
- `NEXT_PUBLIC_CUSDC_MOCK_BSC_TESTNET`, defaulting to `0xbD875FBC6048461f703691793049Da082CeF9e78`
- optional `NEXT_PUBLIC_USDC_MOCK_BSC_TESTNET`, defaulting to `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`

Use `getMilestoneCore`, `getSplits`, `encryptedVerdict`, `encryptedEscrowedAmount`, `getEscrowViewers`, `verifierVoted`, and `evidenceByVerifier` for reads. The raw `milestones` mapping getter is less convenient because the struct mixes encrypted handles and plaintext fields.

### Encryption calls

Use one batched encryption call per contract interaction. The resulting ciphertexts are contract-ready `bytes32` hex values and share one `inputProof`.

Funding:

```ts
const { encryptedValues, inputProof } = await encrypt.mutateAsync({
  values: [{ value: amountBaseUnits, type: "euint64" }],
  contractAddress: payrollAddress,
  userAddress: sponsorAddress,
});
// fundMilestone(milestoneHash, encryptedValues[0], inputProof)
```

Verifier ballot + confidence:

```ts
const { encryptedValues, inputProof } = await encrypt.mutateAsync({
  values: [
    { value: didComplete ? 1n : 0n, type: "euint32" },
    { value: BigInt(confidence), type: "euint32" },
  ],
  contractAddress: payrollAddress,
  userAddress: verifierAddress,
});
// submitWeightedVerdict(
//   milestoneHash,
//   encryptedValues[0],
//   encryptedValues[1],
//   inputProof,
//   evidenceRoot,
// )
```

Important details:

- cUSDCMock has 6 decimals; convert UI dollars with `parseUnits(value, 6)`, never 18 decimals.
- Encrypt for the **payroll contract**, not the token contract, because `WeftSealedPayroll` is the contract calling `FHE.fromExternal`.
- Before funding, the sponsor must call cUSDCMock `setOperator(payrollAddress, until)` with a short expiry. Display this as a powerful confidential-token approval, not a normal ERC-20 allowance.
- Optional self-service funding can use `useShield({ address: cUSDCMock })`; it handles underlying approval automatically. Prefer a fixed larger shield amount in demos so the exact payroll amount is not inferable from the public wrap.

### Public verdict decryption and proof relay

Use the alpha SDK directly for the proof-carrying public decryption because the contract needs both ABI-encoded cleartext and the KMS proof:

```ts
const result = await sdk.decryption.decryptPublicValues([verifiedHandle]);
// alpha.16 defaults to proof: true and returns:
// result.clearValues, result.abiEncodedClearValues, result.decryptionProof

await writeContract({
  address: payrollAddress,
  abi: WeftSealedPayrollAbi,
  functionName: "confirmResult",
  args: [milestoneHash, result.abiEncodedClearValues, result.decryptionProof],
});
```

Do not manually re-encode the boolean in the frontend. Pass `abiEncodedClearValues` exactly as returned for the exact handle list. After confirmation, anyone may call `release` or `refund`; neither reveals plaintext amounts.

For display-only public decryption, use `{ proof: false }` so cached clear values can be reused:

```ts
const values = await sdk.decryption.decryptPublicValues([verifiedHandle], { proof: false });
```

Before finalization this should fail or remain unavailable; surfacing that refusal is a useful part of the privacy demo.

### Authorized escrow decryption

There are two distinct gates, and the UI must not conflate them:

1. **Onchain ACL:** sponsor calls `grantEscrowAccess(milestoneHash, viewer)`;
2. **User-decryption permit:** viewer signs an EIP-712 permit for the payroll contract.

A viewer without the ACL grant must not be able to decrypt even after signing a permit. A viewer with the ACL grant still needs the wallet permit for user decryption. Prefer a contract-specific permit over the wildcard permit for the demo:

```ts
await grantPermit([payrollAddress]);
const values = await sdk.decryption.decryptValues([
  { encryptedValue: escrowHandle, contractAddress: payrollAddress },
]);
```

For token balances, use the token address in the input and include it in the permit list when needed. Sponsor/verifier/public observer lens toggles should make these states explicit:

- public: opaque handle only;
- authorized but no permit: “ACL granted — sign to decrypt”;
- no ACL: “not authorized by sponsor”;
- authorized + permit: decrypted amount with a “private to authorized participants” label.

### Recommended route structure

Add a narrow judge path instead of exposing the whole legacy product surface:

- `/confidential/payroll` — hackathon landing, create/join demo milestone, privacy explainer;
- `/confidential/payroll/[hash]` — sponsor/verifier/public milestone cockpit.

Reuse the visual grammar from `WeightedMilestoneView`, `SealedReveal`, `ConfidentialExplainer`, and `VerificationReceipt`, but change the finance copy: encrypted payroll escrow in cUSDCMock, not plaintext ETH staking. Keep the existing `/confidential` Sepolia page operational until the new route is proven; then add a prominent BNB payroll link and label the old demos as legacy protocol versions.

### Implementation order

1. Read the installed Next.js 16 docs before writing frontend code, per repo rules; install dependencies first or perform the install/verification in the approved remote environment.
2. Add pinned Zama alpha dependencies and BSC testnet provider wiring. Verify `next build` before contract UI work.
3. Add BNB contract config/ABI exports and read-only milestone cockpit.
4. Implement sponsor flow: create milestone → shield/fund wallet if needed → short-lived operator approval → encrypted fund → grant viewer access.
5. Implement verifier flow: encrypted ballot/confidence batch input → submit verdict → public evidence-root display.
6. Implement settlement flow: proof-carrying public decrypt → confirmResult → release/refund → encrypted balance verification.
7. Add the privacy lens and explicit “who can decrypt what” panel required by the Zama track.
8. Only then consider migrating or retiring the legacy Sepolia confidential pages.

### Operational risks to test early

- The first encryption may fetch a large FHE public key (the SDK documents roughly 50 MB) and generate proofs in a Web Worker. Lazy-load it only inside the payroll route, show progress, and verify production caching/COP/COEP behavior.
- Public BSC testnet RPCs can be slow or rate-limited. Keep an env override and do not put a private RPC key in client-side env unless exposure is acceptable.
- The browser worker may require bundler/CSP tuning. The `web()` transport supports an `offloadWorker` override; copy the SDK worker into `public` only if the default worker spawn fails.
- Unified permits require protocol v0.14. The BSC testnet preset includes `protocolConfigContractAddress`, so contract-specific permits should work; do not copy v1-era permit assumptions from the old frontend.

## Experience architecture — 2026-12-25

The public interface was rebuilt around progressive disclosure after tester
feedback: the earlier challenge displayed the loom, payment rule, both jobs,
simulator, privacy lens, sharing controls and technical tables at once, and hid
essential credibility behind drawers that testers did not open. The current
architecture gives each audience its own surface:

| Route | Audience | Shape |
|---|---|---|
| `/` | Curious visitor | The human problem — "The work is in. Who gets paid?" — one primary action |
| `/proof` | First-time evaluator | Five scenes, one task each: predict, discover (answer-specific reveal), land job B on exactly 100 on the stitch ruler, find who can read the amount on the privacy lens, decide a fresh case and open the recorded receipts |
| `/verify` | Technical judge | Four hash-linked spreads: settlements (receipts + verdict/settlement transactions), privacy & limits, the read-only check command, unrestricted confidence playground |
| `/confidential/payroll` | Sponsor | Four-stage agreement builder: terms → builder and deadline → payout split with a live allocation strip → full review before any wallet connection or signature |
| `/confidential/payroll/[hash]` | All participants | Outcome first; public terms & splits, privacy & access and the ciphertext inspector are deliberate secondary views, not drawers |
| `/portfolio` | Builder/curator | Pick receipts → review full IDs and sharing implications → open the woven portfolio |

Design rules applied throughout: one primary task per scene, one dominant call
to action, essential instructions never hidden in collapsed content, financial
permissions and consequences explicit before authorization, and motion used to
communicate state change rather than decorate. Simulations are always labelled
as local illustrations; recorded testnet outcomes are linked but never
editable.

## Three-minute Zama demo script

Use the two completed BSC testnet runs, not a live wait for the gateway. Keep the milestone suffix (`3e61` or `027a`) visible across cuts. Label each shot **recorded testnet**, **published test inputs**, **local simulation** or **separate GitHub example**. Do not present the scripted reviewers as autonomous agents or the GitHub example as paid work.

| Time | Beat | What the viewer sees |
|---|---|---|
| 0:00–0:12 | A decision | Two work orders, same contractor. Both got two yes votes in our published test cases. Why did only one pay? Show the two illustrated work tickets. |
| 0:12–0:32 | The buyer's problem | A sponsor wants evidence before releasing a milestone. The contractor wants private pay, and reviewers should not see each other's onchain votes. Show the public split and the encrypted funding input. |
| 0:32–0:53 | What changes the outcome | Make a prediction on `/proof` — the five-scene challenge. Both pass the count. Only A clears 100 affirmative points: 170 vs 10. A no vote adds zero. Drag B's other yes score so the total lands on exactly 100 and point out the unchanged recorded refund — then the fresh case (Yes · 100 with two nos) which still refunds, because one yes isn't two. |
| 0:53–1:16 | Why Zama | Follow a submitted ballot from encrypted handles through `FHE.mul`, `FHE.add`, the two comparisons and `FHE.and`. Only the resulting boolean is marked for public decryption. The KMS proof covers that output, not the quality of the reviews. |
| 1:16–1:40 | Verify both outcomes | Match `ResultConfirmed(true)` to `Released`, then `ResultConfirmed(false)` to `Refunded` for the original sponsor. Show both explorer links on the same receipt. This was not a timeout. |
| 1:40–2:02 | Change perspective | Show the same receipt in a fresh browser and an authorized test session. Distinguish sponsor-granted escrow access from a recipient checking their own balance. Mask private data. If live authorization is missing, show the recorded offchain result, labelled as such. |
| 2:02–2:25 | Real delivery evidence | Separate example: load Weft PR #2. It merged despite failed checks. Show one failed check, pinned commit and digest. A reviewer decides how to rate the evidence; the app does not automatically turn a merge into a yes. |
| 2:25–2:45 | Independently check | Run `node scripts/bnb/verify-receipts.mjs`. Explain the 14 matched transactions and the limits of public verification. Show the copy link action and reopen in a clean browser. |
| 2:45–3:00 | Limits and invitation | Test assets only. Public wraps can leak amounts. Production needs pre-shielded funds, fixed terms, proof-delay recovery and an audit. Close with the tested challenge URL and code link. |

For a social cut, use the prediction, reveal and the two settlement links. Keep the test-input disclosure on screen. Do not include a participant's private view. The [official Zama brief](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) calls for a three-minute pitch and an X thread or article; a short clip alone does not satisfy it.

## Live positive-path rehearsal transactions

Milestone `0x23b5e9237c325fab30bf7ee189c593277ff83af7c08d8da7701b26cee10b3e61`. These transactions are real BSC testnet state, not a mocked UI.
The vote/evidence plaintext values in the artifact are rehearsal disclosures for judges; they were never calldata.
Encrypted input values are represented onchain by handles such as
`0x55264e2c5290ce5d60eb39c0f40b077723e1c5ae450000000000000000610500`.

| Step | BscScan transaction | Gas used | Block / note |
|---|---:|---:|---|
| Create milestone | [`0x9e90351d7e…52ea3d`](https://testnet.bscscan.com/tx/0x9e90351d7ee3a2fdba9710c411a006866fe8d69b59d813475c24d8593b52ea3d) | 442810 | 150370935 |
| Mint public USDCMock demo liquidity | [`0x12ba758745…cac50f`](https://testnet.bscscan.com/tx/0x12ba758745c4e7193e910684c296ae1fe46526729b718c5ab1ea786081cac50f) | 52575 | 150370947 |
| Approve wrapper for public demo wrap | [`0xe96e5a5ea9…4992c3`](https://testnet.bscscan.com/tx/0xe96e5a5ea980ea0aad16e0f7c3cf62a99a58c0967550d2b3bc767291d44992c3) | 46892 | 150370959 |
| Wrap/shield USDCMock into cUSDCMock | [`0xeacbd8ea6f…bcb324`](https://testnet.bscscan.com/tx/0xeacbd8ea6f0de78d1b1e3971f2281a2a7467498c95fbd73cf1da477faebcb324) | 349560 | 150370963 |
| 15-minute ERC-7984 payroll operator approval | [`0x15a3c775e3…0727a5`](https://testnet.bscscan.com/tx/0x15a3c775e3df068bcbe856116e185fe174ee837847f7dd2270a831f6b30727a5) | 34098 | 150370968 |
| Encrypt + fund milestone escrow | [`0x2d70d2aa59…afadc4`](https://testnet.bscscan.com/tx/0x2d70d2aa599a03a7975d55179e79152c3edbe85504deededa2a96aed41afadc4) | 696510 | 150371013 |
| Grant builder escrow ACL access | [`0xe5be86d75a…02b1d3`](https://testnet.bscscan.com/tx/0xe5be86d75a09a5520466bd5176ac382ceb6e6d3f0e3b0b742de12a281502b1d3) | 147658 | 150371024 |
| Grant verifier 1 escrow ACL access | [`0xd5b8e14cc7…f56a17`](https://testnet.bscscan.com/tx/0xd5b8e14cc7609f2e853a21ad193e0fe93a9603a614a0e64658349ceaf3f56a17) | 130570 | 150371027 |
| Grant verifier 2 escrow ACL access | [`0xef18e578d2…f198c9`](https://testnet.bscscan.com/tx/0xef18e578d286b1bbcd5b94b432411e49b79189bc211cf437e14ff036a1f198c9) | 130570 | 150371030 |
| Grant verifier 3 escrow ACL access | [`0xf4a65b4b96…bf3152`](https://testnet.bscscan.com/tx/0xf4a65b4b960c432dd0d075c5e88229159b6ca6b4ef935d36c1d8782466bf3152) | 130570 | 150371034 |
| Verifier 1 encrypted ballot/confidence | [`0xfeaaf655d8…ced49f`](https://testnet.bscscan.com/tx/0xfeaaf655d8ea317262e87422a066a1c62c3aa85e4de64012915edb1b39ced49f) | 754064 | 150371496 — evidence root `0xaa5fa21c8b9fa243…` |
| Verifier 2 encrypted ballot/confidence | [`0x660b2f2aae…b3f95a`](https://testnet.bscscan.com/tx/0x660b2f2aae2f94a8b234171d96f365be72f7a02d5c82364313ff5166eeb3f95a) | 736976 | 150371525 — evidence root `0xc6089925a9c7a0d4…` |
| Verifier 3 encrypted ballot/confidence + finalization | [`0x3494cc2fac…8104c1`](https://testnet.bscscan.com/tx/0x3494cc2fac0fe7ecd893adf4adfccca7ddbec5c8c318ba4500c51c2f538104c1) | 809778 | 150371555 — evidence root `0xa7d355d70c79c72e…` |
| Confirm public verdict with KMS proof | [`0x9295481050…542a17`](https://testnet.bscscan.com/tx/0x9295481050d133aaac71c91ba637543572159f6c4796ad3a5a09cf1fd5542a17) | 410800 | 150422481 — `true` |
| Release confidential payout | [`0x4f4d5bc721…324111`](https://testnet.bscscan.com/tx/0x4f4d5bc721c878c0054b3c2d8b3d6d52d3ab9681a13b5f34ce676fbdb2324111) | 864189 | 150422492 |

Recipient balance decryption is offchain. The [rehearsal log](evidence/bnb-sealed-payroll-e2e.json)
contains deliberately disclosed test data and must not be used as a public receipt data source.

## Privacy matrix and trust model

| Data / state | Onchain representation | Who can decrypt | When it becomes visible | Design consequence |
|---|---|---|---|---|
| Requested funding amount | `externalEuint64` input proof, then ciphertext input | Sponsor knows it offchain; contract uses it transiently | Never published as plaintext | Calldata and BscScan show handles/proofs, not dollars. |
| Escrowed amount | `euint64` ciphertext accumulated from the amount actually moved by ERC-7984 | Sponsor automatically; builder/verifiers only after explicit `grantEscrowAccess` | Never public | Selective disclosure proves funding adequacy without revealing payroll to observers. |
| Individual completion ballot | `externalEuint32` input, clamped into encrypted `euint8` 0/1 | The submitting verifier knows its own offchain choice; no public or cross-verifier decryption path | Never public | The contract does not disclose earlier votes; reviewers can still coordinate offchain. |
| Confidence score | `externalEuint32` input, clamped into encrypted `[1,100]` | No public or cross-verifier decryption path | Never public | Low-quality/high-confidence manipulation is hidden from herding pressure but still weighted onchain. |
| Weighted vote/tally | `euint32` ciphertexts computed by `FHE.mul`/`FHE.add` | Contract only | Never public | Quorum arithmetic happens without opening individual judgments. |
| Verified-vote count | `euint8` ciphertext counter | Contract only | Never public | Even binary approval count is not leaked independently of the final verdict. |
| Final verdict | `ebool` ciphertext | Public only through KMS proof after all verifier slots close | After finalization and proof-carrying `confirmResult` | The minimal plaintext needed for settlement is revealed: one boolean. |
| Payout/refund amounts | ERC-7984 ciphertext transfer/balance state | Sponsor/recipient can user-decrypt their own authorized token state; public cannot | Never public | Settlement is financially confidential even though the verdict is public. |
| Split recipients and basis points | Public storage/events | Everyone | Creation time | Deliberately public in this slice so payout policy is auditable; identities/percentages are not the privacy target. |
| Deadline, timing, evidence roots, lifecycle booleans | Public storage/events | Everyone | As transactions occur | Needed for auditability and demo verification. Evidence roots are commitments, not evidence contents. |
| Operator approval expiry | Public ERC-7984 event/state | Everyone | Approval time | A short-lived approval demonstrates least-privilege authorization; it does not reveal the later encrypted transfer amount. |

### Trust model

- **Zama coprocessors** execute and commit ciphertext material under the protocol's coprocessor consensus. The dApp does not choose or trust a single offchain compute server.
- **Zama KMS** decrypts only handles authorized by the host-chain ACL. `confirmResult` verifies the returned KMS signatures/proof onchain before settlement.
- **The payroll contract** does not trust verifier plaintext reports: it computes ballot × confidence, quorum, weighted threshold and payout split arithmetic inside FHE.
- **The sponsor** controls selective escrow disclosure and receives the refund path, but cannot change recipients or basis points after creation and cannot release funds without the verified positive verdict proof.
- **Verifier agents** are still trusted for judgment quality. The protocol hides their independent judgments; it does not prove that their offchain review was correct. Evidence roots make review artifacts auditable without forcing contents public.
- **The contract owner** can tune quorum, max verifier count and weighted threshold in this hackathon slice. Those values are public, but a production deployment should freeze them per milestone at creation or put changes behind governance/timelock; do not overclaim immutable evaluation policy for the current prototype.
- **ERC-7984 branchless semantics** are intentional: token transfer success/failure does not reveal balance or amount. The payroll contract accumulates the ciphertext amount actually moved rather than assuming the requested input moved.
- **Network metadata privacy is out of scope** for the Zama track slice. RPC/wallet network-level leakage would be complementary Nym-track work, not a claim made here.

### Mainnet-readiness path

1. Replace mock liquidity with a production confidential stablecoin/wrapper from the protocol registry.
2. Keep short-lived operator approvals and pre-shielded treasury balances as default UX; just-in-time public wrapping is only a testnet convenience.
3. Add verifier identity/reputation/slashing and richer evidence storage before real payroll use.
4. Add operational monitoring for ciphertext consensus, KMS proof latency, token operator expiry and stuck settlement.
5. Audit the payroll contract, split arithmetic, refund griefing edge cases and wallet/permit UX before any mainnet value.

## Required Zama evidence package

Collect these in one judge-facing evidence file before submission:

- BSC testnet deployment addresses and transaction hashes for `VerifierRegistry` and `WeftSealedPayroll`.
- Contract verification links, preferably Sourcify and/or BscScan.
- Official token links/addresses: cUSDCMock and USDCMock.
- Full positive-path transaction links: create, operator approval, fund, escrow access grants, three verdict submissions, finalization, public decrypt/confirm, release.
- Negative-path transaction links: create/fund/votes/confirm/refund, or timeout refund if that is the branch demonstrated.
- Local verification output: [policy suite](../contracts-bnb/test/WeftSealedPayroll.t.sol) 19/19 passing (local FHEVM test environment) plus `next build`/lint output.
- Live web demo URL: intended production path `https://weft.persidian.com/confidential/payroll` once pushed through the normal Vercel deployment flow.
- Screenshots/screen recording of the three lenses: public observer, authorized verifier, recipient.
- A written privacy matrix: encrypted, public, who can decrypt, trust model.
- X thread/article URL and three-minute video URL.
- HackQuest submission links for codebase, app website, X post and video.

## Shared two-entry timeline

Today is 2026-12-24; the deadline is 2027-01-15 23:59 UTC. Weft/Zama is the primary critical path. Fourcast/NEAR is secondary and should not consume Zama-critical time before the partner credential exists.

| Date | Target |
|---|---|
| Dec 24 | Freeze designs. Start the NEAR partner-key request immediately. Inventory deployer/demo wallets and BSC testnet gas; do not commit any secret material. |
| Dec 25–26 | Deploy `VerifierRegistry` + `WeftSealedPayroll` to BSC testnet. Verify contracts. Script mint/shield/operator/fund smoke path against official cUSDCMock. Spike frontend dependency migration in the approved remote build environment. |
| Dec 27–29 | Build the payroll cockpit: chain gate, milestone reads, sponsor create/fund/grant flow, encrypted funding input. Keep legacy Sepolia UI untouched. |
| Dec 30–31 | Add verifier encrypted ballot/confidence flow, finalization state, public proof decrypt, confirm, release/refund. |
| Jan 1–2 | Add privacy lens, recipient balance decryption, failure/refund branch, empty/error states and mobile polish. Deploy preview. |
| Jan 3–4 | Execute and capture the full positive and negative BSC testnet evidence packages. Zama entry feature-complete by end of Jan 4. |
| Jan 5–6 | Fourcast checkpoint: if the partner credential exists, verify dry public/basic/advanced quotes and build the comparator/execution guard. If not, de-scope NEAR rather than endangering Zama polish. |
| Jan 7–8 | With explicit spend approval, execute the smallest credible confidential-intents leg and capture settlement evidence. No live spend without a fresh explicit approval. |
| Jan 9–10 | Finish Fourcast judge surface, honest privacy model, docs and evidence links. |
| Jan 11–12 | Record/edit both videos; write both X threads/articles; final copy-editing of privacy claims. |
| Jan 13 | Clean-browser QA of both live demos, all links, mobile viewport, wallet connect, decryption latency and error copy. Draft both HackQuest submissions. |
| Jan 14 | Submit Zama primary. Submit NEAR secondary only if end-to-end confidential evidence is real; otherwise do not submit a thin entry. |
| Jan 15 | Buffer for upload/link failures only. No new features. |

## External unblock actions

These are outside the codebase and should happen now, not at the end:

1. NEAR Intents partner credential for Fourcast — biggest secondary-entry blocker.
2. BSC testnet gas in the deployment and demo wallets.
3. Test USDCMock/cUSDCMock inventory for sponsor and recipient wallets.
4. Decide which existing wallets represent sponsor, builder, collaborator and three verifier agents; record only public addresses in docs.
5. Confirm the normal Vercel production deployment path for Weft and Fourcast before video day.
   2026-12-24 resolution for Weft: the correct project is under the `papas-projects-5b188431`
   Vercel team, with `weft.persidian.com` verified, root directory `frontend`, and git connected to
   `thisyearnofear/weft`. Pushing commit `401cd83` to `main` automatically produced a ready production
   deployment in 1m 14s. Production checks passed for `/confidential/payroll` (200,
   `Cross-Origin-Embedder-Policy: require-corp`) and `/zama-v14/encrypt.worker.js` (200,
   `application/javascript`, COEP plus `Cross-Origin-Resource-Policy: same-origin`); the live
   milestone page renders the released positive rehearsal state with `crossOriginIsolated=true`.
   Fourcast still needs its own deployment-path check before its video day.
