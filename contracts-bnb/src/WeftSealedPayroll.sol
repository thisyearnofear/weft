// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint8, euint32, euint64, ebool, externalEuint32, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {Ownable} from "./utils/Ownable.sol";
import {ReentrancyGuard} from "./utils/ReentrancyGuard.sol";
import {IVerifierRegistry} from "./interfaces/IVerifierRegistry.sol";
import {IERC7984Minimal} from "./interfaces/IERC7984Minimal.sol";
import {WeftErrors} from "./WeftErrors.sol";

/// @title WeftSealedPayroll
/// @notice Confidential milestone payroll gated by sealed, confidence-weighted verifier ballots.
/// @dev BNB Privacy Hackathon contract. The vote algebra is adapted from the proven Sepolia
///      WeftMilestoneConfidentialWeighted experiment; settlement is upgraded from plaintext native
///      tokens to an ERC-7984 confidential token. No plaintext payroll amount is stored or emitted.
contract WeftSealedPayroll is ZamaBscConfig, Ownable, ReentrancyGuard {
    struct PayrollMilestone {
        bytes32 metadataHash;
        address sponsor;
        address builder;
        uint64 createdAt;
        uint64 deadline;
        euint64 escrowedAmount;
        uint8 verifierCount;
        euint8 verifiedVotes;
        euint32 weightedTally;
        ebool verified;
        bool finalized;
        bytes32 finalEvidenceRoot;
        bool resultConfirmed;
        bool resultVerified;
        bool released;
        bool refunded;
    }

    struct Split {
        address wallet;
        uint16 shareBps;
    }

    mapping(bytes32 => PayrollMilestone) public milestones;
    mapping(bytes32 => Split[]) private _splits;
    mapping(bytes32 => mapping(address => bool)) public verifierVoted;
    mapping(bytes32 => mapping(address => bytes32)) public evidenceByVerifier;
    mapping(bytes32 => address[]) private _escrowViewers;
    mapping(bytes32 => mapping(address => bool)) public escrowViewerGranted;

    IVerifierRegistry public immutable verifierRegistry;
    IERC7984Minimal public immutable confidentialToken;

    uint8 public quorum = 2;
    uint8 public maxVerifiers = 3;
    uint32 public weightedThreshold = 100;
    uint256 public constant TIMEOUT_GRACE = 7 days;
    uint256 public constant MAX_SPLITS = 3;
    uint256 public constant MAX_ESCROW_VIEWERS = 5;
    uint16 public constant BPS_DENOMINATOR = 10_000;

    event MilestoneCreated(
        bytes32 indexed milestoneHash,
        address indexed sponsor,
        address indexed builder,
        uint64 deadline,
        bytes32 metadataHash
    );
    event Funded(bytes32 indexed milestoneHash, address indexed sponsor);
    event EscrowAccessGranted(bytes32 indexed milestoneHash, address indexed viewer);
    event VerdictSubmitted(bytes32 indexed milestoneHash, address indexed verifier, bytes32 evidenceRoot);
    event MilestoneFinalized(bytes32 indexed milestoneHash, bytes32 finalEvidenceRoot);
    event ResultConfirmed(bytes32 indexed milestoneHash, bool verified);
    event Released(bytes32 indexed milestoneHash);
    event Refunded(bytes32 indexed milestoneHash, address indexed sponsor);
    event QuorumUpdated(uint8 oldQuorum, uint8 newQuorum);
    event MaxVerifiersUpdated(uint8 oldMax, uint8 newMax);
    event WeightedThresholdUpdated(uint32 oldThreshold, uint32 newThreshold);

    constructor(address _owner, IVerifierRegistry _registry, IERC7984Minimal _token) Ownable(_owner) {
        if (address(_registry) == address(0) || address(_token) == address(0)) revert WeftErrors.ZeroAddress();
        verifierRegistry = _registry;
        confidentialToken = _token;
    }

    function setQuorum(uint8 newQuorum) external onlyOwner {
        if (newQuorum == 0 || newQuorum > maxVerifiers) revert WeftErrors.InvalidQuorum();
        emit QuorumUpdated(quorum, newQuorum);
        quorum = newQuorum;
    }

    function setMaxVerifiers(uint8 newMax) external onlyOwner {
        if (newMax == 0 || newMax < quorum) revert WeftErrors.InvalidQuorum();
        emit MaxVerifiersUpdated(maxVerifiers, newMax);
        maxVerifiers = newMax;
    }

    function setWeightedThreshold(uint32 newThreshold) external onlyOwner {
        emit WeightedThresholdUpdated(weightedThreshold, newThreshold);
        weightedThreshold = newThreshold;
    }

    function createMilestone(
        bytes32 milestoneHash,
        address builder,
        uint64 deadline,
        bytes32 metadataHash,
        Split[] calldata splits
    ) external {
        if (milestones[milestoneHash].sponsor != address(0)) revert WeftErrors.AlreadyExists();
        if (builder == address(0)) revert WeftErrors.ZeroAddress();
        if (splits.length == 0) revert WeftErrors.NoSplits();
        if (splits.length > MAX_SPLITS) revert WeftErrors.TooManySplits();
        if (deadline <= block.timestamp) revert WeftErrors.DeadlinePassed();

        uint32 shareTotal;
        for (uint256 i = 0; i < splits.length; i++) {
            if (splits[i].wallet == address(0)) revert WeftErrors.ZeroAddress();
            shareTotal += splits[i].shareBps;
            _splits[milestoneHash].push(splits[i]);
        }
        if (shareTotal != BPS_DENOMINATOR) revert WeftErrors.InvalidSplits();

        PayrollMilestone storage m = milestones[milestoneHash];
        m.metadataHash = metadataHash;
        m.sponsor = msg.sender;
        m.builder = builder;
        m.createdAt = uint64(block.timestamp);
        m.deadline = deadline;
        m.verifiedVotes = FHE.asEuint8(0);
        m.weightedTally = FHE.asEuint32(0);
        m.verified = FHE.asEbool(false);

        FHE.allowThis(m.escrowedAmount);
        FHE.allowThis(m.verifiedVotes);
        FHE.allowThis(m.weightedTally);
        FHE.allowThis(m.verified);

        emit MilestoneCreated(milestoneHash, msg.sender, builder, deadline, metadataHash);
    }

    /// @notice Fund a milestone from the sponsor's ERC-7984 balance.
    /// @dev The sponsor must first call `setOperator(payrollContract, until)` on the token.
    ///      The contract accumulates the amount actually transferred by the token, not merely the
    ///      requested ciphertext, because ERC-7984 transfers are branchless and may transfer zero.
    function fundMilestone(bytes32 milestoneHash, externalEuint64 encryptedAmount, bytes calldata inputProof)
        external
        nonReentrant
    {
        PayrollMilestone storage m = milestones[milestoneHash];
        if (m.sponsor == address(0)) revert WeftErrors.MilestoneNotFound();
        if (msg.sender != m.sponsor) revert WeftErrors.NotSponsor();
        if (m.finalized || m.released || m.refunded) revert WeftErrors.VotingClosed();
        if (block.timestamp >= m.deadline) revert WeftErrors.FundingClosed();

        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        FHE.allowTransient(amount, address(confidentialToken));
        euint64 moved = confidentialToken.confidentialTransferFrom(msg.sender, address(this), amount);

        m.escrowedAmount = FHE.add(m.escrowedAmount, moved);
        FHE.allowThis(m.escrowedAmount);
        FHE.allow(m.escrowedAmount, m.sponsor);
        address[] storage viewers = _escrowViewers[milestoneHash];
        for (uint256 i = 0; i < viewers.length; i++) {
            FHE.allow(m.escrowedAmount, viewers[i]);
        }

        emit Funded(milestoneHash, msg.sender);
    }

    /// @notice Grant an authorized participant user-decryption access to the current escrow handle.
    /// @dev Sponsor-controlled disclosure. Verifiers should require this before attesting to funding;
    ///      the ciphertext remains hidden from the public and from everyone not granted access.
    function grantEscrowAccess(bytes32 milestoneHash, address viewer) external {
        PayrollMilestone storage m = milestones[milestoneHash];
        if (m.sponsor == address(0)) revert WeftErrors.MilestoneNotFound();
        if (msg.sender != m.sponsor) revert WeftErrors.NotSponsor();
        if (viewer == address(0)) revert WeftErrors.ZeroAddress();
        if (escrowViewerGranted[milestoneHash][viewer]) return;
        if (_escrowViewers[milestoneHash].length >= MAX_ESCROW_VIEWERS) revert WeftErrors.TooManyViewers();

        escrowViewerGranted[milestoneHash][viewer] = true;
        _escrowViewers[milestoneHash].push(viewer);
        FHE.allow(m.escrowedAmount, viewer);
        emit EscrowAccessGranted(milestoneHash, viewer);
    }

    /// @notice Submit an encrypted completion ballot and encrypted confidence score.
    /// @dev Ballot is encrypted as uint32 0/1 and clamped back into that range. Confidence is
    ///      clamped into [1,100]. The product ballot × confidence is computed on ciphertext.
    function submitWeightedVerdict(
        bytes32 milestoneHash,
        externalEuint32 encryptedDidComplete,
        externalEuint32 encryptedConfidence,
        bytes calldata inputProof,
        bytes32 evidenceRoot
    ) external {
        PayrollMilestone storage m = milestones[milestoneHash];
        if (m.sponsor == address(0)) revert WeftErrors.MilestoneNotFound();
        if (!verifierRegistry.isVerifier(msg.sender)) revert WeftErrors.NotVerifier();
        if (verifierVoted[milestoneHash][msg.sender]) revert WeftErrors.AlreadyExists();
        if (m.finalized) revert WeftErrors.VotingClosed();
        if (block.timestamp < m.deadline) revert WeftErrors.TooEarly();

        verifierVoted[milestoneHash][msg.sender] = true;
        evidenceByVerifier[milestoneHash][msg.sender] = evidenceRoot;

        euint32 didComplete32 = FHE.fromExternal(encryptedDidComplete, inputProof);
        euint8 ballot = FHE.select(FHE.eq(didComplete32, 1), FHE.asEuint8(1), FHE.asEuint8(0));

        euint32 confidence32 = FHE.fromExternal(encryptedConfidence, inputProof);
        euint32 confidenceClamped = FHE.select(
            FHE.gt(confidence32, 100),
            FHE.asEuint32(100),
            FHE.select(FHE.eq(confidence32, 0), FHE.asEuint32(1), confidence32)
        );

        euint32 weightedVote = FHE.mul(FHE.asEuint32(ballot), confidenceClamped);

        m.verifierCount += 1;
        m.verifiedVotes = FHE.add(m.verifiedVotes, ballot);
        m.weightedTally = FHE.add(m.weightedTally, weightedVote);
        FHE.allowThis(m.verifiedVotes);
        FHE.allowThis(m.weightedTally);

        emit VerdictSubmitted(milestoneHash, msg.sender, evidenceRoot);

        ebool binaryQuorum = FHE.ge(m.verifiedVotes, quorum);
        ebool weightedQuorum = FHE.ge(m.weightedTally, weightedThreshold);
        ebool bothMet = FHE.and(binaryQuorum, weightedQuorum);
        m.verified = FHE.select(bothMet, FHE.asEbool(true), m.verified);
        FHE.allowThis(m.verified);

        if (m.verifierCount >= maxVerifiers) {
            m.finalized = true;
            m.finalEvidenceRoot = evidenceRoot;
            FHE.makePubliclyDecryptable(m.verified);
            emit MilestoneFinalized(milestoneHash, evidenceRoot);
        }
    }

    /// @notice Confirm the final public verdict with the KMS decryption proof.
    /// @dev Only the final boolean is plaintext. Ballots, confidence and weighted tally remain encrypted.
    function confirmResult(bytes32 milestoneHash, bytes memory abiEncodedCleartexts, bytes memory decryptionProof)
        external
    {
        PayrollMilestone storage m = milestones[milestoneHash];
        if (m.sponsor == address(0)) revert WeftErrors.MilestoneNotFound();
        if (!m.finalized) revert WeftErrors.NotVerified();
        if (m.resultConfirmed) revert WeftErrors.AlreadyExists();

        bytes32[] memory handles = new bytes32[](1);
        handles[0] = FHE.toBytes32(m.verified);
        FHE.checkSignatures(handles, abiEncodedCleartexts, decryptionProof);

        uint256 len = abiEncodedCleartexts.length;
        if (len < 32 || len % 32 != 0) revert WeftErrors.InvalidCleartexts();
        uint256 clearWord;
        // solhint-disable-next-line no-inline-assembly
        assembly ("memory-safe") {
            clearWord := mload(add(add(abiEncodedCleartexts, 32), sub(len, 32)))
        }
        bool isVerified = clearWord == 1;

        m.resultConfirmed = true;
        m.resultVerified = isVerified;
        emit ResultConfirmed(milestoneHash, isVerified);
    }

    /// @notice Release encrypted escrow to the public split table after a confirmed positive verdict.
    function release(bytes32 milestoneHash) external nonReentrant {
        PayrollMilestone storage m = milestones[milestoneHash];
        if (m.sponsor == address(0)) revert WeftErrors.MilestoneNotFound();
        if (!m.finalized || !m.resultConfirmed || !m.resultVerified) revert WeftErrors.NotVerified();
        if (m.released) revert WeftErrors.AlreadyReleased();
        if (m.refunded) revert WeftErrors.AlreadyRefunded();

        m.released = true;
        euint64 total = m.escrowedAmount;
        m.escrowedAmount = FHE.asEuint64(0);
        FHE.allowThis(m.escrowedAmount);
        FHE.allow(m.escrowedAmount, m.sponsor);

        Split[] storage splits = _splits[milestoneHash];
        euint64 remaining = total;
        for (uint256 i = 0; i < splits.length; i++) {
            euint64 amount;
            if (i == splits.length - 1) {
                amount = remaining;
            } else {
                amount = FHE.mulDiv(total, uint64(splits[i].shareBps), uint64(BPS_DENOMINATOR));
                remaining = FHE.sub(remaining, amount);
            }
            _confidentialPay(splits[i].wallet, amount);
        }

        emit Released(milestoneHash);
    }

    /// @notice Refund encrypted escrow to the sponsor after a confirmed negative verdict or verifier timeout.
    function refund(bytes32 milestoneHash) external nonReentrant {
        PayrollMilestone storage m = milestones[milestoneHash];
        if (m.sponsor == address(0)) revert WeftErrors.MilestoneNotFound();
        if (m.released) revert WeftErrors.AlreadyReleased();
        if (m.refunded) revert WeftErrors.AlreadyRefunded();

        bool failed = m.finalized && m.resultConfirmed && !m.resultVerified;
        bool timedOut = !m.finalized && block.timestamp >= uint256(m.deadline) + TIMEOUT_GRACE;
        if (!failed && !timedOut) revert WeftErrors.MilestoneNotFailed();

        m.refunded = true;
        euint64 amount = m.escrowedAmount;
        m.escrowedAmount = FHE.asEuint64(0);
        FHE.allowThis(m.escrowedAmount);
        FHE.allow(m.escrowedAmount, m.sponsor);
        _confidentialPay(m.sponsor, amount);

        emit Refunded(milestoneHash, m.sponsor);
    }

    function getSplits(bytes32 milestoneHash) external view returns (Split[] memory) {
        return _splits[milestoneHash];
    }

    function getMilestoneCore(bytes32 milestoneHash)
        external
        view
        returns (
            address sponsor,
            address builder,
            uint64 deadline,
            uint8 verifierCount,
            bool finalized,
            bool resultConfirmed,
            bool resultVerified,
            bool released,
            bool refunded
        )
    {
        PayrollMilestone storage m = milestones[milestoneHash];
        return (
            m.sponsor,
            m.builder,
            m.deadline,
            m.verifierCount,
            m.finalized,
            m.resultConfirmed,
            m.resultVerified,
            m.released,
            m.refunded
        );
    }

    function encryptedVerdict(bytes32 milestoneHash) external view returns (ebool) {
        return milestones[milestoneHash].verified;
    }

    function encryptedEscrowedAmount(bytes32 milestoneHash) external view returns (euint64) {
        return milestones[milestoneHash].escrowedAmount;
    }

    function getEscrowViewers(bytes32 milestoneHash) external view returns (address[] memory) {
        return _escrowViewers[milestoneHash];
    }

    function _confidentialPay(address to, euint64 amount) private {
        FHE.allowTransient(amount, address(confidentialToken));
        confidentialToken.confidentialTransfer(to, amount);
    }
}
