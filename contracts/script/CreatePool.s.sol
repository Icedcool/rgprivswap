// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @title CreatePool
/// @notice Script to create a Uniswap V3 pool and add liquidity for MockWETH/MockUSDC
contract CreatePool is Script {
    // Uniswap V3 addresses on Sepolia
    address constant UNISWAP_V3_FACTORY = 0x0227628f3F023bb0B980b67D528571c95c6DaC1c;
    address constant NONFUNGIBLE_POSITION_MANAGER = 0x1238536071E1c677A632429e3655c799b22cDA52;

    // Your deployed mock tokens on Sepolia
    address constant MOCK_WETH = 0xc575150185EbeC28FEa92c1B11aB98Ae8be2aAF8;
    address constant MOCK_USDC = 0xf96d309a84214BcE3646533B8a022240F02b9C9D;

    // Pool fee tier (0.3%)
    uint24 constant FEE = 3000;

    // Initial price: 1 WETH = 2000 USDC
    // sqrtPriceX96 = sqrt(price) * 2^96
    // For WETH/USDC where WETH has 18 decimals and USDC has 6:
    // price = 2000 * 10^6 / 10^18 = 2000 * 10^-12
    // sqrt(2000 * 10^-12) * 2^96 = ~3.543 * 10^24
    // This depends on token ordering (token0 < token1 by address)
    uint160 constant SQRT_PRICE_X96 = 3543191142285914205922034688; // Approximate for 1 WETH = 2000 USDC

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        console.log("Deployer:", deployer);
        console.log("MockWETH:", MOCK_WETH);
        console.log("MockUSDC:", MOCK_USDC);

        // Determine token order (Uniswap requires token0 < token1)
        (address token0, address token1) = MOCK_WETH < MOCK_USDC
            ? (MOCK_WETH, MOCK_USDC)
            : (MOCK_USDC, MOCK_WETH);

        console.log("Token0:", token0);
        console.log("Token1:", token1);

        vm.startBroadcast(deployerPrivateKey);

        // Check if pool already exists
        IUniswapV3Factory factory = IUniswapV3Factory(UNISWAP_V3_FACTORY);
        address existingPool = factory.getPool(token0, token1, FEE);

        if (existingPool != address(0)) {
            console.log("Pool already exists at:", existingPool);
        } else {
            console.log("Creating new pool...");
            // Create and initialize pool
            INonfungiblePositionManager positionManager = INonfungiblePositionManager(
                NONFUNGIBLE_POSITION_MANAGER
            );

            // Calculate correct sqrtPriceX96 based on token ordering
            uint160 sqrtPrice;
            if (token0 == MOCK_WETH) {
                // If WETH is token0, price = USDC/WETH = 2000 (adjusted for decimals)
                // price = 2000 * 10^6 / 10^18 = 2 * 10^-9
                // sqrt(2 * 10^-9) * 2^96 = ~3.54 * 10^24
                sqrtPrice = 3543191142285914205922034688;
            } else {
                // If USDC is token0, price = WETH/USDC = 1/2000 (adjusted for decimals)
                // price = 10^18 / (2000 * 10^6) = 5 * 10^8
                // sqrt(5 * 10^8) * 2^96 = ~1.77 * 10^33
                sqrtPrice = 1771595571142957284642701918044160;
            }

            positionManager.createAndInitializePoolIfNecessary(
                token0,
                token1,
                FEE,
                sqrtPrice
            );

            address newPool = factory.getPool(token0, token1, FEE);
            console.log("Pool created at:", newPool);
        }

        vm.stopBroadcast();
    }
}

/// @title AddLiquidity
/// @notice Script to add liquidity to the MockWETH/MockUSDC pool
contract AddLiquidity is Script {
    address constant NONFUNGIBLE_POSITION_MANAGER = 0x1238536071E1c677A632429e3655c799b22cDA52;

    address constant MOCK_WETH = 0xc575150185EbeC28FEa92c1B11aB98Ae8be2aAF8;
    address constant MOCK_USDC = 0xf96d309a84214BcE3646533B8a022240F02b9C9D;

    uint24 constant FEE = 3000;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        // Liquidity amounts
        uint256 wethAmount = 10 ether; // 10 WETH
        uint256 usdcAmount = 20_000 * 10**6; // 20,000 USDC (to match 1:2000 rate)

        console.log("Deployer:", deployer);
        console.log("Adding liquidity: 10 WETH + 20,000 USDC");

        // Check balances
        uint256 wethBalance = IERC20(MOCK_WETH).balanceOf(deployer);
        uint256 usdcBalance = IERC20(MOCK_USDC).balanceOf(deployer);
        console.log("WETH balance:", wethBalance);
        console.log("USDC balance:", usdcBalance);

        require(wethBalance >= wethAmount, "Insufficient WETH - use faucet first");
        require(usdcBalance >= usdcAmount, "Insufficient USDC - use faucet first");

        // Determine token order
        (address token0, address token1) = MOCK_WETH < MOCK_USDC
            ? (MOCK_WETH, MOCK_USDC)
            : (MOCK_USDC, MOCK_WETH);

        (uint256 amount0, uint256 amount1) = token0 == MOCK_WETH
            ? (wethAmount, usdcAmount)
            : (usdcAmount, wethAmount);

        vm.startBroadcast(deployerPrivateKey);

        // Approve tokens for position manager
        IERC20(MOCK_WETH).approve(NONFUNGIBLE_POSITION_MANAGER, wethAmount);
        IERC20(MOCK_USDC).approve(NONFUNGIBLE_POSITION_MANAGER, usdcAmount);
        console.log("Tokens approved");

        // Mint liquidity position
        INonfungiblePositionManager positionManager = INonfungiblePositionManager(
            NONFUNGIBLE_POSITION_MANAGER
        );

        // Wide tick range for full range liquidity
        // tickSpacing for 0.3% fee is 60
        int24 tickLower = -887220; // Near min tick (divisible by 60)
        int24 tickUpper = 887220;  // Near max tick (divisible by 60)

        INonfungiblePositionManager.MintParams memory params = INonfungiblePositionManager.MintParams({
            token0: token0,
            token1: token1,
            fee: FEE,
            tickLower: tickLower,
            tickUpper: tickUpper,
            amount0Desired: amount0,
            amount1Desired: amount1,
            amount0Min: 0,
            amount1Min: 0,
            recipient: deployer,
            deadline: block.timestamp + 600
        });

        (uint256 tokenId, uint128 liquidity, uint256 amount0Used, uint256 amount1Used) = positionManager.mint(params);

        console.log("Liquidity position minted!");
        console.log("Token ID:", tokenId);
        console.log("Liquidity:", uint256(liquidity));
        console.log("Amount0 used:", amount0Used);
        console.log("Amount1 used:", amount1Used);

        vm.stopBroadcast();
    }
}

// Minimal interfaces
interface IUniswapV3Factory {
    function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool);
}

interface INonfungiblePositionManager {
    struct MintParams {
        address token0;
        address token1;
        uint24 fee;
        int24 tickLower;
        int24 tickUpper;
        uint256 amount0Desired;
        uint256 amount1Desired;
        uint256 amount0Min;
        uint256 amount1Min;
        address recipient;
        uint256 deadline;
    }

    function createAndInitializePoolIfNecessary(
        address token0,
        address token1,
        uint24 fee,
        uint160 sqrtPriceX96
    ) external payable returns (address pool);

    function mint(MintParams calldata params)
        external
        payable
        returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1);
}
