// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {WeftSealedPayroll} from "../src/WeftSealedPayroll.sol";
import {VerifierRegistry} from "../src/VerifierRegistry.sol";
import {IERC7984Minimal} from "../src/interfaces/IERC7984Minimal.sol";

contract DeployWeftSealedPayroll is Script {
    address public constant BSC_TESTNET_CUSDC_MOCK = 0xbD875FBC6048461f703691793049Da082CeF9e78;

    function run() external returns (VerifierRegistry registry, WeftSealedPayroll payroll) {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);
        address owner = vm.envOr("WEFT_OWNER", deployer);
        address token = vm.envOr("CONFIDENTIAL_TOKEN", BSC_TESTNET_CUSDC_MOCK);
        address existingRegistry = vm.envOr("VERIFIER_REGISTRY", address(0));

        vm.startBroadcast(deployerKey);

        if (existingRegistry == address(0)) {
            registry = new VerifierRegistry(owner);
        } else {
            registry = VerifierRegistry(existingRegistry);
        }
        payroll = new WeftSealedPayroll(owner, registry, IERC7984Minimal(token));

        if (owner == deployer) {
            address v1 = vm.envOr("VERIFIER_ONE", address(0));
            address v2 = vm.envOr("VERIFIER_TWO", address(0));
            address v3 = vm.envOr("VERIFIER_THREE", address(0));
            if (v1 != address(0) && !registry.isVerifier(v1)) registry.addVerifier(v1);
            if (v2 != address(0) && !registry.isVerifier(v2)) registry.addVerifier(v2);
            if (v3 != address(0) && !registry.isVerifier(v3)) registry.addVerifier(v3);
        }

        vm.stopBroadcast();

        console2.log("WeftSealedPayroll:", address(payroll));
        console2.log("VerifierRegistry:", address(registry));
        console2.log("Confidential token:", token);
        console2.log("Owner:", owner);
    }
}
