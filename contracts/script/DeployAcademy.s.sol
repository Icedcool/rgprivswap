// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import {Academy, Level} from "../src/academy/Academy.sol";
import {PublicLedgerLevel} from "../src/academy/levels/PublicLedger.sol";
import {CommitRevealLevel} from "../src/academy/levels/CommitReveal.sol";
import {MerkleRegistryLevel} from "../src/academy/levels/MerkleRegistry.sol";
import {NullifierVaultLevel} from "../src/academy/levels/NullifierVault.sol";
import {ProofOfSecretLevel, IPreimageVerifier} from "../src/academy/levels/ProofOfSecret.sol";
import {PoolLevel, IWithdrawVerifier} from "../src/academy/levels/Pool.sol";
import {RelayedPoolLevel} from "../src/academy/levels/RelayedPool.sol";
import {NotePoolLevel, ITransferVerifier} from "../src/academy/levels/NotePool.sol";
import {PreimageVerifier} from "../src/academy/verifiers/PreimageVerifier.sol";
import {WithdrawVerifier} from "../src/academy/verifiers/WithdrawVerifier.sol";
import {TransferVerifier} from "../src/academy/verifiers/TransferVerifier.sol";

/// @notice Registers levels and writes their addresses where the frontend reads them.
abstract contract AcademyScript is Script {
    string constant OUTPUT = "../frontend/src/lib/academy/deployments.json";

    Academy academy;
    string levelsJson;

    function _register(string memory slug, Level level) internal {
        academy.registerLevel(level);
        _record(slug, address(level));
    }

    function _record(string memory slug, address level) internal {
        levelsJson = vm.serializeAddress("levels", slug, level);
    }

    /// @dev Levels 4 to 7. Both pools check the same withdrawal circuit, so they share a verifier.
    function _registerProofLevels() internal {
        IWithdrawVerifier withdrawVerifier = IWithdrawVerifier(address(new WithdrawVerifier()));
        _register("first-proof", new ProofOfSecretLevel(IPreimageVerifier(address(new PreimageVerifier()))));
        _register("pool", new PoolLevel(withdrawVerifier));
        _register("relayers", new RelayedPoolLevel(withdrawVerifier));
        _register("notes", new NotePoolLevel(ITransferVerifier(address(new TransferVerifier()))));
    }

    function _write() internal {
        string memory json = "deployment";
        vm.serializeUint(json, "chainId", block.chainid);
        vm.serializeAddress(json, "academy", address(academy));
        vm.writeJson(vm.serializeString(json, "levels", levelsJson), OUTPUT);
    }
}

/// @notice Deploys a new Academy with every level. Progress recorded by an earlier Academy is not carried over.
/// forge script script/DeployAcademy.s.sol:DeployAcademy --rpc-url sepolia --broadcast
contract DeployAcademy is AcademyScript {
    function run() external {
        vm.startBroadcast(vm.envUint("PRIVATE_KEY"));
        academy = new Academy();
        _register("public-ledger", new PublicLedgerLevel());
        _register("commit-reveal", new CommitRevealLevel());
        _register("merkle-registry", new MerkleRegistryLevel());
        _register("nullifier-vault", new NullifierVaultLevel());
        _registerProofLevels();
        vm.stopBroadcast();
        _write();
    }
}

/// @notice Adds levels 4 to 7 to the Academy that is already deployed, keeping everyone's progress.
///         Must be run by the Academy's owner.
/// forge script script/DeployAcademy.s.sol:AddProofLevels --rpc-url sepolia --broadcast
contract AddProofLevels is AcademyScript {
    function run() external {
        string memory existing = vm.readFile(OUTPUT);
        academy = Academy(vm.parseJsonAddress(existing, ".academy"));
        string[] memory slugs = vm.parseJsonKeys(existing, ".levels");
        for (uint256 i; i < slugs.length; ++i) {
            _record(slugs[i], vm.parseJsonAddress(existing, string.concat(".levels.", slugs[i])));
        }

        vm.startBroadcast(vm.envUint("PRIVATE_KEY"));
        _registerProofLevels();
        vm.stopBroadcast();
        _write();
    }
}
