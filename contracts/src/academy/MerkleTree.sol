// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {PoseidonT3} from "../vendor/PoseidonT3.sol";

/// @title MerkleTree
/// @notice Append-only Poseidon Merkle tree that remembers its recent roots.
/// @dev An insert only touches one node per level: `filledSubtrees` caches the left sibling
///      waiting at each height, and every empty right sibling is a precomputed `zeros` value.
abstract contract MerkleTree {
    uint256 public constant DEPTH = 10;
    uint256 public constant ROOT_HISTORY = 30;

    uint256[DEPTH] public zeros;
    uint256[DEPTH] public filledSubtrees;
    uint256[ROOT_HISTORY] public roots;
    uint256 public currentRootIndex;
    uint256[] public leaves;

    event LeafInserted(uint256 indexed leaf, uint256 index, uint256 root);

    error TreeFull();

    constructor() {
        uint256 zero;
        for (uint256 i; i < DEPTH; ++i) {
            zeros[i] = zero;
            filledSubtrees[i] = zero;
            zero = PoseidonT3.hash([zero, zero]);
        }
        roots[0] = zero;
    }

    function root() public view returns (uint256) {
        return roots[currentRootIndex];
    }

    function leafCount() external view returns (uint256) {
        return leaves.length;
    }

    function getLeaves() external view returns (uint256[] memory) {
        return leaves;
    }

    /// @notice A proof may be built against any of the last ROOT_HISTORY roots, so it
    ///         stays valid while other people keep inserting.
    function isKnownRoot(uint256 candidate) public view returns (bool) {
        if (candidate == 0) return false;
        for (uint256 i; i < ROOT_HISTORY; ++i) {
            if (roots[i] == candidate) return true;
        }
        return false;
    }

    /// @notice Hash a leaf up to a root using its siblings. Bit i of `index` says whether
    ///         the node at height i is a right child.
    function computeRoot(uint256 leaf, uint256 index, uint256[] calldata siblings) public pure returns (uint256 node) {
        node = leaf;
        for (uint256 i; i < siblings.length; ++i) {
            node = (index >> i) & 1 == 0
                ? PoseidonT3.hash([node, siblings[i]])
                : PoseidonT3.hash([siblings[i], node]);
        }
    }

    function _insert(uint256 leaf) internal returns (uint256 index) {
        index = leaves.length;
        if (index == 1 << DEPTH) revert TreeFull();
        leaves.push(leaf);

        uint256 node = leaf;
        uint256 position = index;
        for (uint256 i; i < DEPTH; ++i) {
            if (position & 1 == 0) {
                filledSubtrees[i] = node;
                node = PoseidonT3.hash([node, zeros[i]]);
            } else {
                node = PoseidonT3.hash([filledSubtrees[i], node]);
            }
            position >>= 1;
        }

        currentRootIndex = (currentRootIndex + 1) % ROOT_HISTORY;
        roots[currentRootIndex] = node;
        emit LeafInserted(leaf, index, node);
    }
}
