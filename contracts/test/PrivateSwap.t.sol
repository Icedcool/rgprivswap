// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/MockPrivacyPool.sol";
import "../src/MockTokens.sol";
import "../src/PrivateSwapCoordinator.sol";

contract MockSwapRouter {
    function exactInputSingle(
        ISwapRouter02.ExactInputSingleParams calldata params
    ) external returns (uint256 amountOut) {
        // Simple mock: return 95% of input (simulating slippage)
        // Transfer input from sender
        IERC20(params.tokenIn).transferFrom(msg.sender, address(this), params.amountIn);

        // Calculate output (simulate 1:2000 WETH:USDC rate for demo)
        if (params.tokenIn == address(0)) {
            amountOut = params.amountIn; // Same token swap
        } else {
            // Assume WETH -> USDC at ~2000 rate, adjust for decimals
            // WETH: 18 decimals, USDC: 6 decimals
            // 1 WETH (1e18) -> 2000 USDC (2000e6)
            amountOut = (params.amountIn * 2000 * 1e6) / 1e18;
        }

        require(amountOut >= params.amountOutMinimum, "Insufficient output");

        // Mint output tokens (mock behavior)
        MockUSDC(params.tokenOut).faucet(amountOut);
        IERC20(params.tokenOut).transfer(params.recipient, amountOut);

        return amountOut;
    }
}

contract MockPrivacyPoolTest is Test {
    MockPrivacyPool public pool;
    MockWETH public weth;
    MockUSDC public usdc;

    address public user = address(0x1);
    bytes32 public secret = keccak256("user_secret");
    bytes32 public nullifier = keccak256("user_nullifier");

    function setUp() public {
        pool = new MockPrivacyPool();
        weth = new MockWETH();
        usdc = new MockUSDC();

        // Fund user with tokens
        vm.startPrank(user);
        weth.faucet(10 ether);
        usdc.faucet(10000 * 1e6);
        vm.stopPrank();
    }

    function test_Shield() public {
        uint256 amount = 1 ether;
        bytes32 commitment = pool.generateCommitment(secret, nullifier, amount, address(weth));

        vm.startPrank(user);
        weth.approve(address(pool), amount);

        vm.expectEmit(true, true, false, true);
        emit MockPrivacyPool.Shield(commitment, address(weth), amount, block.timestamp);

        pool.shield(address(weth), amount, commitment);
        vm.stopPrank();

        assertTrue(pool.commitments(commitment));
        assertEq(pool.getDepositsCount(), 1);
        assertEq(weth.balanceOf(address(pool)), amount);
    }

    function test_Unshield() public {
        uint256 amount = 1 ether;
        bytes32 commitment = pool.generateCommitment(secret, nullifier, amount, address(weth));

        // Shield first
        vm.startPrank(user);
        weth.approve(address(pool), amount);
        pool.shield(address(weth), amount, commitment);

        uint256 balanceBefore = weth.balanceOf(user);

        // Unshield
        pool.unshield(address(weth), amount, nullifier, secret, user);
        vm.stopPrank();

        assertTrue(pool.nullifiers(nullifier));
        assertEq(weth.balanceOf(user), balanceBefore + amount);
    }

    function test_RevertOnDoubleSpend() public {
        uint256 amount = 1 ether;
        bytes32 commitment = pool.generateCommitment(secret, nullifier, amount, address(weth));

        vm.startPrank(user);
        weth.approve(address(pool), amount);
        pool.shield(address(weth), amount, commitment);

        // First unshield should work
        pool.unshield(address(weth), amount, nullifier, secret, user);

        // Second unshield with same nullifier should fail
        // Need to re-shield first
        weth.approve(address(pool), amount);
        bytes32 commitment2 = pool.generateCommitment(secret, nullifier, amount, address(weth));

        vm.expectRevert(MockPrivacyPool.CommitmentAlreadyExists.selector);
        pool.shield(address(weth), amount, commitment2);
        vm.stopPrank();
    }

    function test_RevertOnInvalidProof() public {
        uint256 amount = 1 ether;
        bytes32 commitment = pool.generateCommitment(secret, nullifier, amount, address(weth));

        vm.startPrank(user);
        weth.approve(address(pool), amount);
        pool.shield(address(weth), amount, commitment);

        // Try to unshield with wrong secret
        bytes32 wrongSecret = keccak256("wrong_secret");

        vm.expectRevert(MockPrivacyPool.InvalidProof.selector);
        pool.unshield(address(weth), amount, nullifier, wrongSecret, user);
        vm.stopPrank();
    }

    function test_GetAnonymitySetSize() public {
        bytes32 secret2 = keccak256("secret2");
        bytes32 nullifier2 = keccak256("nullifier2");

        uint256 amount = 1 ether;
        bytes32 commitment1 = pool.generateCommitment(secret, nullifier, amount, address(weth));
        bytes32 commitment2 = pool.generateCommitment(secret2, nullifier2, amount, address(weth));

        vm.startPrank(user);
        weth.approve(address(pool), 2 ether);

        pool.shield(address(weth), amount, commitment1);
        pool.shield(address(weth), amount, commitment2);

        assertEq(pool.getAnonymitySetSize(), 2);

        // Spend one
        pool.unshield(address(weth), amount, nullifier, secret, user);

        assertEq(pool.getAnonymitySetSize(), 1);
        vm.stopPrank();
    }
}

