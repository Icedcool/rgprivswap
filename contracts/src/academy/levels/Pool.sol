// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Level} from "../Academy.sol";
import {MerkleTree} from "../MerkleTree.sol";

/// @notice Generated from circuits/src/withdraw.circom.
///         Public signals: root, nullifierHash, recipient, relayer, fee.
interface IWithdrawVerifier {
    function verifyProof(
        uint256[2] calldata a,
        uint256[2][2] calldata b,
        uint256[2] calldata c,
        uint256[5] calldata signals
    ) external view returns (bool);
}

/// @notice Level 5. One pool shared by the whole class: levels 2, 3 and 4 put together, holding real ETH.
/// @dev Every deposit is the same size, so a withdrawal could be paying out any of them.
///      The proof says "a leaf under this root is mine and this is its nullifier hash"
///      without saying which leaf.
contract Pool is MerkleTree {
    uint256 public constant DENOMINATION = 0.01 ether;

    IWithdrawVerifier public immutable verifier;
    mapping(uint256 => bool) public commitments;
    mapping(uint256 => bool) public nullifierHashes;
    /// @notice Wallets that have sent a withdrawal paying someone else. Public anyway: it is tx.from.
    mapping(address => bool) public withdrew;

    event Deposited(uint256 indexed commitment, uint256 index);
    event Withdrawn(address recipient, uint256 nullifierHash);

    error WrongAmount();
    error DuplicateCommitment();
    error UnknownRoot();
    error AlreadySpent();
    error InvalidProof();
    error TransferFailed();

    constructor(IWithdrawVerifier verifier_) {
        verifier = verifier_;
    }

    function deposit(uint256 commitment) external payable returns (uint256 index) {
        if (msg.value != DENOMINATION) revert WrongAmount();
        if (commitments[commitment]) revert DuplicateCommitment();
        commitments[commitment] = true;
        index = _insert(commitment);
        emit Deposited(commitment, index);
    }

    function withdraw(uint256[8] calldata proof, uint256 root_, uint256 nullifierHash, address payable recipient)
        external
    {
        if (!isKnownRoot(root_)) revert UnknownRoot();
        if (nullifierHashes[nullifierHash]) revert AlreadySpent();
        // The last two signals are the relayer and its fee, which stay zero until the next level.
        bool valid = verifier.verifyProof(
            [proof[0], proof[1]],
            [[proof[2], proof[3]], [proof[4], proof[5]]],
            [proof[6], proof[7]],
            [root_, nullifierHash, uint256(uint160(address(recipient))), 0, 0]
        );
        if (!valid) revert InvalidProof();

        nullifierHashes[nullifierHash] = true;
        if (recipient != msg.sender) withdrew[msg.sender] = true;
        emit Withdrawn(recipient, nullifierHash);

        (bool sent,) = recipient.call{value: DENOMINATION}("");
        if (!sent) revert TransferFailed();
    }
}

contract PoolLevel is Level {
    Pool public immutable pool;

    constructor(IWithdrawVerifier verifier) {
        pool = new Pool(verifier);
    }

    function createInstance(address) external view override returns (address) {
        return address(pool);
    }

    function validateInstance(address, address player) external view override returns (bool) {
        return pool.withdrew(player);
    }
}
