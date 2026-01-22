// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title MockPrivacyPool
/// @notice Educational demonstration of privacy pool concepts without real ZK proofs
/// @dev This is a SIMULATED privacy pool for learning purposes only.
///      Real privacy systems use zero-knowledge proofs - this uses simplified verification.
contract MockPrivacyPool is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ============ State Variables ============

    /// @notice Mapping of commitment hashes that have been deposited
    mapping(bytes32 => bool) public commitments;

    /// @notice Mapping of nullifier hashes that have been spent
    mapping(bytes32 => bool) public nullifiers;

    /// @notice Mapping from commitment to deposit details (for educational UI)
    mapping(bytes32 => DepositInfo) public depositInfo;

    /// @notice Array of all deposits for UI visualization
    Deposit[] public deposits;

    /// @notice Authorized coordinators that can execute swaps
    mapping(address => bool) public authorizedCoordinators;

    /// @notice Contract owner for coordinator management
    address public owner;

    // ============ Structs ============

    /// @notice Structure for tracking deposits (visible in UI)
    struct Deposit {
        bytes32 commitment;
        uint256 amount;
        address token;
        uint256 timestamp;
        bool spent;
    }

    /// @notice Internal deposit info mapping
    struct DepositInfo {
        uint256 amount;
        address token;
        uint256 index;
        bool exists;
    }

    // ============ Events ============

    /// @notice Emitted when tokens are shielded into the privacy pool
    /// @param commitment The commitment hash
    /// @param token The token address being shielded
    /// @param amount The amount being shielded
    /// @param timestamp When the shield occurred
    event Shield(
        bytes32 indexed commitment,
        address indexed token,
        uint256 amount,
        uint256 timestamp
    );

    /// @notice Emitted when tokens are unshielded from the privacy pool
    /// @param nullifier The nullifier proving ownership
    /// @param recipient The address receiving the tokens
    /// @param token The token address being unshielded
    /// @param amount The amount being unshielded
    event Unshield(
        bytes32 indexed nullifier,
        address indexed recipient,
        address indexed token,
        uint256 amount
    );

    /// @notice Educational event showing commitment verification steps
    event CommitmentVerified(
        bytes32 indexed commitment,
        bool isValid,
        string step
    );

    /// @notice Educational event showing nullifier check
    event NullifierChecked(
        bytes32 indexed nullifier,
        bool wasSpent
    );

    // ============ Errors ============

    error CommitmentAlreadyExists();
    error CommitmentDoesNotExist();
    error NullifierAlreadySpent();
    error InvalidProof();
    error UnauthorizedCoordinator();
    error OnlyOwner();
    error ZeroAmount();

    // ============ Constructor ============

    constructor() {
        owner = msg.sender;
    }

    // ============ Modifiers ============

    modifier onlyOwner() {
        if (msg.sender != owner) revert OnlyOwner();
        _;
    }

    modifier onlyAuthorized() {
        if (msg.sender != owner && !authorizedCoordinators[msg.sender]) {
            revert UnauthorizedCoordinator();
        }
        _;
    }

    // ============ Admin Functions ============

    /// @notice Add an authorized coordinator (like the PrivateSwapCoordinator)
    function addCoordinator(address coordinator) external onlyOwner {
        authorizedCoordinators[coordinator] = true;
    }

    /// @notice Remove an authorized coordinator
    function removeCoordinator(address coordinator) external onlyOwner {
        authorizedCoordinators[coordinator] = false;
    }

    // ============ Core Functions ============

    /// @notice Shield tokens into the privacy pool with a commitment
    /// @dev In a real system, the commitment would hide the details. Here it's for educational purposes.
    /// @param token The ERC20 token to shield
    /// @param amount The amount to shield
    /// @param commitment A hash commitment: keccak256(secret, nullifier, amount, token)
    function shield(
        address token,
        uint256 amount,
        bytes32 commitment
    ) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        if (commitments[commitment]) revert CommitmentAlreadyExists();

        // Educational: Log the verification step
        emit CommitmentVerified(commitment, true, "Commitment is unique");

        // Mark commitment as used
        commitments[commitment] = true;

        // Store deposit info for educational UI
        uint256 index = deposits.length;
        deposits.push(Deposit({
            commitment: commitment,
            amount: amount,
            token: token,
            timestamp: block.timestamp,
            spent: false
        }));

        depositInfo[commitment] = DepositInfo({
            amount: amount,
            token: token,
            index: index,
            exists: true
        });

        // Transfer tokens to this contract
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);

        emit Shield(commitment, token, amount, block.timestamp);
    }

    /// @notice Unshield tokens from the privacy pool
    /// @dev In a real system, a ZK proof would verify ownership. Here we use a simplified check.
    /// @param token The token to unshield
    /// @param amount The amount to unshield
    /// @param nullifier The nullifier to prevent double-spending
    /// @param secret The secret that was used to create the commitment
    /// @param recipient The address to receive the tokens
    function unshield(
        address token,
        uint256 amount,
        bytes32 nullifier,
        bytes32 secret,
        address recipient
    ) external nonReentrant {
        // Check nullifier hasn't been spent
        emit NullifierChecked(nullifier, nullifiers[nullifier]);
        if (nullifiers[nullifier]) revert NullifierAlreadySpent();

        // Reconstruct the commitment from provided values
        // In real ZK systems, this verification happens in the proof
        bytes32 commitment = generateCommitment(secret, nullifier, amount, token);

        emit CommitmentVerified(commitment, commitments[commitment], "Verifying commitment exists");

        if (!commitments[commitment]) revert InvalidProof();

        // Mark nullifier as spent (prevents double-spending)
        nullifiers[nullifier] = true;

        // Mark deposit as spent in the array
        DepositInfo memory info = depositInfo[commitment];
        if (info.exists) {
            deposits[info.index].spent = true;
        }

        // Transfer tokens to recipient
        IERC20(token).safeTransfer(recipient, amount);

        emit Unshield(nullifier, recipient, token, amount);
    }

    /// @notice Internal unshield used by coordinator during swaps
    /// @dev Sends tokens to a specified address (usually the coordinator)
    function coordinatorUnshield(
        address token,
        uint256 amount,
        bytes32 nullifier,
        bytes32 secret,
        address recipient
    ) external nonReentrant onlyAuthorized {
        // Check nullifier hasn't been spent
        if (nullifiers[nullifier]) revert NullifierAlreadySpent();

        // Reconstruct and verify commitment
        bytes32 commitment = generateCommitment(secret, nullifier, amount, token);
        if (!commitments[commitment]) revert InvalidProof();

        // Mark nullifier as spent
        nullifiers[nullifier] = true;

        // Mark deposit as spent
        DepositInfo memory info = depositInfo[commitment];
        if (info.exists) {
            deposits[info.index].spent = true;
        }

        // Transfer to the specified recipient (coordinator)
        IERC20(token).safeTransfer(recipient, amount);

        emit Unshield(nullifier, recipient, token, amount);
    }

    /// @notice Shield tokens on behalf of another address (used by coordinator)
    /// @dev Tokens must already be in this contract
    function coordinatorShield(
        address token,
        uint256 amount,
        bytes32 commitment
    ) external nonReentrant onlyAuthorized {
        if (amount == 0) revert ZeroAmount();
        if (commitments[commitment]) revert CommitmentAlreadyExists();

        // Mark commitment as used
        commitments[commitment] = true;

        // Store deposit info
        uint256 index = deposits.length;
        deposits.push(Deposit({
            commitment: commitment,
            amount: amount,
            token: token,
            timestamp: block.timestamp,
            spent: false
        }));

        depositInfo[commitment] = DepositInfo({
            amount: amount,
            token: token,
            index: index,
            exists: true
        });

        // Note: Tokens should already be in contract from coordinator
        emit Shield(commitment, token, amount, block.timestamp);
    }

    // ============ View Functions ============

    /// @notice Generate a commitment hash from components
    /// @dev This is public so the frontend can generate commitments
    function generateCommitment(
        bytes32 secret,
        bytes32 nullifier,
        uint256 amount,
        address token
    ) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(secret, nullifier, amount, token));
    }

    /// @notice Get the total number of deposits
    function getDepositsCount() external view returns (uint256) {
        return deposits.length;
    }

    /// @notice Get a range of deposits for pagination
    function getDeposits(uint256 start, uint256 count) external view returns (Deposit[] memory) {
        uint256 end = start + count;
        if (end > deposits.length) {
            end = deposits.length;
        }

        Deposit[] memory result = new Deposit[](end - start);
        for (uint256 i = start; i < end; i++) {
            result[i - start] = deposits[i];
        }
        return result;
    }

    /// @notice Check if a commitment exists
    function hasCommitment(bytes32 commitment) external view returns (bool) {
        return commitments[commitment];
    }

    /// @notice Check if a nullifier has been spent
    function isNullifierSpent(bytes32 nullifier) external view returns (bool) {
        return nullifiers[nullifier];
    }

    /// @notice Get the current anonymity set size (unspent deposits)
    function getAnonymitySetSize() external view returns (uint256) {
        uint256 count = 0;
        for (uint256 i = 0; i < deposits.length; i++) {
            if (!deposits[i].spent) {
                count++;
            }
        }
        return count;
    }
}
