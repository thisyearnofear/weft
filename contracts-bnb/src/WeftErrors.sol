// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

library WeftErrors {
    error MilestoneNotFound();
    error AlreadyExists();
    error NotVerifier();
    error NotVerified();
    error AlreadyReleased();
    error AlreadyRefunded();
    error MilestoneNotFailed();
    error TimeoutNotReached();
    error TooEarly();
    error NoSplits();
    error TooManySplits();
    error InvalidSplits();
    error DeadlinePassed();
    error InvalidCleartexts();
    error VotingClosed();
    error FundingClosed();
    error TooManyViewers();
    error InvalidQuorum();
    error NotSponsor();
    error ZeroAddress();
}
