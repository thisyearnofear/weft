// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {euint64} from "@fhevm/solidity/lib/FHE.sol";

/// @notice The handle-based ERC-7984 surface used by WeftSealedPayroll.
/// @dev Input-proof based user encryption happens in the payroll contract; the token only needs
///      the handle-based operator transfer surface here.
interface IERC7984Minimal {
    function confidentialTransfer(address to, euint64 amount) external returns (euint64 transferred);
    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64 transferred);
}
