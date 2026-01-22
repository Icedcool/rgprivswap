// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";

interface IMockWETH {
    function lastFaucetRequest(address) external view returns (uint256);
    function FAUCET_COOLDOWN() external view returns (uint256);
    function FAUCET_AMOUNT() external view returns (uint256);
    function balanceOf(address) external view returns (uint256);
    function owner() external view returns (address);
}

contract CheckFaucet is Script {
    address constant MOCK_WETH = 0xc575150185EbeC28FEa92c1B11aB98Ae8be2aAF8;
    address constant USER = 0xb6ac0341Fcf3FB507A8208D34a97f13779e1393D;

    function run() external view {
        IMockWETH weth = IMockWETH(MOCK_WETH);

        console.log("=== MockWETH Faucet Check ===");
        console.log("Contract:", MOCK_WETH);
        console.log("User:", USER);

        try weth.owner() returns (address owner) {
            console.log("Owner:", owner);
        } catch {
            console.log("Could not read owner - contract may not exist!");
            return;
        }

        uint256 lastRequest = weth.lastFaucetRequest(USER);
        uint256 cooldown = weth.FAUCET_COOLDOWN();
        uint256 maxAmount = weth.FAUCET_AMOUNT();
        uint256 balance = weth.balanceOf(USER);

        console.log("Last request timestamp:", lastRequest);
        console.log("Cooldown period:", cooldown, "seconds");
        console.log("Max faucet amount:", maxAmount);
        console.log("User balance:", balance);

        if (lastRequest == 0) {
            console.log("Status: Never requested - should work!");
        } else {
            uint256 nextAllowed = lastRequest + cooldown;
            if (block.timestamp >= nextAllowed) {
                console.log("Status: Cooldown expired - should work!");
            } else {
                console.log("Status: IN COOLDOWN - wait", nextAllowed - block.timestamp, "seconds");
            }
        }
    }
}
