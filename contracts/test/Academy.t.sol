// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import {Academy, Level} from "../src/academy/Academy.sol";
import {PoseidonT3} from "../src/vendor/PoseidonT3.sol";
import {PublicLedger, PublicLedgerLevel} from "../src/academy/levels/PublicLedger.sol";
import {CommitReveal, CommitRevealLevel} from "../src/academy/levels/CommitReveal.sol";
import {MerkleRegistry, MerkleRegistryLevel} from "../src/academy/levels/MerkleRegistry.sol";
import {NullifierVault, NullifierVaultLevel} from "../src/academy/levels/NullifierVault.sol";

/// @notice One walkthrough per level: unsolved instances are rejected, solved ones are recorded.
contract AcademyTest is Test {
    Academy academy;
    address player = makeAddr("player");

    function setUp() public {
        academy = new Academy();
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
}
