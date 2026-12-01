// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Level} from "../Academy.sol";

/// @notice Generated from circuits/src/preimage.circom. Checks a Groth16 proof against its public signals.
interface IPreimageVerifier {
    function verifyProof(
        uint256[2] calldata a,
        uint256[2][2] calldata b,
        uint256[2] calldata c,
        uint256[1] calldata signals
    ) external view returns (bool);
}

/// @notice Level 4. Level 1 again, except the opening never reaches the chain.
/// @dev The circuit's statement is "I know secret and salt with Poseidon(secret, salt) == commitment".
///      The commitment is the only public signal. The proof is 8 field elements: points A, B and C.
contract ProofOfSecret {
    address public immutable player;
    IPreimageVerifier public immutable verifier;
    uint256 public commitment;
    bool public proven;

    event Committed(uint256 commitment);
    event Proven(uint256 commitment);

    error NotPlayer();
    error AlreadyCommitted();
    error NothingCommitted();
    error InvalidProof();

    modifier onlyPlayer() {
        if (msg.sender != player) revert NotPlayer();
        _;
    }

    constructor(address player_, IPreimageVerifier verifier_) {
        player = player_;
        verifier = verifier_;
    }

    function commit(uint256 commitment_) external onlyPlayer {
        if (commitment != 0) revert AlreadyCommitted();
        commitment = commitment_;
        emit Committed(commitment_);
    }

    function prove(uint256[8] calldata proof) external onlyPlayer {
        if (commitment == 0) revert NothingCommitted();
        bool valid = verifier.verifyProof(
            [proof[0], proof[1]], [[proof[2], proof[3]], [proof[4], proof[5]]], [proof[6], proof[7]], [commitment]
        );
        if (!valid) revert InvalidProof();
        proven = true;
        emit Proven(commitment);
    }
}

contract ProofOfSecretLevel is Level {
    IPreimageVerifier public immutable verifier;

    constructor(IPreimageVerifier verifier_) {
        verifier = verifier_;
    }

    function createInstance(address player) external override returns (address) {
        return address(new ProofOfSecret(player, verifier));
    }

    function validateInstance(address instance, address) external view override returns (bool) {
        return ProofOfSecret(instance).proven();
    }
}