contract PrivateSwapCoordinatorTest is Test {
    MockPrivacyPool public pool;
    MockWETH public weth;
    MockUSDC public usdc;
    MockSwapRouter public mockRouter;
    PrivateSwapCoordinator public coordinator;

    address public user = address(0x1);
    bytes32 public secret = keccak256("user_secret");
    bytes32 public nullifierIn = keccak256("nullifier_in");
    bytes32 public secretOut = keccak256("secret_out");
    bytes32 public nullifierOut = keccak256("nullifier_out");

    function setUp() public {
        pool = new MockPrivacyPool();
        weth = new MockWETH();
        usdc = new MockUSDC();
        mockRouter = new MockSwapRouter();
        coordinator = new PrivateSwapCoordinator(address(pool), address(mockRouter));

        // Add coordinator as authorized
        pool.addCoordinator(address(coordinator));

        // Fund user
        vm.startPrank(user);
        weth.faucet(10 ether);
        vm.stopPrank();

        // Fund mock router with USDC for swaps (deployer already has 1M USDC from constructor)
        usdc.transfer(address(mockRouter), 500_000 * 1e6);
    }

    function test_ShieldForSwap() public {
        uint256 amount = 1 ether;

        vm.startPrank(user);
        weth.approve(address(coordinator), amount);

        bytes32 swapId = coordinator.shieldForSwap(
            address(weth),
            amount,
            secret,
            nullifierIn
        );
        vm.stopPrank();

        (address tokenIn, uint256 amountIn, bytes32 commitmentIn, bool exists) = coordinator.getPendingSwap(swapId);

        assertTrue(exists);
        assertEq(tokenIn, address(weth));
        assertEq(amountIn, amount);
        assertTrue(pool.hasCommitment(commitmentIn));
    }

    function test_ThreeStepFlow() public {
        uint256 amount = 1 ether;
        uint256 minAmountOut = 1900 * 1e6; // Expect ~2000 USDC, allow some slippage

        // Step 1: Shield
        vm.startPrank(user);
        weth.approve(address(coordinator), amount);

        bytes32 swapId = coordinator.shieldForSwap(
            address(weth),
            amount,
            secret,
            nullifierIn
        );
        vm.stopPrank();

        // Step 2: Execute swap
        vm.startPrank(user);
        (uint256 amountOut, bytes32 commitmentOut) = coordinator.executePrivateSwap(
            swapId,
            nullifierIn,
            secret,
            address(usdc),
            minAmountOut,
            secretOut,
            nullifierOut
        );
        vm.stopPrank();

        assertGe(amountOut, minAmountOut);
        assertTrue(pool.hasCommitment(commitmentOut));

        // Step 3: Unshield result
        uint256 usdcBefore = usdc.balanceOf(user);

        vm.startPrank(user);
        coordinator.unshieldResult(
            address(usdc),
            amountOut,
            nullifierOut,
            secretOut,
            user
        );
        vm.stopPrank();

        assertEq(usdc.balanceOf(user), usdcBefore + amountOut);
    }

    function test_DemoPrivateSwap() public {
        uint256 amount = 1 ether;
        uint256 minAmountOut = 1900 * 1e6;

        vm.startPrank(user);
        weth.approve(address(coordinator), amount);

        uint256 usdcBefore = usdc.balanceOf(user);

        uint256 amountOut = coordinator.demoPrivateSwap(
            address(weth),
            address(usdc),
            amount,
            minAmountOut,
            secret
        );
        vm.stopPrank();

        assertGe(amountOut, minAmountOut);
        assertEq(usdc.balanceOf(user), usdcBefore + amountOut);
    }
}

contract MockTokensTest is Test {
    MockWETH public weth;
    MockUSDC public usdc;
    address public user = address(0x1);

    function setUp() public {
        weth = new MockWETH();
        usdc = new MockUSDC();
    }

    function test_WETHFaucet() public {
        uint256 amount = 5 ether;

        vm.prank(user);
        weth.faucet(amount);

        assertEq(weth.balanceOf(user), amount);
    }

    function test_WETHFaucetCooldown() public {
        vm.startPrank(user);

        weth.faucet(1 ether);

        vm.expectRevert();
        weth.faucet(1 ether);

        // Warp past cooldown
        vm.warp(block.timestamp + 1 hours + 1);

        weth.faucet(1 ether);
        assertEq(weth.balanceOf(user), 2 ether);

        vm.stopPrank();
    }

    function test_WETHDepositWithdraw() public {
        vm.deal(user, 10 ether);

        vm.startPrank(user);

        weth.deposit{value: 5 ether}();
        assertEq(weth.balanceOf(user), 5 ether);
        assertEq(user.balance, 5 ether);

        weth.withdraw(3 ether);
        assertEq(weth.balanceOf(user), 2 ether);
        assertEq(user.balance, 8 ether);

        vm.stopPrank();
    }

    function test_USDCDecimals() public view {
        assertEq(usdc.decimals(), 6);
    }

    function test_USDCFaucet() public {
        uint256 amount = 1000 * 1e6;

        vm.prank(user);
        usdc.faucet(amount);

        assertEq(usdc.balanceOf(user), amount);
    }

    function test_FaucetMaxAmount() public {
        vm.startPrank(user);

        vm.expectRevert(MockWETH.FaucetAmountTooHigh.selector);
        weth.faucet(11 ether);

        vm.expectRevert(MockUSDC.FaucetAmountTooHigh.selector);
        usdc.faucet(10001 * 1e6);

        vm.stopPrank();
    }
}
