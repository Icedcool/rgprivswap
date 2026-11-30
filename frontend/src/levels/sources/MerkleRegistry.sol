// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Level} from "../Academy.sol";
import {MerkleTree} from "../MerkleTree.sol";

/// @notice Level 2. One tree shared by the whole class. Add a leaf, then prove it is in there.
contract MerkleRegistry is MerkleTree {
    mapping(uint256 leaf => address) public insertedBy;
    mapping(address => bool) public proven;

    event MembershipProven(address indexed prover, uint256 leaf, uint256 root);

    error ZeroLeaf();
    error DuplicateLeaf();
    error NotYourLeaf();
    error WrongPathLength();
    error UnknownRoot();

    function insert(uint256 leaf) external returns (uint256 index) {
        if (leaf == 0) revert ZeroLeaf();
        if (insertedBy[leaf] != address(0)) revert DuplicateLeaf();
        insertedBy[leaf] = msg.sender;
        index = _insert(leaf);
    }

    function proveMembership(uint256 leaf, uint256 index, uint256[] calldata siblings) external {
        if (insertedBy[leaf] != msg.sender) revert NotYourLeaf();
        if (siblings.length != DEPTH) revert WrongPathLength();
        uint256 computed = computeRoot(leaf, index, siblings);
        if (!isKnownRoot(computed)) revert UnknownRoot();
        proven[msg.sender] = true;
        emit MembershipProven(msg.sender, leaf, computed);
    }
}

contract MerkleRegistryLevel is Level {
    MerkleRegistry public immutable registry = new MerkleRegistry();

    function createInstance(address) external view override returns (address) {
        return address(registry);
    }

    function validateInstance(address, address player) external view override returns (bool) {
        return registry.proven(player);
    }
}
