pragma circom 2.1.6;

include "circomlib/circuits/poseidon.circom";
include "merkle.circom";

// Levels 5 and 6. "Some leaf under this root is a note I can open, and this is its nullifier hash."
// The leaf, its position and both secrets stay private.
template Withdraw(depth) {
    signal input root;
    signal input nullifierHash;
    signal input recipient;
    signal input relayer;
    signal input fee;

    signal input nullifier;
    signal input secret;
    signal input index;
    signal input siblings[depth];

    component commitment = Poseidon(2);
    commitment.inputs[0] <== nullifier;
    commitment.inputs[1] <== secret;

    component spent = Poseidon(2);
    spent.inputs[0] <== nullifier;
    spent.inputs[1] <== 0;
    nullifierHash === spent.out;

    component tree = MerkleRoot(depth);
    tree.leaf <== commitment.out;
    tree.index <== index;
    for (var i = 0; i < depth; i++) {
        tree.siblings[i] <== siblings[i];
    }
    root === tree.root;

    // Nothing above depends on these three. Constraining them ties the proof to one
    // payout, so it cannot be copied from the mempool and pointed somewhere else.
    signal recipientSquare <== recipient * recipient;
    signal relayerSquare <== relayer * relayer;
    signal feeSquare <== fee * fee;
}

component main {public [root, nullifierHash, recipient, relayer, fee]} = Withdraw(10);
