// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Level} from "../Academy.sol";

/// @notice Level 0. An ordinary contract: everything sent to it is public forever.
contract PublicLedger {
    address public immutable player;
    string public memo;
    uint256 public received;

    event MemoPosted(address indexed from, string memo, uint256 value);

    error NotPlayer();
    error EmptyMemo();

    constructor(address player_) {
        player = player_;
    }

    function post(string calldata memo_) external payable {
        if (msg.sender != player) revert NotPlayer();
        if (bytes(memo_).length == 0) revert EmptyMemo();
        memo = memo_;
        received += msg.value;
        emit MemoPosted(msg.sender, memo_, msg.value);
    }
}

contract PublicLedgerLevel is Level {
    function createInstance(address player) external override returns (address) {
        return address(new PublicLedger(player));
    }

    function validateInstance(address instance, address) external view override returns (bool) {
        return bytes(PublicLedger(instance).memo()).length > 0;
    }
}
