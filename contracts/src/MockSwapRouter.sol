// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title MockSwapRouter
/// @notice A mock Uniswap router for educational demo purposes
/// @dev Simulates swaps at a fixed rate without needing actual liquidity pools
contract MockSwapRouter {
    using SafeERC20 for IERC20;

    /// @notice Mock exchange rate: 1 WETH = 2000 USDC
    uint256 public constant WETH_USDC_RATE = 2000;

    /// @notice WETH decimals
    uint256 public constant WETH_DECIMALS = 18;

    /// @notice USDC decimals
    uint256 public constant USDC_DECIMALS = 6;

    /// @notice Token addresses (set in constructor)
    address public immutable mockWeth;
    address public immutable mockUsdc;

    event MockSwap(
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        address recipient
    );

    constructor(address _mockWeth, address _mockUsdc) {
        mockWeth = _mockWeth;
        mockUsdc = _mockUsdc;
    }

    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    /// @notice Simulates exactInputSingle from Uniswap SwapRouter02
    /// @dev Calculates output based on fixed rate, mints output tokens
    function exactInputSingle(
        ExactInputSingleParams calldata params
    ) external returns (uint256 amountOut) {
        // Transfer input tokens from sender
        IERC20(params.tokenIn).safeTransferFrom(
            msg.sender,
            address(this),
            params.amountIn
        );

        // Calculate output amount based on direction
        if (params.tokenIn == mockWeth && params.tokenOut == mockUsdc) {
            // WETH -> USDC: multiply by rate, adjust decimals (18 -> 6)
            amountOut = (params.amountIn * WETH_USDC_RATE) / (10 ** (WETH_DECIMALS - USDC_DECIMALS));
        } else if (params.tokenIn == mockUsdc && params.tokenOut == mockWeth) {
            // USDC -> WETH: divide by rate, adjust decimals (6 -> 18)
            amountOut = (params.amountIn * (10 ** (WETH_DECIMALS - USDC_DECIMALS))) / WETH_USDC_RATE;
        } else {
            // Same token or unknown pair - 1:1
            amountOut = params.amountIn;
        }

        // Apply small "slippage" (0.5%) to simulate real DEX behavior
        amountOut = (amountOut * 995) / 1000;

        require(amountOut >= params.amountOutMinimum, "Insufficient output amount");

        // Mint output tokens to recipient (using faucet-like behavior)
        // This works because our mock tokens have a faucet function
        IMockToken(params.tokenOut).mintTo(params.recipient, amountOut);

        emit MockSwap(
            params.tokenIn,
            params.tokenOut,
            params.amountIn,
            amountOut,
            params.recipient
        );

        return amountOut;
    }
}

interface IMockToken {
    function mintTo(address to, uint256 amount) external;
}
