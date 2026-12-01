pragma circom 2.1.6;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/bitify.circom";
include "merkle.circom";

// Level 7. Spend two notes, create two notes, and optionally pay some value out in public.
//   lock          = Poseidon(nullifier, secret)
//   commitment    = Poseidon(amount, lock)
//   nullifierHash = Poseidon(nullifier, 0)
// The one rule tying it together: value in = value out.
template Transfer(depth) {
    signal input root;
    signal input nullifierHashes[2];
    signal input commitments[2];
    signal input publicAmount;
    signal input recipient;

    signal input inAmount[2];
    signal input inNullifier[2];
    signal input inSecret[2];
    signal input inIndex[2];
    signal input inSiblings[2][depth];
    signal input outAmount[2];
    signal input outLock[2];

    component inLock[2];
    component inCommitment[2];
    component inSpent[2];
    component inTree[2];

    for (var n = 0; n < 2; n++) {
        inLock[n] = Poseidon(2);
        inLock[n].inputs[0] <== inNullifier[n];
        inLock[n].inputs[1] <== inSecret[n];

        inCommitment[n] = Poseidon(2);
        inCommitment[n].inputs[0] <== inAmount[n];
        inCommitment[n].inputs[1] <== inLock[n].out;

        inSpent[n] = Poseidon(2);
        inSpent[n].inputs[0] <== inNullifier[n];
        inSpent[n].inputs[1] <== 0;
        nullifierHashes[n] === inSpent[n].out;

        inTree[n] = MerkleRoot(depth);
        inTree[n].leaf <== inCommitment[n].out;
        inTree[n].index <== inIndex[n];
        for (var i = 0; i < depth; i++) {
            inTree[n].siblings[i] <== inSiblings[n][i];
        }
        // A note worth zero does not have to exist, which lets a transaction with one
        // real input fill the other slot with a dummy.
        (inTree[n].root - root) * inAmount[n] === 0;
    }

    component outCommitment[2];
    component outRange[2];

    for (var n = 0; n < 2; n++) {
        outCommitment[n] = Poseidon(2);
        outCommitment[n].inputs[0] <== outAmount[n];
        outCommitment[n].inputs[1] <== outLock[n];
        commitments[n] === outCommitment[n].out;

        // Without a range check an output could be "negative" (a huge field element)
        // and the sum below would still balance while minting value.
        outRange[n] = Num2Bits(96);
        outRange[n].in <== outAmount[n];
    }

    inAmount[0] + inAmount[1] === outAmount[0] + outAmount[1] + publicAmount;

    signal recipientSquare <== recipient * recipient;
}

component main {public [root, nullifierHashes, commitments, publicAmount, recipient]} = Transfer(10);
