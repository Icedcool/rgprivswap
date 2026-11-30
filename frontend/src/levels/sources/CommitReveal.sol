// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Level} from "../Academy.sol";
import {PoseidonT3} from "../../vendor/PoseidonT3.sol";

/// @notice Level 1. Publish a commitment now, open it later.
/// @dev commitment = Poseidon(value, salt). The salt hides the value; the hash binds you to it.
contract CommitReveal {
    address public immutable player;
    uint256 public commitment;
    uint256 public openedValue;
    bool public opened;

    event Committed(uint256 commitment);
    event Opened(uint256 value, uint256 salt);

    error NotPlayer();
    error AlreadyCommitted();
    error NothingCommitted();
    error WrongOpening();

    modifier onlyPlayer() {
        if (msg.sender != player) revert NotPlayer();
        _;
    }

    constructor(address player_) {
        player = player_;
    }

    function commit(uint256 commitment_) external onlyPlayer {
        if (commitment != 0) revert AlreadyCommitted();
        commitment = commitment_;
        emit Committed(commitment_);
    }

    function open(uint256 value, uint256 salt) external onlyPlayer {
        if (commitment == 0) revert NothingCommitted();
        if (PoseidonT3.hash([value, salt]) != commitment) revert WrongOpening();
        opened = true;
        openedValue = value;
        emit Opened(value, salt);
    }
}

contract CommitRevealLevel is Level {
    function createInstance(address player) external override returns (address) {
        return address(new CommitReveal(player));
    }

    function validateInstance(address instance, address) external view override returns (bool) {
        return CommitReveal(instance).opened();
    }
}
