// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984Minimal} from "./interfaces/IERC7984Minimal.sol";

/// @notice Minimal ERC-7984-like token used only in local Foundry tests.
/// @dev Mirrors the branchless transfer/operator semantics needed by WeftSealedPayroll.
///      It is not a complete ERC-7984 implementation and is never part of the demo deployment.
contract MockConfidentialToken is ZamaBscConfig, IERC7984Minimal {
    mapping(address holder => euint64) private _balances;
    mapping(address holder => mapping(address operator => uint48 until)) private _operators;

    event OperatorSet(address indexed holder, address indexed operator, uint48 until);
    event ConfidentialTransfer(address indexed from, address indexed to, euint64 indexed amount);

    error UnauthorizedSpender(address holder, address spender);
    error UnauthorizedUseOfEncryptedAmount(euint64 amount, address user);

    function confidentialBalanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    function isOperator(address holder, address spender) public view returns (bool) {
        return holder == spender || block.timestamp <= _operators[holder][spender];
    }

    function setOperator(address operator, uint48 until) external {
        _operators[msg.sender][operator] = until;
        emit OperatorSet(msg.sender, operator, until);
    }

    /// @dev Test-only plaintext mint. The balance itself becomes ciphertext in storage.
    function mint(address to, uint64 amount) external {
        euint64 encryptedAmount = FHE.asEuint64(amount);
        euint64 newBalance = FHE.add(_balances[to], encryptedAmount);
        _balances[to] = newBalance;
        FHE.allowThis(newBalance);
        FHE.allow(newBalance, to);
    }

    function confidentialTransfer(address to, euint64 amount) external returns (euint64 transferred) {
        return _transfer(msg.sender, msg.sender, to, amount);
    }

    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64 transferred) {
        if (!isOperator(from, msg.sender)) revert UnauthorizedSpender(from, msg.sender);
        return _transfer(msg.sender, from, to, amount);
    }

    function _transfer(address operator, address from, address to, euint64 amount)
        private
        returns (euint64 transferred)
    {
        if (!FHE.isAllowed(amount, operator)) {
            revert UnauthorizedUseOfEncryptedAmount(amount, operator);
        }

        ebool success = FHE.le(amount, _balances[from]);
        transferred = FHE.select(success, amount, FHE.asEuint64(0));

        euint64 newFromBalance = FHE.select(success, FHE.sub(_balances[from], amount), _balances[from]);
        _balances[from] = newFromBalance;
        FHE.allowThis(newFromBalance);
        FHE.allow(newFromBalance, from);

        euint64 newToBalance = FHE.add(_balances[to], transferred);
        _balances[to] = newToBalance;
        FHE.allowThis(newToBalance);
        FHE.allow(newToBalance, to);

        FHE.allow(transferred, from);
        FHE.allow(transferred, to);
        FHE.allowThis(transferred);
        if (operator != from) FHE.allowTransient(transferred, operator);

        emit ConfidentialTransfer(from, to, transferred);
    }
}
