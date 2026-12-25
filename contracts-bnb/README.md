# Weft Sealed Payroll — BNB Chain testnet

Additive Zama/FHEVM v0.14 contract slice for the BNB Privacy Hackathon.

## Contracts

- `WeftSealedPayroll.sol` — ERC-7984 confidential milestone escrow + sealed weighted verifier consensus.
- `VerifierRegistry.sol` — owner-managed verifier registry, copied additive for chain-independent deployment.
- `MockConfidentialToken.sol` — local test token only; never deploy it as the demo token.

The production demo token is official Zama cUSDCMock on BSC testnet:
`0xbD875FBC6048461f703691793049Da082CeF9e78` (6 decimals).

## Verify

Use the real Foundry binary. On this machine `forge` in `~/.local/bin` is an unrelated CLI:

```bash
~/.foundry/bin/forge soldeer install
~/.foundry/bin/forge build
~/.foundry/bin/forge test -vv
```

`contracts-bnb/soldeer.lock` is committed intentionally. It pins the exact FHEVM/forge-std archives and the
`encrypted-types` git commit needed by fresh clones and CI; do not delete it when cleaning local dependency
artifacts.

[Policy suite](test/WeftSealedPayroll.t.sol): 19 passing tests covering encrypted funding, operator approval, high/low-confidence quorum, affirmative confidence threshold, encrypted split release, timeout refund, closed voting, and split validation — plus boundary quorum/rejection, replay (settle-once), sponsor-only access, and single-vote registration checks.


## Live BSC testnet deployment — 2026-12-24

Canonical deployment metadata: `deployments/bsc-testnet.json`.

| Contract | Address | Deployment tx |
|---|---|---|
| VerifierRegistry | `0x4621743B127978B0c4c9950c1d2696954c27610b` | `0xbea4e459e8c3d98e90c1f817217b5f7a79166da843c39354b444a03f3d24962f` |
| WeftSealedPayroll | `0xaF946Fdbe5005f19da1842f683b4D2227B34964E` | `0x8667cd3ff14ce25cd7d9bc9185c9ba62ca6424019153c0aa24b9bae7f58ee309` |

Both contracts were verified on Sourcify with status `match`. The three demo verifier
addresses were registered during deployment; see the JSON file for public addresses and tx hashes.

## Deploy to BSC testnet

```bash
cp .env.example .env
# fill PRIVATE_KEY and optional verifier addresses, then:
source .env
~/.foundry/bin/forge script script/DeployWeftSealedPayroll.s.sol \
  --rpc-url "$BSC_TESTNET_RPC_URL" \
  --broadcast \
  --verify \
  --verifier sourcify
```

Do not deploy or fund with real mainnet assets. BSC testnet only.

## Privacy boundary

Encrypted: deposit amount, escrow balance, individual ballots, confidence scores, weighted tally, payout amounts, refund amount.

Public: participants, verifier submission timing/evidence roots, deadline, split recipients/bps, lifecycle events, and the final boolean verdict after KMS proof confirmation.
