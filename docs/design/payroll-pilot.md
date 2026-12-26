# Weft Sealed Payroll: first-use study

**Goal:** Can a contractor or sponsor explain a decision and verify its public record without help? This is not a recruitment list or a claim of adoption. Use an anonymous session label; keep identities, private messages and raw notes out of this repository.

## First attempt

Recruit for one task, not a wallet connection. Use a public build of the same revision as the evidence. No downloads, funds, accounts, keys or extensions. Do not show the walkthrough, answer, or the demo video first.

> No wallet or real money. Try the [testnet challenge](https://weft.persidian.com/proof) without help. Which decision made you hesitate?

After their first attempt, ask in order:

1. Who got paid or refunded, and why? What would have happened with a simple majority?
2. Can you show me the transaction that backs up your answer? How is it different from a timeout?
3. Which facts did the contract reveal, and where did the numbers on the challenge come from?
4. What, if anything, did changing the slider change outside the page?
5. Think of the last milestone you delivered or approved. What would you need before trusting this receipt for that job?

Do not coach during the task. Record first choice separately from understanding after reveal. If they get stuck, capture the exact point before offering help. Ask for separate explicit permission before publishing any quote, recording, or attribution.

| Observation | Count as unaided only if the participant... |
|---|---|
| Decision | Explains why B misses the affirmative confidence requirement, not a veto |
| Provenance | Finds the mined refund, not only the proof or simulator |
| Privacy | Distinguishes published example inputs from public onchain facts and private amounts |
| Control | Understands that the slider cannot change a recorded settlement |

Report observed counts with denominators and device mix, including incomplete sessions. Aim for five sessions across mobile and desktop, including someone who approves work and someone who delivers it. General UX reviewers can find friction; don't count them as payroll customers. Do not call a public invitation, page view, or team QA a completed session.

## Reading the challenge results

Use a separate first-touch link per channel, e.g. `/proof?src=alphabeta`, `/proof?src=zama`, `/proof?src=sideproject` or `/proof?src=ethdev`. Compare `weft-event` log entries for `props.version = 2` in the same UTC window and source. Record counts while runtime logs are still available.

- **Completion:** `proof_complete` / `proof_start`. Completing now requires answering C, not just viewing a receipt.
- **First answer on C:** report `verdict = refund` among `proof_complete` events. The one yes vote misses quorum. This is a comprehension signal, not proof of learning.
- **Friction:** compare `proof_answer`, `proof_point_added` (reached or passed 100), `proof_lens` (first view tried) and `proof_case` (reached C). Compare counts, not individual paths.

Include raw denominators. Events fire at most once per challenge mount; reloads, lost events and sessions spanning a window can skew ratios. Unknown sources are unattributed. A copied stamp, a copy attempt or a correct guess does not identify a tester. Exclude internal QA; never infer hiring intent from a completion.

## Optional developer follow-up

Give a willing developer the public PR example. Ask whether "merged" suffices if a required check failed. Have them point to the commit and the check they relied on, save the manifest, and compare the original and an edited copy with the original digest. Ask what else they would need to verify the evidence. This is not an evaluation of the historical contributor.

## Separate, opt-in work-order pilot

1. Agree on a real issue, a capped deliverable, acceptance criteria, named required CI checks and review deadline before work begins. Agree any real compensation separately; **mock tokens have no cash value**. Never imply testnet participation is paid work.
2. Use an existing public contribution or a consensual scoped task. Have the contributor provide a public pull request. Record the commit and check snapshot, review missing or inconclusive checks, and distribute the exact same manifest out of band. Do not publish private client material.
3. Have reviewers assess the deliverable independently. Document which inputs are real, which actors are team-operated, and any missing evidence. Only registered verifier wallets can submit; a volunteer testing the UI does not need one.
4. Separately authorize any testnet funding, signatures and transactions. After settlement inspect the public receipt and the permitted account view separately. Sharing is optional and excludes notes, plaintext votes and decrypted balances.
5. Record actual outcome, waiting states, unresolved issues and whether the sponsor wants to repeat. A PR inspection alone is not a payroll pilot.

## Outreach log

| Date (UTC) | Channel | Ask | Outcome |
|---|---|---|---|
| 2026-12-25 | Reddit r/SideProject feedback thread | Unguided 60-second challenge, first-use friction | Pending |
| 2026-12-25 | X landing-page feedback thread | Five-second clarity review | Pending |
| 2026-12-25 | X freelancer-tools thread | Headache framing + 60-second challenge | Pending |
| 2026-12-25 | X, practising freelance developer (F1) | Would you trust this for your next client? | Responded within 2h |
| 2026-12-25 | Reddit r/alphaandbetausers post | Unguided challenge + trust question | Pending |

F1's reply, paraphrased: no trust until the product has market presence; unwilling to risk money. Two lessons, recorded before further recruitment:

1. **Lead with zero risk.** F1 assumed real money was at stake despite the invitation saying "no wallet needed". Outreach copy must open with testnet, test tokens, no wallet connection and no real funds, because the word "payments" reads as financial risk before the link is opened.
2. **Trust is not comprehension.** Trust in a payment tool is reputation accrual, which a demo cannot shortcut. The study can still establish whether the decision logic is understandable and the receipt independently checkable. Do not conflate a completed challenge, or approval of the concept, with willingness to use it in production.
