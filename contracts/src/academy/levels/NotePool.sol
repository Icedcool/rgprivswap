// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Level} from "../Academy.sol";
import {MerkleTree} from "../MerkleTree.sol";
import {PoseidonT3} from "../../vendor/PoseidonT3.sol";

/// @notice Generated from circuits/src/transfer.circom.
///         Public signals: root, nullifierHashes[2], commitments[2], publicAmount, recipient.
interface ITransferVerifier {
    function verifyProof(
        uint256[2] calldata a,
        uint256[2][2] calldata b,
        uint256[2] calldata c,
        uint256[7] calldata signals
    ) external view returns (bool);
}

/// @notice Level 7. Notes carry an amount, and one transaction spends two and creates two.
/// @dev lock       = Poseidon(nullifier, secret)   what a payer needs from you
///      commitment = Poseidon(amount, lock)        the leaf
///      The proof shows: both inputs are in the tree (or are worth zero), the nullifier hashes
///      are theirs, and inputs = outputs + publicAmount. No amount appears unless it leaves the pool.
contract NotePool is MerkleTree {
    ITransferVerifier public immutable verifier;
    mapping(uint256 => bool) public nullifierHashes;
    /// @notice Fully private transactions sent by each wallet. Public anyway: it is tx.from.
    mapping(address => uint256) public transfers;

    event Deposited(uint256 indexed commitment, uint256 amount, uint256 index);
    event Transacted(uint256[2] nullifierHashes, uint256[2] commitments, uint256 publicAmount, address recipient);

    error NothingDeposited();
    error UnknownRoot();
    error AlreadySpent();
    error InvalidProof();
    error TransferFailed();

    constructor(ITransferVerifier verifier_) {
        verifier = verifier_;
    }

    /// @notice Money entering the pool is visible, so the contract can build the commitment itself.
    function deposit(uint256 lock) external payable returns (uint256 index) {
        if (msg.value == 0) revert NothingDeposited();
        uint256 commitment = PoseidonT3.hash([msg.value, lock]);
        index = _insert(commitment);
        emit Deposited(commitment, msg.value, index);
    }

    function transact(
        uint256[8] calldata proof,
        uint256 root_,
        uint256[2] calldata nullifierHashes_,
        uint256[2] calldata commitments,
        uint256 publicAmount,
        address payable recipient
    ) external {
        if (!isKnownRoot(root_)) revert UnknownRoot();
        bool valid = verifier.verifyProof(
            [proof[0], proof[1]],
            [[proof[2], proof[3]], [proof[4], proof[5]]],
            [proof[6], proof[7]],
            [
                root_,
                nullifierHashes_[0],
                nullifierHashes_[1],
                commitments[0],
                commitments[1],
                publicAmount,
                uint256(uint160(address(recipient)))
            ]
        );
        if (!valid) revert InvalidProof();

        for (uint256 i; i < 2; ++i) {
            if (nullifierHashes[nullifierHashes_[i]]) revert AlreadySpent();
            nullifierHashes[nullifierHashes_[i]] = true;
            _insert(commitments[i]);
        }
        emit Transacted(nullifierHashes_, commitments, publicAmount, recipient);

        if (publicAmount == 0) {
            ++transfers[msg.sender];
        } else {
            (bool sent,) = recipient.call{value: publicAmount}("");
            if (!sent) revert TransferFailed();
        }
    }
}

contract NotePoolLevel is Level {
    NotePool public immutable pool;

    constructor(ITransferVerifier verifier) {
        pool = new NotePool(verifier);
    }

    function createInstance(address) external view override returns (address) {
        return address(pool);
    }

    function validateInstance(address, address player) external view override returns (bool) {
        return pool.transfers(player) > 0;
    }
}
