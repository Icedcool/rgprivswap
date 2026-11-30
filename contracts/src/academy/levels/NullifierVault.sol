// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Level} from "../Academy.sol";
import {PoseidonT3} from "../../vendor/PoseidonT3.sol";

/// @notice Level 3. A note can be spent exactly once.
/// @dev commitment    = Poseidon(nullifier, secret)   stored at deposit
///      nullifierHash = Poseidon(nullifier, 0)        stored at spend
///      Here the spender reveals both secrets, so anyone can see which commitment was spent.
///      A zero-knowledge proof replaces that reveal in the next levels.
contract NullifierVault {
    address public immutable player;
    mapping(uint256 => bool) public commitments;
    mapping(uint256 => bool) public nullifierHashes;
    uint256 public spends;

    event Deposited(uint256 commitment);
    event Spent(uint256 nullifierHash);

    error NotPlayer();
    error DuplicateCommitment();
    error UnknownCommitment();
    error AlreadySpent();

    modifier onlyPlayer() {
        if (msg.sender != player) revert NotPlayer();
        _;
    }

    constructor(address player_) {
        player = player_;
    }

    function deposit(uint256 commitment) external onlyPlayer {
        if (commitments[commitment]) revert DuplicateCommitment();
        commitments[commitment] = true;
        emit Deposited(commitment);
    }

    function spend(uint256 nullifier, uint256 secret) external onlyPlayer {
        if (!commitments[PoseidonT3.hash([nullifier, secret])]) revert UnknownCommitment();
        uint256 nullifierHash = PoseidonT3.hash([nullifier, uint256(0)]);
        if (nullifierHashes[nullifierHash]) revert AlreadySpent();
        nullifierHashes[nullifierHash] = true;
        ++spends;
        emit Spent(nullifierHash);
    }
}

contract NullifierVaultLevel is Level {
    function createInstance(address player) external override returns (address) {
        return address(new NullifierVault(player));
    }

    function validateInstance(address instance, address) external view override returns (bool) {
        return NullifierVault(instance).spends() > 0;
    }
}
