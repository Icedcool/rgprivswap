// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import {Academy, Level} from "../src/academy/Academy.sol";
import {PoseidonT3} from "../src/vendor/PoseidonT3.sol";
import {PublicLedger, PublicLedgerLevel} from "../src/academy/levels/PublicLedger.sol";
import {CommitReveal, CommitRevealLevel} from "../src/academy/levels/CommitReveal.sol";
import {MerkleRegistry, MerkleRegistryLevel} from "../src/academy/levels/MerkleRegistry.sol";
import {NullifierVault, NullifierVaultLevel} from "../src/academy/levels/NullifierVault.sol";
import {ProofOfSecret, ProofOfSecretLevel, IPreimageVerifier} from "../src/academy/levels/ProofOfSecret.sol";
import {Pool, PoolLevel, IWithdrawVerifier} from "../src/academy/levels/Pool.sol";
import {RelayedPool, RelayedPoolLevel} from "../src/academy/levels/RelayedPool.sol";
import {NotePool, NotePoolLevel, ITransferVerifier} from "../src/academy/levels/NotePool.sol";
import {PreimageVerifier} from "../src/academy/verifiers/PreimageVerifier.sol";
import {WithdrawVerifier} from "../src/academy/verifiers/WithdrawVerifier.sol";
import {TransferVerifier} from "../src/academy/verifiers/TransferVerifier.sol";

