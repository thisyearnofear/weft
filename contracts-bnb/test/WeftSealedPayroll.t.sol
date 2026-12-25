// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {EncryptedInput} from "@fhevm/forge/LibEncryptedInput.sol";
import {TypedValue} from "@fhevm/forge/TypedValue.sol";
import {euint64, externalEuint32, externalEuint64} from "encrypted-types/EncryptedTypes.sol";
import {WeftSealedPayroll} from "../src/WeftSealedPayroll.sol";
import {VerifierRegistry} from "../src/VerifierRegistry.sol";
import {MockConfidentialToken} from "../src/MockConfidentialToken.sol";
import {WeftErrors} from "../src/WeftErrors.sol";

contract WeftSealedPayrollTest is TestFhevm {
    WeftSealedPayroll payroll;
    VerifierRegistry registry;
    MockConfidentialToken token;

    address owner = makeAddr("owner");
    address sponsor;
    address builder;
    address collaborator;
    address v1;
    address v2;
    address v3;
    address v4;

    bytes32 milestoneHash = keccak256("bnb-sealed-payroll-milestone");
    uint64 deadline;
    uint64 constant INITIAL_BALANCE = 1_000_000;
    uint64 constant FUNDING_AMOUNT = 500_000;

    function setUp() public override {
        super.setUp();

        sponsor = vm.createWallet("sponsor").addr;
        builder = vm.createWallet("builder").addr;
        collaborator = vm.createWallet("collaborator").addr;
        v1 = vm.createWallet("verifier1").addr;
        v2 = vm.createWallet("verifier2").addr;
        v3 = vm.createWallet("verifier3").addr;
        v4 = vm.createWallet("verifier4").addr;

        vm.startPrank(owner);
        registry = new VerifierRegistry(owner);
        registry.addVerifier(v1);
        registry.addVerifier(v2);
        registry.addVerifier(v3);
        registry.addVerifier(v4);
        token = new MockConfidentialToken();
        payroll = new WeftSealedPayroll(owner, registry, token);
        vm.stopPrank();

        token.mint(sponsor, INITIAL_BALANCE);
        deadline = uint64(block.timestamp + 7 days);
        _createMilestone(splitsOneBuilder());
    }

    function splitsOneBuilder() internal view returns (WeftSealedPayroll.Split[] memory splits) {
        splits = new WeftSealedPayroll.Split[](1);
        splits[0] = WeftSealedPayroll.Split({wallet: builder, shareBps: 10_000});
    }

    function splitsSixtyForty() internal view returns (WeftSealedPayroll.Split[] memory splits) {
        splits = new WeftSealedPayroll.Split[](2);
        splits[0] = WeftSealedPayroll.Split({wallet: builder, shareBps: 6_000});
        splits[1] = WeftSealedPayroll.Split({wallet: collaborator, shareBps: 4_000});
    }

    function _createMilestone(WeftSealedPayroll.Split[] memory splits) internal {
        vm.prank(sponsor);
        payroll.createMilestone(milestoneHash, builder, deadline, keccak256("metadata"), splits);
    }

    function _approveOperator() internal {
        vm.prank(sponsor);
        token.setOperator(address(payroll), uint48(block.timestamp + 1 days));
    }

    function _fund(uint64 amount) internal {
        _approveOperator();
        (externalEuint64 encAmount, bytes memory inputProof) = encryptUint64(amount, address(payroll), sponsor);
        vm.prank(sponsor);
        payroll.fundMilestone(milestoneHash, encAmount, inputProof);
    }

    function _submitVote(address verifier, bool didComplete, uint32 confidence, bytes32 evidenceRoot) internal {
        TypedValue[] memory values = new TypedValue[](2);
        values[0] = tvUint32(didComplete ? 1 : 0);
        values[1] = tvUint32(confidence);
        EncryptedInput memory input = encryptValues(values, address(payroll), verifier);
        vm.prank(verifier);
        payroll.submitWeightedVerdict(
            milestoneHash, input.externalEuint32At(0), input.externalEuint32At(1), input.inputProof(), evidenceRoot
        );
    }

    function _submitInflatedYes(address verifier, uint32 inflatedBallot, uint32 confidence) internal {
        TypedValue[] memory values = new TypedValue[](2);
        values[0] = tvUint32(inflatedBallot);
        values[1] = tvUint32(confidence);
        EncryptedInput memory input = encryptValues(values, address(payroll), verifier);
        vm.prank(verifier);
        payroll.submitWeightedVerdict(
            milestoneHash,
            input.externalEuint32At(0),
            input.externalEuint32At(1),
            input.inputProof(),
            keccak256("inflated")
        );
    }

    function _confirmResult() internal returns (bool clear) {
        bytes memory proof;
        (clear, proof) = decryptPublicWithSignatures(payroll.encryptedVerdict(milestoneHash));
        payroll.confirmResult(milestoneHash, abi.encode(clear), proof);
    }

    function _tokenBalance(address account, string memory walletLabel) internal returns (uint64) {
        euint64 handle = token.confidentialBalanceOf(account);
        if (euint64.unwrap(handle) == 0) return 0;
        return decrypt(handle, address(token), walletLabel);
    }

    function test_createMilestone() public view {
        (address mSponsor, address mBuilder, uint64 mDeadline, uint8 count, bool finalized,,,,) =
            payroll.getMilestoneCore(milestoneHash);
        assertEq(mSponsor, sponsor);
        assertEq(mBuilder, builder);
        assertEq(mDeadline, deadline);
        assertEq(count, 0);
        assertFalse(finalized);
    }

    function test_fundMilestone_movesEncryptedAmountIntoEscrow() public {
        _fund(FUNDING_AMOUNT);

        assertEq(_tokenBalance(sponsor, "sponsor"), INITIAL_BALANCE - FUNDING_AMOUNT);
        assertEq(decrypt(payroll.encryptedEscrowedAmount(milestoneHash), address(payroll), "sponsor"), FUNDING_AMOUNT);
    }

    function test_sponsorCanGrantEscrowDecryptionToVerifier() public {
        _fund(FUNDING_AMOUNT);

        vm.prank(sponsor);
        payroll.grantEscrowAccess(milestoneHash, v1);

        assertEq(decrypt(payroll.encryptedEscrowedAmount(milestoneHash), address(payroll), "verifier1"), FUNDING_AMOUNT);
        assertEq(payroll.getEscrowViewers(milestoneHash).length, 1);
    }

    function test_fundMilestone_requiresTokenOperatorApproval() public {
        (externalEuint64 encAmount, bytes memory inputProof) = encryptUint64(FUNDING_AMOUNT, address(payroll), sponsor);
        vm.prank(sponsor);
        vm.expectRevert();
        payroll.fundMilestone(milestoneHash, encAmount, inputProof);
    }

    function test_highConfidenceQuorum_releasesEncryptedPayroll() public {
        _fund(FUNDING_AMOUNT);
        vm.warp(deadline + 1);

        _submitVote(v1, true, 80, keccak256("evidence-1"));
        _submitVote(v2, true, 90, keccak256("evidence-2"));
        _submitVote(v3, false, 50, keccak256("evidence-3"));

        (,,,, bool finalized,,,,) = payroll.getMilestoneCore(milestoneHash);
        assertTrue(finalized);
        assertTrue(decryptPublic(payroll.encryptedVerdict(milestoneHash)));

        bool clear = _confirmResult();
        assertTrue(clear);

        payroll.release(milestoneHash);

        assertEq(_tokenBalance(builder, "builder"), FUNDING_AMOUNT);
        assertEq(_tokenBalance(sponsor, "sponsor"), INITIAL_BALANCE - FUNDING_AMOUNT);
        assertEq(decrypt(payroll.encryptedEscrowedAmount(milestoneHash), address(payroll), "sponsor"), 0);
    }

    function test_lowConfidenceYesVotes_doNotRelease_andRefundSponsor() public {
        _fund(FUNDING_AMOUNT);
        vm.warp(deadline + 1);

        _submitVote(v1, true, 5, keccak256("evidence-1"));
        _submitVote(v2, true, 5, keccak256("evidence-2"));
        _submitVote(v3, false, 90, keccak256("evidence-3"));

        assertFalse(decryptPublic(payroll.encryptedVerdict(milestoneHash)));
        bool clear = _confirmResult();
        assertFalse(clear);

        payroll.refund(milestoneHash);

        assertEq(_tokenBalance(sponsor, "sponsor"), INITIAL_BALANCE);
        assertEq(_tokenBalance(builder, "builder"), 0);
    }

    function test_inflatedBallotCannotFakeQuorum() public {
        vm.warp(deadline + 1);

        _submitInflatedYes(v1, 2, 100);
        _submitVote(v2, false, 100, keccak256("evidence-2"));
        _submitVote(v3, false, 100, keccak256("evidence-3"));

        assertFalse(decryptPublic(payroll.encryptedVerdict(milestoneHash)));
    }

    function test_splitRelease_usesEncryptedMulDivAndRemainder() public {
        bytes32 splitHash = keccak256("split-milestone");
        deadline = uint64(block.timestamp + 7 days);
        vm.prank(sponsor);
        payroll.createMilestone(splitHash, builder, deadline, keccak256("split-meta"), splitsSixtyForty());

        _approveOperator();
        (externalEuint64 encAmount, bytes memory inputProof) = encryptUint64(100_000, address(payroll), sponsor);
        vm.prank(sponsor);
        payroll.fundMilestone(splitHash, encAmount, inputProof);

        milestoneHash = splitHash;
        vm.warp(deadline + 1);
        _submitVote(v1, true, 80, keccak256("evidence-1"));
        _submitVote(v2, true, 90, keccak256("evidence-2"));
        _submitVote(v3, false, 50, keccak256("evidence-3"));
        assertTrue(_confirmResult());

        payroll.release(splitHash);

        assertEq(_tokenBalance(builder, "builder"), 60_000);
        assertEq(_tokenBalance(collaborator, "collaborator"), 40_000);
    }

    function test_fundingClosesAtDeadline() public {
        vm.warp(deadline);
        (externalEuint64 encAmount, bytes memory inputProof) = encryptUint64(FUNDING_AMOUNT, address(payroll), sponsor);
        _approveOperator();
        vm.prank(sponsor);
        vm.expectRevert(WeftErrors.FundingClosed.selector);
        payroll.fundMilestone(milestoneHash, encAmount, inputProof);
    }

    function test_timeoutRefund_beforeVerifierQuorum() public {
        _fund(FUNDING_AMOUNT);
        vm.warp(uint256(deadline) + payroll.TIMEOUT_GRACE());

        payroll.refund(milestoneHash);

        assertEq(_tokenBalance(sponsor, "sponsor"), INITIAL_BALANCE);
    }

    function test_votingClosesAfterMaxVerifiers() public {
        vm.warp(deadline + 1);
        _submitVote(v1, true, 80, keccak256("evidence-1"));
        _submitVote(v2, true, 90, keccak256("evidence-2"));
        _submitVote(v3, false, 50, keccak256("evidence-3"));

        TypedValue[] memory values = new TypedValue[](2);
        values[0] = tvUint32(1);
        values[1] = tvUint32(100);
        EncryptedInput memory input = encryptValues(values, address(payroll), v4);
        vm.expectRevert(WeftErrors.VotingClosed.selector);
        vm.prank(v4);
        payroll.submitWeightedVerdict(
            milestoneHash,
            input.externalEuint32At(0),
            input.externalEuint32At(1),
            input.inputProof(),
            keccak256("evidence-4")
        );
    }

    function test_invalidSplitTotalReverts() public {
        WeftSealedPayroll.Split[] memory bad = new WeftSealedPayroll.Split[](1);
        bad[0] = WeftSealedPayroll.Split({wallet: builder, shareBps: 9_999});
        vm.prank(sponsor);
        vm.expectRevert(WeftErrors.InvalidSplits.selector);
        payroll.createMilestone(keccak256("bad-splits"), builder, deadline, keccak256("meta"), bad);
    }

    function _settlePolicy(uint32 a, uint32 b, bool secondYes) internal returns (bool) {
        _fund(FUNDING_AMOUNT);
        vm.warp(deadline + 1);
        _submitVote(v1, true, a, bytes32(uint256(1)));
        _submitVote(v2, secondYes, b, bytes32(uint256(2)));
        _submitVote(v3, false, 100, bytes32(uint256(3)));
        return _confirmResult();
    }

    function test_policy99RefundsOnce() public {
        assertFalse(_settlePolicy(49, 50, true));
        vm.expectRevert(WeftErrors.NotVerified.selector);
        payroll.release(milestoneHash);
        payroll.refund(milestoneHash);
        vm.expectRevert(WeftErrors.AlreadyRefunded.selector);
        payroll.refund(milestoneHash);
        assertEq(_tokenBalance(sponsor, "sponsor"), INITIAL_BALANCE);
    }

    function test_policy100ReleasesOnce() public {
        assertTrue(_settlePolicy(50, 50, true));
        payroll.release(milestoneHash);
        vm.expectRevert(WeftErrors.AlreadyReleased.selector);
        payroll.release(milestoneHash);
        vm.expectRevert(WeftErrors.AlreadyReleased.selector);
        payroll.refund(milestoneHash);
        assertEq(_tokenBalance(builder, "builder"), FUNDING_AMOUNT);
    }

    function test_policy101Releases() public {
        assertTrue(_settlePolicy(51, 50, true));
        payroll.release(milestoneHash);
        assertEq(_tokenBalance(builder, "builder"), FUNDING_AMOUNT);
    }

    function test_oneStrongYesIsNotQuorum() public {
        assertFalse(_settlePolicy(100, 100, false));
        vm.expectRevert(WeftErrors.NotVerified.selector);
        payroll.release(milestoneHash);
    }

    function test_finalizedStillRequiresProofAfterGrace() public {
        _fund(FUNDING_AMOUNT);
        vm.warp(deadline + 1);
        _submitVote(v1, true, 90, bytes32(uint256(1)));
        _submitVote(v2, true, 80, bytes32(uint256(2)));
        _submitVote(v3, false, 25, bytes32(uint256(3)));
        vm.warp(deadline + payroll.TIMEOUT_GRACE() + 1);
        vm.expectRevert(WeftErrors.NotVerified.selector);
        payroll.release(milestoneHash);
        vm.expectRevert(WeftErrors.MilestoneNotFailed.selector);
        payroll.refund(milestoneHash);
        assertTrue(_confirmResult());
    }

    function test_onlySponsorGrantsAccess() public {
        vm.expectRevert(WeftErrors.NotSponsor.selector);
        vm.prank(builder);
        payroll.grantEscrowAccess(milestoneHash, v1);
        assertEq(payroll.getEscrowViewers(milestoneHash).length, 0);
    }

    function test_registeredVerifierVotesOnce() public {
        vm.warp(deadline + 1);
        _submitVote(v1, true, 90, bytes32(uint256(1)));
        externalEuint32 blank = externalEuint32.wrap(bytes32(0));
        vm.expectRevert(WeftErrors.AlreadyExists.selector);
        vm.prank(v1);
        payroll.submitWeightedVerdict(milestoneHash, blank, blank, hex"", bytes32(0));
        vm.expectRevert(WeftErrors.NotVerifier.selector);
        vm.prank(builder);
        payroll.submitWeightedVerdict(milestoneHash, blank, blank, hex"", bytes32(0));
        (,,, uint8 count,,,,,) = payroll.getMilestoneCore(milestoneHash);
        assertEq(count, 1);
    }
}
