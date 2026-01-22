// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/MockPrivacyPool.sol";
import "../src/MockTokens.sol";
import "../src/PrivateSwapCoordinator.sol";
import "../src/MockSwapRouter.sol";

contract DeployScript is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        vm.startBroadcast(deployerPrivateKey);

        // Deploy MockTokens
        MockWETH weth = new MockWETH();
        console.log("MockWETH deployed at:", address(weth));

        MockUSDC usdc = new MockUSDC();
        console.log("MockUSDC deployed at:", address(usdc));

        // Deploy MockSwapRouter (simulates Uniswap for our mock tokens)
        MockSwapRouter mockRouter = new MockSwapRouter(address(weth), address(usdc));
        console.log("MockSwapRouter deployed at:", address(mockRouter));

        // Authorize router to mint tokens (for swap outputs)
        weth.addMinter(address(mockRouter));
        usdc.addMinter(address(mockRouter));
        console.log("MockSwapRouter authorized as minter on both tokens");

        // Deploy MockPrivacyPool
        MockPrivacyPool privacyPool = new MockPrivacyPool();
        console.log("MockPrivacyPool deployed at:", address(privacyPool));

        // Deploy PrivateSwapCoordinator with MockSwapRouter
        PrivateSwapCoordinator coordinator = new PrivateSwapCoordinator(
            address(privacyPool),
            address(mockRouter)
        );
        console.log("PrivateSwapCoordinator deployed at:", address(coordinator));

        // Authorize coordinator in privacy pool
        privacyPool.addCoordinator(address(coordinator));
        console.log("Coordinator authorized in PrivacyPool");

        vm.stopBroadcast();

        // Log deployment summary
        console.log("\n=== Deployment Summary ===");
        console.log("MockWETH:", address(weth));
        console.log("MockUSDC:", address(usdc));
        console.log("MockSwapRouter:", address(mockRouter));
        console.log("MockPrivacyPool:", address(privacyPool));
        console.log("PrivateSwapCoordinator:", address(coordinator));
        console.log("========================\n");
    }
}

contract DeployLocal is Script {
    function run() external {
        vm.startBroadcast();

        // Deploy MockTokens
        MockWETH weth = new MockWETH();
        MockUSDC usdc = new MockUSDC();

        // Deploy MockSwapRouter
        MockSwapRouter mockRouter = new MockSwapRouter(address(weth), address(usdc));

        // Authorize router to mint
        weth.addMinter(address(mockRouter));
        usdc.addMinter(address(mockRouter));

        // Deploy MockPrivacyPool
        MockPrivacyPool privacyPool = new MockPrivacyPool();

        // Deploy PrivateSwapCoordinator
        PrivateSwapCoordinator coordinator = new PrivateSwapCoordinator(
            address(privacyPool),
            address(mockRouter)
        );

        // Authorize coordinator
        privacyPool.addCoordinator(address(coordinator));

        vm.stopBroadcast();

        console.log("Local Deployment Complete");
        console.log("MockWETH:", address(weth));
        console.log("MockUSDC:", address(usdc));
        console.log("MockSwapRouter:", address(mockRouter));
        console.log("MockPrivacyPool:", address(privacyPool));
        console.log("PrivateSwapCoordinator:", address(coordinator));
    }
}