/// @notice One walkthrough per level: unsolved instances are rejected, solved ones are recorded.
contract AcademyTest is Test {
    Academy academy;
    address player = makeAddr("player");

    /// @dev Real proofs for levels 4 to 7, written by circuits/scripts/build.mjs. Each test
    ///      replays the scenario its proofs were generated for.
    string proofs = vm.readFile("test/fixtures/proofs.json");
    address payable constant BEEF = payable(address(0xBEEF));

    function setUp() public {
        academy = new Academy();
        vm.deal(player, 1 ether);
    }

    function _proof(string memory key) internal view returns (uint256[8] memory proof) {
        uint256[] memory words = vm.parseJsonUintArray(proofs, string.concat(key, ".proof"));
        for (uint256 i; i < 8; ++i) {
            proof[i] = words[i];
        }
    }

    function _pair(string memory key) internal view returns (uint256[2] memory pair) {
        uint256[] memory words = vm.parseJsonUintArray(proofs, key);
        (pair[0], pair[1]) = (words[0], words[1]);
    }

    function _start(Level level) internal returns (address instance) {
        academy.registerLevel(level);
        vm.startPrank(player);
        instance = academy.createInstance(level);
        vm.expectRevert(Academy.NotSolved.selector);
        academy.submit(level);
    }

    function _finish(Level level) internal {
        academy.submit(level);
        vm.stopPrank();
        Academy.Attempt[] memory progress = academy.progress(player);
        assertEq(progress[progress.length - 1].completedAt, block.timestamp);
    }

    function test_PoseidonMatchesCircomlib() public pure {
        // Reference value for poseidon([1, 2]) from circomlib, which the browser must also produce.
        assertEq(
            PoseidonT3.hash([uint256(1), uint256(2)]),
            7853200120776062878684798364095072458815029376092732009249414926327459813530
        );
    }

    function test_OnlyRegisteredLevels() public {
        Level stray = new PublicLedgerLevel();
        vm.expectRevert(Academy.UnknownLevel.selector);
        academy.createInstance(stray);
    }

    function test_Level0_PublicLedger() public {
        Level level = new PublicLedgerLevel();
        PublicLedger ledger = PublicLedger(_start(level));
        ledger.post("hello, public chain");
        _finish(level);
    }

    function test_Level1_CommitReveal() public {
        Level level = new CommitRevealLevel();
        CommitReveal instance = CommitReveal(_start(level));
        instance.commit(PoseidonT3.hash([uint256(42), uint256(777)]));

        vm.expectRevert(CommitReveal.WrongOpening.selector);
        instance.open(43, 777);
        instance.open(42, 777);
        _finish(level);
    }

    function test_Level2_MerkleRegistry() public {
        MerkleRegistryLevel level = new MerkleRegistryLevel();
        MerkleRegistry registry = level.registry();

        // Someone else is already in the tree, so the player's leaf sits at index 1.
        registry.insert(111);
        assertEq(_start(level), address(registry));
        uint256 index = registry.insert(222);

        uint256[] memory siblings = new uint256[](registry.DEPTH());
        siblings[0] = 111;
        for (uint256 i = 1; i < siblings.length; ++i) {
            siblings[i] = registry.zeros(i);
        }

        // A proof stays valid after later inserts because recent roots are remembered.
        vm.stopPrank();
        registry.insert(333);
        vm.startPrank(player);

        vm.expectRevert(MerkleRegistry.UnknownRoot.selector);
        registry.proveMembership(222, 0, siblings);
        registry.proveMembership(222, index, siblings);
        _finish(level);
    }

    function test_Level3_NullifierVault() public {
        Level level = new NullifierVaultLevel();
        NullifierVault vault = NullifierVault(_start(level));
        (uint256 nullifier, uint256 secret) = (1234, 5678);
        vault.deposit(PoseidonT3.hash([nullifier, secret]));

        vm.expectRevert(NullifierVault.UnknownCommitment.selector);
        vault.spend(nullifier, secret + 1);
        vault.spend(nullifier, secret);
        vm.expectRevert(NullifierVault.AlreadySpent.selector);
        vault.spend(nullifier, secret);
        _finish(level);
    }

    function test_Level4_ProofOfSecret() public {
        Level level = new ProofOfSecretLevel(IPreimageVerifier(address(new PreimageVerifier())));
        ProofOfSecret instance = ProofOfSecret(_start(level));
        instance.commit(vm.parseJsonUint(proofs, ".preimage.commitment"));

        // Swap point A for another point on the curve: well formed, but no longer a proof.
        uint256[8] memory proof = _proof(".preimage");
        (proof[0], proof[1]) = (1, 2);
        vm.expectRevert(ProofOfSecret.InvalidProof.selector);
        instance.prove(proof);
        instance.prove(_proof(".preimage"));
        _finish(level);
    }

    function test_Level4_ProofIsBoundToItsCommitment() public {
        Level level = new ProofOfSecretLevel(IPreimageVerifier(address(new PreimageVerifier())));
        ProofOfSecret instance = ProofOfSecret(_start(level));
        instance.commit(PoseidonT3.hash([uint256(43), uint256(777)]));
        vm.expectRevert(ProofOfSecret.InvalidProof.selector);
        instance.prove(_proof(".preimage"));
    }

    function test_Level5_Pool() public {
        PoolLevel level = new PoolLevel(IWithdrawVerifier(address(new WithdrawVerifier())));
        Pool pool = level.pool();
        uint256 root = vm.parseJsonUint(proofs, ".pool.root");
        uint256 nullifierHash = vm.parseJsonUint(proofs, ".pool.nullifierHash");

        // Someone else deposits first, so the player's note is leaf 1.
        pool.deposit{value: 0.01 ether}(111);
        assertEq(_start(level), address(pool));
        vm.expectRevert(Pool.WrongAmount.selector);
        pool.deposit{value: 0.02 ether}(222);
        pool.deposit{value: 0.01 ether}(vm.parseJsonUint(proofs, ".pool.commitment"));
        assertEq(pool.root(), root);

        // The proof names its recipient, so it cannot be redirected.
        vm.expectRevert(Pool.InvalidProof.selector);
        pool.withdraw(_proof(".pool"), root, nullifierHash, payable(player));
        pool.withdraw(_proof(".pool"), root, nullifierHash, BEEF);
        assertEq(BEEF.balance, 0.01 ether);

        vm.expectRevert(Pool.AlreadySpent.selector);
        pool.withdraw(_proof(".pool"), root, nullifierHash, BEEF);
        _finish(level);
    }

    function test_Level6_RelayedPool() public {
        RelayedPoolLevel level = new RelayedPoolLevel(IWithdrawVerifier(address(new WithdrawVerifier())));
        RelayedPool pool = level.pool();
        uint256 root = vm.parseJsonUint(proofs, ".relayed.root");
        uint256 nullifierHash = vm.parseJsonUint(proofs, ".relayed.nullifierHash");
        uint256 fee = vm.parseJsonUint(proofs, ".relayed.fee");
        (address payable fresh, uint256 freshKey) = (payable(vm.addr(0xA11CE)), 0xA11CE);
        address payable relayer = payable(address(0xFEE));

        pool.deposit{value: 0.01 ether}(111);
        _start(level);
        pool.deposit{value: 0.01 ether}(vm.parseJsonUint(proofs, ".relayed.commitment"));

        (uint8 v, bytes32 r, bytes32 s) = vm.sign(
            freshKey,
            keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", keccak256(abi.encode(pool, player))))
        );
        bytes memory signature = abi.encodePacked(r, s, v);
        vm.expectRevert(RelayedPool.NotWithdrawnTo.selector);
        pool.claim(fresh, signature);

        // The relayer cannot raise its own fee, and the fresh address never needs gas.
        vm.stopPrank();
        vm.startPrank(relayer);
        vm.expectRevert(RelayedPool.InvalidProof.selector);
        pool.withdraw(_proof(".relayed"), root, nullifierHash, fresh, relayer, fee * 2);
        pool.withdraw(_proof(".relayed"), root, nullifierHash, fresh, relayer, fee);
        assertEq(fresh.balance, 0.01 ether - fee);
        assertEq(relayer.balance, fee);

        // Someone else cannot use the player's recipient to pass.
        vm.expectRevert(RelayedPool.NotRelayed.selector);
        pool.claim(fresh, signature);
        vm.stopPrank();
        vm.prank(makeAddr("classmate"));
        vm.expectRevert(RelayedPool.WrongSigner.selector);
        pool.claim(fresh, signature);

        vm.startPrank(player);
        pool.claim(fresh, signature);
        _finish(level);
    }

    function test_Level7_NotePool() public {
        NotePoolLevel level = new NotePoolLevel(ITransferVerifier(address(new TransferVerifier())));
        NotePool pool = level.pool();
        _start(level);
        pool.deposit{value: 0.003 ether}(vm.parseJsonUint(proofs, ".notes.lock"));

        // 0.003 in, 0.001 and 0.002 out. Nothing in the call says so.
        uint256 root = vm.parseJsonUint(proofs, ".notes.transfer.root");
        assertEq(pool.root(), root);
        uint256[2] memory spent = _pair(".notes.transfer.nullifierHashes");
        uint256[2] memory created = _pair(".notes.transfer.commitments");
        vm.expectRevert(NotePool.InvalidProof.selector);
        pool.transact(_proof(".notes.transfer"), root, spent, created, 1, BEEF);
        pool.transact(_proof(".notes.transfer"), root, spent, created, 0, payable(address(0)));
        vm.expectRevert(NotePool.AlreadySpent.selector);
        pool.transact(_proof(".notes.transfer"), root, spent, created, 0, payable(address(0)));
        assertEq(pool.leafCount(), 3);
        assertEq(address(pool).balance, 0.003 ether);

        // Both new notes are joined and paid out.
        root = vm.parseJsonUint(proofs, ".notes.cashOut.root");
        assertEq(pool.root(), root);
        pool.transact(
            _proof(".notes.cashOut"),
            root,
            _pair(".notes.cashOut.nullifierHashes"),
            _pair(".notes.cashOut.commitments"),
            0.003 ether,
            BEEF
        );
        assertEq(BEEF.balance, 0.003 ether);
        _finish(level);
    }
}
