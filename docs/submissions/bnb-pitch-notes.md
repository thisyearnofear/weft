# Sealed Payroll | Recording and launch notes

Working narration for a three-minute product capture, not a claim that a pilot has taken place. Match the [shot list](../BNB_PRIVACY_HACKATHON.md#three-minute-zama-demo-script). Leave space for viewers to read the receipts. Use the team's own voice and words for the final take.

## Narration

**0:00 | Two decisions**

Two work orders. Same contractor. On each, two of three reviewers said yes. The team got paid for one. The sponsor got a refund for the other. Which one would you pay?

**0:12 | The work**

Imagine hiring a developer to build a checkout integration. You want to know it works before paying. The developer doesn't want their rate on a public ledger. And the last reviewer shouldn't be able to copy the first two votes from the chain.

**0:32 | Make a prediction**

Here are the test inputs we chose to disclose. Each job needs two approvals worth at least a hundred points together. Ninety plus eighty clears it. Five plus five doesn't. A no adds nothing. Try moving that second example from ninety-nine to a hundred. The prediction changes. The real receipt doesn't.

**0:53 | Why encryption matters**

Here's one of the six actual submissions on BNB Smart Chain testnet. You can see the reviewer address and when they voted. You can't read the vote or its confidence here. With Zama, the contract counts approvals, multiplies each ballot by its confidence, and checks both thresholds while those values are still encrypted.

**1:16 | Follow the money**

Only the final yes or no is opened publicly. Weft checks a signed proof of that result. For A, here's the confirmation and the separate release to two recipients. For B, the contract accepted a negative result, then returned escrow to the sponsor. That refund wasn't a timeout.

**1:40 | Who can see what**

Anyone can inspect these receipts without a wallet. The split percentages are public. The sponsor can grant access to the escrow amount. Each recipient can check their own confidential token balance. A balance is an account snapshot, not a public record of one payment.

**2:02 | What the proof doesn't tell you**

The proof doesn't say the developer did a good job. Take this separate example from our own repository. The pull request merged, but some checks failed. A reviewer can save the exact commit and check results, compare the file against a digest, and decide which failures matter for the agreement.

**2:25 | Check it yourself**

We match fourteen mined transactions to the two work orders, from funding and sealed ballots to confirmation and settlement. No signing key needed. Open a receipt and share the public record. Your private notes don't go with it.

**2:45 | Limits**

These are test tokens. A public deposit can give away the amount. Real payroll needs a pre-funded confidential treasury, fixed terms, a recovery plan for delayed proofs, and an audit. Try the challenge yourself.

## Publication plan

- **X opening:** invite a prediction with the two unlabeled outcomes still hidden. Attach the pre-answer capture and link to `/proof` on the published site. Avoid disclosing the answer in the preview. Lead with zero risk — test tokens, no wallet connection, nothing real at stake. First-contact feedback showed readers assume real money is involved, and "no wallet needed" alone did not correct that.
- **Follow-up:** show the reveal with the test-input label visible; explain the two gates and why a no vote is not a veto.
- **Evidence:** pair the confirmation and settlement links from the [judge walkthrough](bnb-sealed-payroll.md). Explain why a testnet refund is different from a local simulation. Link the checker.
- **Privacy:** explain who can see the public record, escrow, and personal balances. Distinguish test fixtures from real evaluations. Include the public wrapping caveat.
- **Close:** link the three-minute video and public repository. Ask what would make the receipt useful in a reader's next contractor agreement. Be honest about what the demo cannot claim: trust in a payment tool accrues with market presence. What the demo can show is a decision process that is private in the inputs and independently checkable in the outcome — that distinction is the pitch, not a shortcut to adoption.

## Release checks

After publication approval, open all four required links signed out: repository, website, X introduction, and video. Check `/proof` on a phone, both receipt explorer links, and the GitHub example from the published build. The code link should expose the exact submitted revision and the media link must not point to a local or ignored file. Record any actual tester results separately from the two team-operated settlements.
