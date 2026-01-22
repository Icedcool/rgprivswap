// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title MockWETH
/// @notice Mock Wrapped Ether with faucet for testing
/// @dev Includes deposit/withdraw functions like real WETH plus a faucet
contract MockWETH is ERC20 {
    /// @notice Maximum faucet amount per request
    uint256 public constant FAUCET_AMOUNT = 10 ether;

    /// @notice Cooldown between faucet requests (per address)
    uint256 public constant FAUCET_COOLDOWN = 1 hours;

    /// @notice Last faucet request timestamp per address
    mapping(address => uint256) public lastFaucetRequest;

    /// @notice Authorized minters (for mock router)
    mapping(address => bool) public authorizedMinters;

    /// @notice Contract owner
    address public owner;

    event Deposit(address indexed from, uint256 amount);
    event Withdrawal(address indexed to, uint256 amount);
    event Faucet(address indexed to, uint256 amount);

    error FaucetCooldown(uint256 remainingTime);
    error FaucetAmountTooHigh();
    error Unauthorized();

    constructor() ERC20("Mock Wrapped Ether", "WETH") {
        owner = msg.sender;
        // Mint initial supply to deployer for liquidity pool setup
        _mint(msg.sender, 1000 ether);
    }

    /// @notice Add an authorized minter (like the mock router)
    function addMinter(address minter) external {
        if (msg.sender != owner) revert Unauthorized();
        authorizedMinters[minter] = true;
    }

    /// @notice Mint tokens to an address (for mock router)
    function mintTo(address to, uint256 amount) external {
        if (!authorizedMinters[msg.sender]) revert Unauthorized();
        _mint(to, amount);
    }

    /// @notice Deposit ETH to get WETH
    function deposit() public payable {
        _mint(msg.sender, msg.value);
        emit Deposit(msg.sender, msg.value);
    }

    /// @notice Withdraw WETH to get ETH
    function withdraw(uint256 amount) external {
        _burn(msg.sender, amount);
        (bool success, ) = msg.sender.call{value: amount}("");
        require(success, "ETH transfer failed");
        emit Withdrawal(msg.sender, amount);
    }

    /// @notice Faucet function for testing
    /// @param amount Amount of WETH to mint (max 10 WETH)
    function faucet(uint256 amount) external {
        if (amount > FAUCET_AMOUNT) revert FaucetAmountTooHigh();

        uint256 lastRequest = lastFaucetRequest[msg.sender];
        if (lastRequest != 0 && block.timestamp < lastRequest + FAUCET_COOLDOWN) {
            revert FaucetCooldown(lastRequest + FAUCET_COOLDOWN - block.timestamp);
        }

        lastFaucetRequest[msg.sender] = block.timestamp;
        _mint(msg.sender, amount);
        emit Faucet(msg.sender, amount);
    }

    /// @notice Allow contract to receive ETH
    receive() external payable {
        deposit();
    }
}

/// @title MockUSDC
/// @notice Mock USDC with 6 decimals and faucet for testing
contract MockUSDC is ERC20 {
    /// @notice Maximum faucet amount per request (10,000 USDC)
    uint256 public constant FAUCET_AMOUNT = 10_000 * 10**6;

    /// @notice Cooldown between faucet requests (per address)
    uint256 public constant FAUCET_COOLDOWN = 1 hours;

    /// @notice Last faucet request timestamp per address
    mapping(address => uint256) public lastFaucetRequest;

    /// @notice Authorized minters (for mock router)
    mapping(address => bool) public authorizedMinters;

    /// @notice Contract owner
    address public owner;

    event Faucet(address indexed to, uint256 amount);

    error FaucetCooldown(uint256 remainingTime);
    error FaucetAmountTooHigh();
    error Unauthorized();

    constructor() ERC20("Mock USD Coin", "USDC") {
        owner = msg.sender;
        // Mint initial supply to deployer for liquidity pool setup
        _mint(msg.sender, 1_000_000 * 10**6);
    }

    /// @notice Add an authorized minter (like the mock router)
    function addMinter(address minter) external {
        if (msg.sender != owner) revert Unauthorized();
        authorizedMinters[minter] = true;
    }

    /// @notice Mint tokens to an address (for mock router)
    function mintTo(address to, uint256 amount) external {
        if (!authorizedMinters[msg.sender]) revert Unauthorized();
        _mint(to, amount);
    }

    /// @notice USDC uses 6 decimals
    function decimals() public pure override returns (uint8) {
        return 6;
    }

    /// @notice Faucet function for testing
    /// @param amount Amount of USDC to mint (max 10,000 USDC)
    function faucet(uint256 amount) external {
        if (amount > FAUCET_AMOUNT) revert FaucetAmountTooHigh();

        uint256 lastRequest = lastFaucetRequest[msg.sender];
        if (lastRequest != 0 && block.timestamp < lastRequest + FAUCET_COOLDOWN) {
            revert FaucetCooldown(lastRequest + FAUCET_COOLDOWN - block.timestamp);
        }

        lastFaucetRequest[msg.sender] = block.timestamp;
        _mint(msg.sender, amount);
        emit Faucet(msg.sender, amount);
    }
}
