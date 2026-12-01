pragma circom 2.1.6;

include "circomlib/circuits/poseidon.circom";

// Hashes a leaf up to a root, exactly as MerkleTree.computeRoot does on chain.
// Bit i of `index` says whether the node at height i is a right child.
template MerkleRoot(depth) {
    signal input leaf;
    signal input index;
    signal input siblings[depth];
    signal output root;

    signal bits[depth];
    signal nodes[depth + 1];
    signal left[depth];
    component hashers[depth];

    nodes[0] <== leaf;
    var sum = 0;
    for (var i = 0; i < depth; i++) {
        bits[i] <-- (index >> i) & 1;
        bits[i] * (bits[i] - 1) === 0;
        sum += bits[i] * (1 << i);

        // bit = 0: hash(node, sibling). bit = 1: hash(sibling, node).
        left[i] <== nodes[i] + bits[i] * (siblings[i] - nodes[i]);
        hashers[i] = Poseidon(2);
        hashers[i].inputs[0] <== left[i];
        hashers[i].inputs[1] <== nodes[i] + siblings[i] - left[i];
        nodes[i + 1] <== hashers[i].out;
    }
    index === sum;
    root <== nodes[depth];
}
