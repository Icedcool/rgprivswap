// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice A level hands each player an instance to work on and decides when it is solved.
abstract contract Level {
    function createInstance(address player) external virtual returns (address instance);

    function validateInstance(address instance, address player) external view virtual returns (bool);
}

/// @title Academy
/// @notice Registry of levels and the on-chain record of each wallet's progress.
contract Academy {
    struct Attempt {
        address instance;
        uint64 createdAt;
        uint64 completedAt;
    }

    address public immutable owner;
    Level[] public levels;
    mapping(Level => bool) public isLevel;
    mapping(address player => mapping(Level => Attempt)) public attempts;

    event LevelRegistered(Level indexed level, uint256 index);
    event InstanceCreated(address indexed player, Level indexed level, address instance);
    event LevelCompleted(address indexed player, Level indexed level, address instance);

    error NotOwner();
    error UnknownLevel();
    error NoInstance();
    error NotSolved();

    modifier registered(Level level) {
        if (!isLevel[level]) revert UnknownLevel();
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function registerLevel(Level level) external {
        if (msg.sender != owner) revert NotOwner();
        isLevel[level] = true;
        levels.push(level);
        emit LevelRegistered(level, levels.length - 1);
    }

    /// @notice Ask a level for an instance. Asking again replaces the previous one.
    function createInstance(Level level) external registered(level) returns (address instance) {
        instance = level.createInstance(msg.sender);
        Attempt storage attempt = attempts[msg.sender][level];
        attempt.instance = instance;
        attempt.createdAt = uint64(block.timestamp);
        emit InstanceCreated(msg.sender, level, instance);
    }

    /// @notice Have the level check the caller's instance and record completion.
    function submit(Level level) external registered(level) {
        Attempt storage attempt = attempts[msg.sender][level];
        if (attempt.instance == address(0)) revert NoInstance();
        if (!level.validateInstance(attempt.instance, msg.sender)) revert NotSolved();
        if (attempt.completedAt == 0) attempt.completedAt = uint64(block.timestamp);
        emit LevelCompleted(msg.sender, level, attempt.instance);
    }

    function levelCount() external view returns (uint256) {
        return levels.length;
    }

    /// @notice A player's attempt at every level, in registration order.
    function progress(address player) external view returns (Attempt[] memory result) {
        result = new Attempt[](levels.length);
        for (uint256 i; i < result.length; ++i) {
            result[i] = attempts[player][levels[i]];
        }
    }
}
