# Weft Sealed Payroll | Judge walkthrough

> **Submission record (submitted 2026-12-26, BNB Privacy Hackathon, HackQuest)**
>
> | Field | Value |
> |---|---|
> | HackQuest project | [weft — sealed payroll](https://www.hackquest.io/projects/weft-%E2%80%94-sealed-payroll) — Meets Entry Standard |
> | Prize track / custom track | Zama — Confidential Onchain Finance |
> | Codebase URL | https://github.com/thisyearnofear/weft |
> | App website URL | https://weft.persidian.com/proof |
> | X post URL | https://x.com/UNgethe/status/2136725576002261111 (two-post thread) |
> | Video pitch URL | https://youtu.be/mSU4Lttc2ds (unlisted, 1m 49s) |
>
> The older `weft` HackQuest project is frozen because the OKX.AI Genesis hackathon is in its voting phase; the sealed-payroll entry is a separate project. The pitch video source lives in `videos/bnb-zama-pitch/` (render: `renders/bnb-zama-pitch-v1.mp4`). The video was also uploaded as the project's demo and pitch video on HackQuest.

A sponsor wants to pay a contractor without publishing compensation or giving the last reviewer a chance to copy earlier onchain votes. A confidential transfer alone cannot decide whether the reviews justify releasing escrow. Weft evaluates the payment rule on ciphertext and publishes a verifiable decision.

## The payday challenge

Open [the challenge](https://weft.persidian.com/proof). No wallet, sign-up or real funds required. Five scenes, one task each:

1. **Predict** which of two work tickets pays — a checkout job and an order-tracking job, each with three reviewers and visible yes/no confidence threads. The A/B job titles are illustrative; the real records are settlement receipts.
2. **Discover** why only one paid: affirmative confidence threads combine against the 100-point threshold (170 vs 10); the no votes end at zero. The explanation responds to the answer you actually picked.
3. **Experiment** — drag job B's other yes score along a stitch ruler to land the total on exactly 100. ±1 steppers make the precise value reachable on touch; the recorded refund never changes.
4. **Explore** who can see the funded amount: the decision loom seals the votes, and the same fictional receipt is viewed as public, client and recipient to see who can read the amount.
5. **Decide** a fresh case — one reviewer is certain (Yes · 100) and two say no. Pay or refund, get the reason, then inspect the two recorded receipts.

The three jobs are illustrations. The two linked A/B receipts are real BSC testnet records; C is simulated. Your answers never submit a ballot or change a payment. The demo counts first choices by channel, not unique people. Roles and written feedback stay local unless you share them yourself.

Skip straight to [settlements](https://weft.persidian.com/verify#receipts), [privacy and limits](https://weft.persidian.com/verify#privacy), [the read-only check](https://weft.persidian.com/verify#check) or [the score simulator](https://weft.persidian.com/verify#playground).

Build screenshots: [Prediction](../evidence/bnb-payday.jpg) · [Privacy on mobile](../evidence/bnb-payday-privacy.jpg) · [Result and receipts](../evidence/bnb-payday-result.jpg) · [GitHub evidence on mobile](../evidence/bnb-github-evidence.png)

<details>
<summary>Why a simple majority would have paid both</summary>

| Published rehearsal inputs | Approvals | Confidence from yes votes | Confirmed verdict | Mined action |
|---|---:|---:|---|---|
| [A](../evidence/bnb-sealed-payroll-e2e.json) | 2 of 3 | 90 + 80 = 170 | true | Release to two recipients |
| [B](../evidence/bnb-sealed-payroll-e2e-negative.json) | 2 of 3 | 5 + 5 = 10 | false | Refund to sponsor |

The examples use two gates: at least two yes votes **and** at least 100 affirmative confidence points. A no vote adds zero; it is not a veto. These numbers come from the [scripted fixtures](../../scripts/bnb/sealed-payroll-e2e.mjs), not the public chain. The contract exposes the submission count, not the yes count or scores. The KMS proof authenticates the decrypted verdict, not a reviewer's diligence.

</details>

## Reconcile both settlements

From the repository root with Node 22 and the frontend dependencies installed:

```sh
npm ci --prefix frontend
node scripts/bnb/verify-receipts.mjs
```

The [read-only checker](../../scripts/bnb/verify-receipts.mjs) uses BSC testnet (97) and no account. It reconciles **seven transactions per work order**: creation, funding, three submissions (the third finalizes), confirmation and settlement. It checks the emitting contract, milestone IDs, event data, transaction order, recorded blocks and gas, `confirmResult` calldata and proof length, then compares `getMilestoneCore` with the expected final state. It checks that the contract accepted the proof, not the KMS signatures independently.

| 25 Dec 2026 check | Transactions matched | Confirmation block | Settlement block | Final flags: confirmed / verified / released / refunded |
|---|---:|---:|---:|---|
| A | 7 | 150422481 | 150422492 | true / true / true / false |
| B | 7 | 150452843 | 150452853 | true / false / false / true |

Both confirmations carried 521-byte proofs. The checker does **not** measure transfer amounts, reviewer accuracy or adoption. If an RPC returns a missing historical receipt, set `BSC_TESTNET_RPC_URL` to a chain-97 endpoint retaining those blocks. Do not rerun the transaction rehearsal to check a receipt.

## Inspect without a wallet

1. Open the [released receipt](https://weft.persidian.com/confidential/payroll/0x23b5e9237c325fab30bf7ee189c593277ff83af7c08d8da7701b26cee10b3e61). Compare the public recipients and split percentages with the encrypted amount and ballot handles.
2. Check the [proof confirmation](https://testnet.bscscan.com/tx/0x9295481050d133aaac71c91ba637543572159f6c4796ad3a5a09cf1fd5542a17) and [release](https://testnet.bscscan.com/tx/0x4f4d5bc721c878c0054b3c2d8b3d6d52d3ab9681a13b5f34ce676fbdb2324111). The KMS proof covers the final boolean. Both test recipients subsequently decrypted their own balances offchain. These are balance snapshots, not public transfer amounts.
3. Compare the [second receipt](https://weft.persidian.com/confidential/payroll/0xff7d62a0f9f309bc03e16e4fcea173fa600cab9a4b70e989bb4eea8f2eae027a): [creation](https://testnet.bscscan.com/tx/0x716e84f11c7c534a08b0cd6b9edeade09269dd1fdbc561fbb33c072537938710), [funding](https://testnet.bscscan.com/tx/0xa9e1466d7333bb75af99363479f882ef43b478430bee8e77936507ce44f799e2), ballots [one](https://testnet.bscscan.com/tx/0xde05790c0e2366dafbddc1682ba507f2088f854895813ffaa675bff7c9896d88), [two](https://testnet.bscscan.com/tx/0x3f4a7d856e2a21104762677d8e7036fcbf576ba659fbc2aa0d8ff2a06826afae), [three](https://testnet.bscscan.com/tx/0x5e7919652e9416ae97a42ff4eccd32b7ca4ccbe25a7343ed2ad53a9748d67d54). The [proof confirmation](https://testnet.bscscan.com/tx/0xb5be433d873c0651393a09f4520fca0c1b0dad92c8e85e30d22c7f8de58b2a53) recorded `false` and the [encrypted refund](https://testnet.bscscan.com/tx/0xab1c69f7dc5888579cb709427f0e7a1d168d1484a4d070f760b83d934073ac4f) returned escrow to the sponsor. This was not a timeout. The sponsor then decrypted the post-refund account balance offchain.

The app leads with the human problem at `/` — "The work is in. Who gets paid?" — and offers three paths: experience the idea (`/proof`), use the product (`/confidential/payroll`), or verify the implementation (`/verify`).

Each receipt page leads with its outcome and woven artwork. Secondary depth is one deliberate step away rather than collapsed drawers: **Public terms & splits** (participants, full recipient wallets, percentages, deadlines, commitments), **Privacy & access** (who can see what) and the **ciphertext inspector** (the encrypted handles themselves). Creating a work order is a four-stage agreement builder — terms, builder and deadline, payout split with a live allocation strip, then a full review screen before any wallet connection or signature. The payment split, network, privacy caveats and the exact consequence of signing are visible before authorization. `/portfolio` follows the same rhythm: pick receipts, review the full IDs and the sharing implications, then open the woven portfolio. Anyone can curate public records; a portfolio is not evidence of wallet ownership. The artwork illustrates the record, not the proof.

[Two outcomes](../evidence/bnb-two-outcomes.png) · [Refund receipt](../evidence/bnb-refund-receipt.png) · [Mobile receipt](../evidence/bnb-refund-mobile.png)

## What to verify

- [Deployment manifest](../../contracts-bnb/deployments/bsc-testnet.json) and [contract](../../contracts-bnb/src/WeftSealedPayroll.sol): encrypted yes count and the sum of yes ballots multiplied by confidence must both pass. The contract checks the KMS proof before release. It does not prove that reviewers assessed the evidence correctly.
- [Transaction ledger](../BNB_PRIVACY_HACKATHON.md#live-positive-path-rehearsal-transactions) and [privacy matrix](../BNB_PRIVACY_HACKATHON.md#privacy-matrix-and-trust-model): wallets, percentages, timing, evidence hashes and ciphertext handles remain public. Public wrapping can reveal amounts by inference; a real treasury should shield liquidity in advance.
- [Contract tests](../../contracts-bnb/test/WeftSealedPayroll.t.sol) and [browser encryption check](../evidence/bnb-browser-sdk-check.json). The harness deliberately records demo plaintext; public receipt sharing does not read it.

## Try a real delivery artifact separately

Open `/confidential/payroll#github` — a focused evidence scene, separate from the agreement form — and press **Load evidence** for [Weft PR #2](https://github.com/thisyearnofear/weft/pull/2). Nothing is fetched while typing; the load is explicit. This historical PR merged, but its head commit had both successful and unsuccessful check runs. Look at the pinned head SHA and individual checks, not just the merge label. Download the manifest, keep its digest separately, then switch to **Compare a manifest** and verify the original file and a modified copy against the same digest. Only the exact original bytes should match; comparison reads local bytes only and uploads nothing. A GitHub re-fetch can produce a different snapshot if a check is rerun.

This is an evidence inspection exercise, **not a third settlement**. Neither recorded work order used that PR. Their review roots commit to fixture references, not real review documents. The new flow lets a sponsor include an issue and optional snapshot digest in the work order metadata commitment. A reviewer can separately use a manifest digest as their ballot's public evidence root. The contract does not compare those roots or fetch GitHub. File matching alone proves neither who supplied the digest nor that the work is acceptable.

## Reproduce the policy tests

```sh
cd contracts-bnb
forge soldeer install
forge test --match-contract WeftSealedPayrollTest -vv
```

The Foundry run passed **19 of 19** tests in the FHEVM test environment with a mock token. These are contract behaviors, not 19 real payments. The additional policy checks exercise the following cases:

| Test condition | Observed result |
|---|---|
| Two yes votes worth 99 | Release refused; one refund; duplicate refund refused |
| Two yes votes worth 100 | One release; repeated release and subsequent refund refused |
| Two yes votes worth 101 | Release to the builder |
| One yes worth 100 | Release refused despite meeting the confidence threshold |
| Finalized, proof still missing after grace | Neither release nor timeout refund; subsequent valid proof accepted |
| Builder tries to grant escrow access | Refused; viewer list remains empty |
| Duplicate and unregistered reviewer submissions | Both refused; submission count remains one |

For the actual deployment, see the [source verification record](../../contracts-bnb/deployments/bsc-testnet.json) and [BSC testnet payroll contract](https://testnet.bscscan.com/address/0xaF946Fdbe5005f19da1842f683b4D2227B34964E).

## What still needs work before real payroll

The BSC build adds ERC-7984 escrow, split release and refund to Weft's earlier Sepolia sealed voting work. It uses test liquidity, a managed verifier registry and owner-adjustable thresholds. Freeze policy per agreement, establish independent reviewer governance and dispute handling, and audit settlement before using real funds. A timeout can refund an **unfinalized** work order after its grace period; it cannot rescue a finalized verdict awaiting a proof. During the [gateway incident](../BNB_PRIVACY_HACKATHON.md#gateway-outage-recovery-and-settlement-checkpoint), the rehearsals resumed after consensus. The [preflight](../evidence/bnb-refund-preflight.json) was a simulation, not the mined refund.
