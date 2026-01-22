// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/MockPrivacyPool.sol";
import "../src/PrivateSwapCoordinator.sol";

/// @title RedeployCoordinator
/// @notice Redeploy only the coordinator with existing privacy pool and real Uniswap
contract RedeployCoordinator is Script {
    // Existing deployed contracts
    address constant MOCK_PRIVACY_POOL = 0x927279e7d10d7D578FeFA215e6B510f5bd1F9813;

    // Real Uniswap SwapRouter02 on Sepolia
    address constant UNISWAP_SWAP_ROUTER = 0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        vm.startBroadcast(deployerPrivateKey);

        // Deploy new PrivateSwapCoordinator with real Uniswap router
        PrivateSwapCoordinator coordinator = new PrivateSwapCoordinator(
            MOCK_PRIVACY_POOL,
            UNISWAP_SWAP_ROUTER
        );
        console.log("New PrivateSwapCoordinator deployed at:", address(coordinator));

        // Authorize new coordinator in privacy pool
        MockPrivacyPool privacyPool = MockPrivacyPool(MOCK_PRIVACY_POOL);
        privacyPool.addCoordinator(address(coordinator));
        console.log("Coordinator authorized in PrivacyPool");

        vm.stopBroadcast();

        console.log("\n=== Update frontend/src/lib/constants.ts ===");
        console.log("PRIVATE_SWAP_COORDINATOR:", address(coordinator));
    }
}
