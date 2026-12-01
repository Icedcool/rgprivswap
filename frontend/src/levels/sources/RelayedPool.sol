// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import {Level} from "../Academy.sol";
import {MerkleTree} from "../MerkleTree.sol";
import {IWithdrawVerifier} from "./Pool.sol";

/// @notice Level 6. The pool from level 5, with withdrawals anyone can submit for a fee.
/// @dev The recipient, the relayer and the fee are public signals of the proof, so whoever
///      submits it cannot change where the money goes or how much they keep.
contract RelayedPool is MerkleTree {
    uint256 public constant DENOMINATION = 0.01 ether;

    IWithdrawVerifier public immutable verifier;
    mapping(uint256 => bool) public commitments;
    mapping(uint256 => bool) public nullifierHashes;
    /// @notice Who submitted the withdrawal that paid each recipient.
    mapping(address recipient => address) public submitter;
    mapping(address => bool) public completed;

    event Deposited(uint256 indexed commitment, uint256 index);
    event Withdrawn(address recipient, uint256 nullifierHash, address indexed relayer, uint256 fee);
    event Claimed(address indexed player, address recipient);

    error WrongAmount();
    error DuplicateCommitment();
    error UnknownRoot();
    error AlreadySpent();
    error FeeTooHigh();
    error InvalidProof();
    error TransferFailed();
    error NotWithdrawnTo();
    error NotRelayed();
    error WrongSigner();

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

    function withdraw(
        uint256[8] calldata proof,
        uint256 root_,
        uint256 nullifierHash,
        address payable recipient,
        address payable relayer,
        uint256 fee
    ) external {
        if (!isKnownRoot(root_)) revert UnknownRoot();
        if (nullifierHashes[nullifierHash]) revert AlreadySpent();
        if (fee > DENOMINATION) revert FeeTooHigh();
        bool valid = verifier.verifyProof(
            [proof[0], proof[1]],
            [[proof[2], proof[3]], [proof[4], proof[5]]],
            [proof[6], proof[7]],
            [root_, nullifierHash, uint256(uint160(address(recipient))), uint256(uint160(address(relayer))), fee]
        );
        if (!valid) revert InvalidProof();

        nullifierHashes[nullifierHash] = true;
        submitter[recipient] = msg.sender;
        emit Withdrawn(recipient, nullifierHash, relayer, fee);

        (bool sent,) = recipient.call{value: DENOMINATION - fee}("");
        if (!sent) revert TransferFailed();
        if (fee > 0) {
            (sent,) = relayer.call{value: fee}("");
            if (!sent) revert TransferFailed();
        }
    }

    /// @notice Grading only. Nothing on chain connects you to your withdrawal, so the Academy
    ///         cannot see that you made one. Here the recipient signs a statement naming you,
    ///         which publishes the link on purpose. Never do this with a real pool.
    function claim(address recipient, bytes calldata signature) external {
        address relayedBy = submitter[recipient];
        if (relayedBy == address(0)) revert NotWithdrawnTo();
        if (relayedBy == msg.sender) revert NotRelayed();
        bytes32 statement = MessageHashUtils.toEthSignedMessageHash(keccak256(abi.encode(address(this), msg.sender)));
        if (ECDSA.recover(statement, signature) != recipient) revert WrongSigner();
        completed[msg.sender] = true;
        emit Claimed(msg.sender, recipient);
    }
}

contract RelayedPoolLevel is Level {
    RelayedPool public immutable pool;

    constructor(IWithdrawVerifier verifier) {
        pool = new RelayedPool(verifier);
    }

    function createInstance(address) external view override returns (address) {
        return address(pool);
    }

    function validateInstance(address, address player) external view override returns (bool) {
        return pool.completed(player);
    }
}
