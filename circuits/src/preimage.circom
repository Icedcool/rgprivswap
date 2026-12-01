pragma circom 2.1.6;

include "circomlib/circuits/poseidon.circom";

// Level 4. "I know a secret and a salt whose Poseidon hash is this commitment."
// Signals are private unless `main` lists them as public.
template Preimage() {
    signal input commitment;
    signal input secret;
    signal input salt;

    component hasher = Poseidon(2);
    hasher.inputs[0] <== secret;
    hasher.inputs[1] <== salt;
    commitment === hasher.out;
}

component main {public [commitment]} = Preimage();
