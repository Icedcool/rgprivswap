// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

interface IUniswapV3Factory {
    function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address);
}

interface IUniswapV3Pool {
    function liquidity() external view returns (uint128);
    function token0() external view returns (address);
    function token1() external view returns (address);
    function slot0() external view returns (
        uint160 sqrtPriceX96,
        int24 tick,
        uint16 observationIndex,
        uint16 observationCardinality,
        uint16 observationCardinalityNext,
        uint8 feeProtocol,
        bool unlocked
    );
}

interface IPrivateSwapCoordinator {
    function swapRouter() external view returns (address);
    function privacyPool() external view returns (address);
}

contract VerifySetup is Script {
    // Sepolia addresses
    address constant UNISWAP_V3_FACTORY = 0x0227628f3F023bb0B980b67D528571c95c6DaC1c;
    address constant UNISWAP_SWAP_ROUTER_02 = 0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E;

    // Deployed contracts
    address constant MOCK_WETH = 0xc575150185EbeC28FEa92c1B11aB98Ae8be2aAF8;
    address constant MOCK_USDC = 0xf96d309a84214BcE3646533B8a022240F02b9C9D;
    address constant COORDINATOR = 0x3E437F2092B9F013307beF393510396B1731d5d2;

    uint24 constant FEE = 3000;

    function run() external view {
        console.log("=== Verifying PrivateSwap Setup ===\n");

        // 1. Check coordinator configuration
        console.log("1. Coordinator Configuration:");
        console.log("   Coordinator:", COORDINATOR);

        try IPrivateSwapCoordinator(COORDINATOR).swapRouter() returns (address router) {
            console.log("   Swap Router:", router);
            if (router == UNISWAP_SWAP_ROUTER_02) {
                console.log("   -> Points to real Uniswap SwapRouter02 (CORRECT)");
            } else {
                console.log("   -> Points to different router (might be MockSwapRouter)");
            }
        } catch {
            console.log("   -> Could not read swapRouter");
        }

        // 2. Check if pool exists
        console.log("\n2. Uniswap Pool Status:");
        IUniswapV3Factory factory = IUniswapV3Factory(UNISWAP_V3_FACTORY);
        address pool = factory.getPool(MOCK_WETH, MOCK_USDC, FEE);

        if (pool == address(0)) {
            console.log("   -> NO POOL EXISTS!");
            console.log("   -> Run: forge script script/CreatePool.s.sol:CreatePool --rpc-url $SEPOLIA_RPC_URL --broadcast");
            return;
        }

        console.log("   Pool Address:", pool);

        // 3. Check liquidity
        console.log("\n3. Pool Liquidity:");
        IUniswapV3Pool uniPool = IUniswapV3Pool(pool);
        uint128 liquidity = uniPool.liquidity();
        console.log("   Liquidity:", uint256(liquidity));

        if (liquidity == 0) {
            console.log("   -> NO LIQUIDITY IN POOL!");
            console.log("   -> Run: forge script script/CreatePool.s.sol:AddLiquidity --rpc-url $SEPOLIA_RPC_URL --broadcast");
            return;
        }

        // 4. Check pool price
        (uint160 sqrtPriceX96,,,,,, ) = uniPool.slot0();
        console.log("   sqrtPriceX96:", uint256(sqrtPriceX96));

        // 5. Check token balances
        console.log("\n4. Token Balances in Pool:");
        uint256 wethBalance = IERC20(MOCK_WETH).balanceOf(pool);
        uint256 usdcBalance = IERC20(MOCK_USDC).balanceOf(pool);
        console.log("   WETH:", wethBalance);
        console.log("   USDC:", usdcBalance);

        console.log("\n=== Setup looks good! ===");
    }
}
