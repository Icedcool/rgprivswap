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
    // NOTE: MOCK_WETH (0xc575...) < MOCK_USDC (0xf96d...) so WETH is token0
    uint160 constant SQRT_PRICE_X96_WETH_IS_TOKEN0 = 3543191142285914327220224;
    uint160 constant SQRT_PRICE_X96_USDC_IS_TOKEN0 = 1771595571142957102619633664;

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
                // If WETH is token0, price = USDC/WETH in base units = 2 * 10^-9
                sqrtPrice = SQRT_PRICE_X96_WETH_IS_TOKEN0;
            } else {
                // If USDC is token0, price = WETH/USDC in base units = 5 * 10^8
                sqrtPrice = SQRT_PRICE_X96_USDC_IS_TOKEN0;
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

/// @title CreatePoolWithCorrectPrice
/// @notice Script to create a NEW Uniswap V3 pool with 1% fee tier and correct price
/// @dev Use this since the original 0.3% pool was initialized at wrong price
contract CreatePoolWithCorrectPrice is Script {
    address constant UNISWAP_V3_FACTORY = 0x0227628f3F023bb0B980b67D528571c95c6DaC1c;
    address constant NONFUNGIBLE_POSITION_MANAGER = 0x1238536071E1c677A632429e3655c799b22cDA52;

    address constant MOCK_WETH = 0xc575150185EbeC28FEa92c1B11aB98Ae8be2aAF8;
    address constant MOCK_USDC = 0xf96d309a84214BcE3646533B8a022240F02b9C9D;

    // Use 1% fee tier (10000) since 0.3% pool already exists with wrong price
    uint24 constant FEE = 10000;

    // Correct sqrtPriceX96 values for 1 WETH = 2000 USDC
    uint160 constant SQRT_PRICE_X96_WETH_IS_TOKEN0 = 3543191142285914327220224;
    uint160 constant SQRT_PRICE_X96_USDC_IS_TOKEN0 = 1771595571142957102619633664;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        console.log("Creating new pool with 1% fee tier and CORRECT price");
        console.log("Deployer:", deployer);

        // Determine token order (Uniswap requires token0 < token1)
        (address token0, address token1) = MOCK_WETH < MOCK_USDC
            ? (MOCK_WETH, MOCK_USDC)
            : (MOCK_USDC, MOCK_WETH);

        console.log("Token0:", token0);
        console.log("Token1:", token1);
        console.log("Fee tier: 1% (10000)");

        vm.startBroadcast(deployerPrivateKey);

        IUniswapV3Factory factory = IUniswapV3Factory(UNISWAP_V3_FACTORY);
        address existingPool = factory.getPool(token0, token1, FEE);

        if (existingPool != address(0)) {
            console.log("Pool already exists at:", existingPool);
        } else {
            console.log("Creating new pool...");
            INonfungiblePositionManager positionManager = INonfungiblePositionManager(
                NONFUNGIBLE_POSITION_MANAGER
            );

            uint160 sqrtPrice = token0 == MOCK_WETH
                ? SQRT_PRICE_X96_WETH_IS_TOKEN0
                : SQRT_PRICE_X96_USDC_IS_TOKEN0;

            console.log("Using sqrtPriceX96:", uint256(sqrtPrice));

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

/// @title AddLiquidityToNewPool
/// @notice Script to add liquidity to the 1% fee pool
contract AddLiquidityToNewPool is Script {
    address constant NONFUNGIBLE_POSITION_MANAGER = 0x1238536071E1c677A632429e3655c799b22cDA52;

    address constant MOCK_WETH = 0xc575150185EbeC28FEa92c1B11aB98Ae8be2aAF8;
    address constant MOCK_USDC = 0xf96d309a84214BcE3646533B8a022240F02b9C9D;

    // 1% fee tier
    uint24 constant FEE = 10000;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        // Liquidity amounts
        uint256 wethAmount = 10 ether; // 10 WETH
        uint256 usdcAmount = 20_000 * 10**6; // 20,000 USDC (to match 1:2000 rate)

        console.log("Adding liquidity to 1% fee pool");
        console.log("Deployer:", deployer);
        console.log("Adding: 10 WETH + 20,000 USDC");

        uint256 wethBalance = IERC20(MOCK_WETH).balanceOf(deployer);
        uint256 usdcBalance = IERC20(MOCK_USDC).balanceOf(deployer);
        console.log("WETH balance:", wethBalance);
        console.log("USDC balance:", usdcBalance);

        require(wethBalance >= wethAmount, "Insufficient WETH - use faucet first");
        require(usdcBalance >= usdcAmount, "Insufficient USDC - use faucet first");

        (address token0, address token1) = MOCK_WETH < MOCK_USDC
            ? (MOCK_WETH, MOCK_USDC)
            : (MOCK_USDC, MOCK_WETH);

        (uint256 amount0, uint256 amount1) = token0 == MOCK_WETH
            ? (wethAmount, usdcAmount)
            : (usdcAmount, wethAmount);

        vm.startBroadcast(deployerPrivateKey);

        IERC20(MOCK_WETH).approve(NONFUNGIBLE_POSITION_MANAGER, wethAmount);
        IERC20(MOCK_USDC).approve(NONFUNGIBLE_POSITION_MANAGER, usdcAmount);
        console.log("Tokens approved");

        INonfungiblePositionManager positionManager = INonfungiblePositionManager(
            NONFUNGIBLE_POSITION_MANAGER
        );

        // Wide tick range - tick spacing for 1% fee is 200
        int24 tickLower = -887200; // Near min tick (divisible by 200)
        int24 tickUpper = 887200;  // Near max tick (divisible by 200)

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
