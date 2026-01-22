// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./MockPrivacyPool.sol";

/// @title ISwapRouter02
/// @notice Minimal interface for Uniswap SwapRouter02
interface ISwapRouter02 {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    function exactInputSingle(
        ExactInputSingleParams calldata params
    ) external payable returns (uint256 amountOut);
}

/// @title PrivateSwapCoordinator
/// @notice Orchestrates private swaps: shield → swap → unshield
/// @dev Educational demo showing how privacy could work with DEX swaps
contract PrivateSwapCoordinator is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ============ State Variables ============

    MockPrivacyPool public immutable privacyPool;
    ISwapRouter02 public immutable swapRouter;
    address public owner;

    /// @notice Default Uniswap pool fee (1% - using this since 0.3% pool has wrong price)
    uint24 public constant DEFAULT_FEE = 10000;

    /// @notice Track pending swaps for the 3-transaction flow
    mapping(bytes32 => PendingSwap) public pendingSwaps;

    // ============ Structs ============

    /// @notice Tracks a swap that's in progress (shielded but not yet swapped)
    struct PendingSwap {
        address tokenIn;
        uint256 amountIn;
        bytes32 commitmentIn;
        bool exists;
    }

    // ============ Events ============

    /// @notice Step 1: Tokens shielded for swap
    event PrivateSwapInitiated(
        bytes32 indexed swapId,
        bytes32 indexed commitment,
        address tokenIn,
        uint256 amountIn,
        uint256 timestamp
    );

    /// @notice Step 2: Swap executed from privacy pool
    event SwapExecuted(
        bytes32 indexed swapId,
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        bytes32 outputCommitment
    );

    /// @notice Step 3: Result unshielded to recipient
    event PrivateSwapCompleted(
        bytes32 indexed swapId,
        bytes32 indexed nullifier,
        address recipient,
        address tokenOut,
        uint256 amountOut
    );

    /// @notice Educational event explaining each step
    event EducationalStep(
        bytes32 indexed swapId,
        uint8 step,
        string description
    );

    /// @notice Full flow completed (for demo mode)
    event DemoSwapCompleted(
        address indexed user,
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 amountOut
    );

    // ============ Errors ============

    error OnlyOwner();
    error SwapNotFound();
    error SwapAlreadyExists();
    error InsufficientOutput();
    error ZeroAmount();

    // ============ Constructor ============

    constructor(address _privacyPool, address _swapRouter) {
        privacyPool = MockPrivacyPool(_privacyPool);
        swapRouter = ISwapRouter02(_swapRouter);
        owner = msg.sender;
    }

    // ============ Step 1: Shield for Swap ============

    /// @notice Shield tokens into privacy pool for a swap
    /// @dev First step of the 3-transaction private swap flow
    /// @param tokenIn Token to shield
    /// @param amountIn Amount to shield
    /// @param secret User's secret for the commitment
    /// @param nullifier Nullifier that will be used to unshield
    /// @return swapId Unique identifier for this pending swap
    function shieldForSwap(
        address tokenIn,
        uint256 amountIn,
        bytes32 secret,
        bytes32 nullifier
    ) external nonReentrant returns (bytes32 swapId) {
        if (amountIn == 0) revert ZeroAmount();

        // Generate commitment
        bytes32 commitment = privacyPool.generateCommitment(
            secret,
            nullifier,
            amountIn,
            tokenIn
        );

        // Generate swap ID from commitment
        swapId = keccak256(abi.encodePacked(commitment, msg.sender, block.timestamp));

        if (pendingSwaps[swapId].exists) revert SwapAlreadyExists();

        // Transfer tokens from user and approve privacy pool
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenIn).forceApprove(address(privacyPool), amountIn);

        // Shield into privacy pool
        privacyPool.shield(tokenIn, amountIn, commitment);

        // Store pending swap
        pendingSwaps[swapId] = PendingSwap({
            tokenIn: tokenIn,
            amountIn: amountIn,
            commitmentIn: commitment,
            exists: true
        });

        emit EducationalStep(swapId, 1, "Tokens shielded into privacy pool with commitment");
        emit PrivateSwapInitiated(swapId, commitment, tokenIn, amountIn, block.timestamp);

        return swapId;
    }

    // ============ Step 2: Execute Private Swap ============

    /// @notice Execute the swap using shielded tokens
    /// @dev Second step: unshields input, swaps on Uniswap, shields output
    /// @param swapId The pending swap identifier
    /// @param nullifierIn Nullifier to spend the input commitment
    /// @param secretIn Secret to verify the input commitment
    /// @param tokenOut Desired output token
    /// @param minAmountOut Minimum acceptable output
    /// @param secretOut New secret for output commitment
    /// @param nullifierOut New nullifier for output commitment
    /// @return amountOut The amount received from the swap
    /// @return commitmentOut The commitment for the output tokens
    function executePrivateSwap(
        bytes32 swapId,
        bytes32 nullifierIn,
        bytes32 secretIn,
        address tokenOut,
        uint256 minAmountOut,
        bytes32 secretOut,
        bytes32 nullifierOut
    ) external nonReentrant returns (uint256 amountOut, bytes32 commitmentOut) {
        PendingSwap memory swap = pendingSwaps[swapId];
        if (!swap.exists) revert SwapNotFound();

        emit EducationalStep(swapId, 2, "Unshielding input tokens for swap");

        // Unshield input tokens to this contract
        privacyPool.coordinatorUnshield(
            swap.tokenIn,
            swap.amountIn,
            nullifierIn,
            secretIn,
            address(this)
        );

        // Approve Uniswap router
        IERC20(swap.tokenIn).forceApprove(address(swapRouter), swap.amountIn);

        emit EducationalStep(swapId, 3, "Executing swap on Uniswap");

        // Execute swap on Uniswap
        amountOut = swapRouter.exactInputSingle(
            ISwapRouter02.ExactInputSingleParams({
                tokenIn: swap.tokenIn,
                tokenOut: tokenOut,
                fee: DEFAULT_FEE,
                recipient: address(this),
                amountIn: swap.amountIn,
                amountOutMinimum: minAmountOut,
                sqrtPriceLimitX96: 0
            })
        );

        if (amountOut < minAmountOut) revert InsufficientOutput();

        emit EducationalStep(swapId, 4, "Shielding output tokens with new commitment");

        // Generate output commitment
        commitmentOut = privacyPool.generateCommitment(
            secretOut,
            nullifierOut,
            amountOut,
            tokenOut
        );

        // Approve and shield output tokens
        IERC20(tokenOut).forceApprove(address(privacyPool), amountOut);

        // Transfer to privacy pool and create commitment
        IERC20(tokenOut).safeTransfer(address(privacyPool), amountOut);
        privacyPool.coordinatorShield(tokenOut, amountOut, commitmentOut);

        // Clear pending swap
        delete pendingSwaps[swapId];

        emit SwapExecuted(swapId, swap.tokenIn, tokenOut, swap.amountIn, amountOut, commitmentOut);

        return (amountOut, commitmentOut);
    }

    // ============ Step 3: Unshield Result ============

    /// @notice Unshield the swap output to a recipient
    /// @dev Final step: withdraws the swapped tokens from privacy pool
    /// @param tokenOut The output token to unshield
    /// @param amountOut The amount to unshield
    /// @param nullifierOut The nullifier for the output commitment
    /// @param secretOut The secret for the output commitment
    /// @param recipient The address to receive the tokens
    function unshieldResult(
        address tokenOut,
        uint256 amountOut,
        bytes32 nullifierOut,
        bytes32 secretOut,
        address recipient
    ) external nonReentrant {
        bytes32 swapId = keccak256(abi.encodePacked("unshield", nullifierOut));

        emit EducationalStep(swapId, 5, "Unshielding output tokens to recipient wallet");

        // Unshield from privacy pool to recipient
        privacyPool.unshield(tokenOut, amountOut, nullifierOut, secretOut, recipient);

        emit PrivateSwapCompleted(swapId, nullifierOut, recipient, tokenOut, amountOut);
    }

    // ============ Demo Mode: All-in-One ============

    /// @notice Execute a complete private swap in one transaction (for demo)
    /// @dev This is NOT truly private (everything visible on-chain) but shows the flow
    /// @param tokenIn Input token address
    /// @param tokenOut Output token address
    /// @param amountIn Amount of input token
    /// @param minAmountOut Minimum acceptable output
    /// @param userSecret A secret provided by the user
    /// @return amountOut The amount received from the swap
    function demoPrivateSwap(
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 minAmountOut,
        bytes32 userSecret
    ) external nonReentrant returns (uint256 amountOut) {
        if (amountIn == 0) revert ZeroAmount();

        // Generate deterministic secrets and nullifiers for demo
        bytes32 nullifierIn = keccak256(abi.encodePacked(userSecret, "nullifier_in", block.timestamp));
        bytes32 secretIn = keccak256(abi.encodePacked(userSecret, "secret_in", block.timestamp));
        bytes32 nullifierOut = keccak256(abi.encodePacked(userSecret, "nullifier_out", block.timestamp));
        bytes32 secretOut = keccak256(abi.encodePacked(userSecret, "secret_out", block.timestamp));

        bytes32 demoId = keccak256(abi.encodePacked(msg.sender, block.timestamp));

        emit EducationalStep(demoId, 1, "DEMO: Transferring tokens from user");

        // Transfer input tokens
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);

        // Generate and store input commitment
        bytes32 commitmentIn = privacyPool.generateCommitment(
            secretIn,
            nullifierIn,
            amountIn,
            tokenIn
        );

        emit EducationalStep(demoId, 2, "DEMO: Shielding input tokens");

        // Shield input tokens
        IERC20(tokenIn).forceApprove(address(privacyPool), amountIn);
        privacyPool.shield(tokenIn, amountIn, commitmentIn);

        emit EducationalStep(demoId, 3, "DEMO: Unshielding for swap execution");

        // Immediately unshield (in real system there would be a delay/mixing)
        privacyPool.coordinatorUnshield(
            tokenIn,
            amountIn,
            nullifierIn,
            secretIn,
            address(this)
        );

        emit EducationalStep(demoId, 4, "DEMO: Executing Uniswap swap");

        // Execute swap
        IERC20(tokenIn).forceApprove(address(swapRouter), amountIn);
        amountOut = swapRouter.exactInputSingle(
            ISwapRouter02.ExactInputSingleParams({
                tokenIn: tokenIn,
                tokenOut: tokenOut,
                fee: DEFAULT_FEE,
                recipient: address(this),
                amountIn: amountIn,
                amountOutMinimum: minAmountOut,
                sqrtPriceLimitX96: 0
            })
        );

        emit EducationalStep(demoId, 5, "DEMO: Shielding output tokens");

        // Shield output tokens
        bytes32 commitmentOut = privacyPool.generateCommitment(
            secretOut,
            nullifierOut,
            amountOut,
            tokenOut
        );

        IERC20(tokenOut).forceApprove(address(privacyPool), amountOut);
        IERC20(tokenOut).safeTransfer(address(privacyPool), amountOut);
        privacyPool.coordinatorShield(tokenOut, amountOut, commitmentOut);

        emit EducationalStep(demoId, 6, "DEMO: Unshielding to user wallet");

        // Unshield to user
        privacyPool.coordinatorUnshield(
            tokenOut,
            amountOut,
            nullifierOut,
            secretOut,
            msg.sender
        );

        emit DemoSwapCompleted(msg.sender, tokenIn, tokenOut, amountIn, amountOut);

        return amountOut;
    }

    // ============ View Functions ============

    /// @notice Get details of a pending swap
    function getPendingSwap(bytes32 swapId) external view returns (
        address tokenIn,
        uint256 amountIn,
        bytes32 commitmentIn,
        bool exists
    ) {
        PendingSwap memory swap = pendingSwaps[swapId];
        return (swap.tokenIn, swap.amountIn, swap.commitmentIn, swap.exists);
    }

    /// @notice Generate a commitment for given parameters (helper for frontend)
    function generateCommitment(
        bytes32 secret,
        bytes32 nullifier,
        uint256 amount,
        address token
    ) external view returns (bytes32) {
        return privacyPool.generateCommitment(secret, nullifier, amount, token);
    }
}
