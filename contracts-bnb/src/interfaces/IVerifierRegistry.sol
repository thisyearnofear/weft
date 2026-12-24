// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IVerifierRegistry {
    function isVerifier(address verifier) external view returns (bool);
}
