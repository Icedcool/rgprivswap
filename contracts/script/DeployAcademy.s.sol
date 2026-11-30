// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import {Academy, Level} from "../src/academy/Academy.sol";
import {PublicLedgerLevel} from "../src/academy/levels/PublicLedger.sol";
import {CommitRevealLevel} from "../src/academy/levels/CommitReveal.sol";
import {MerkleRegistryLevel} from "../src/academy/levels/MerkleRegistry.sol";
import {NullifierVaultLevel} from "../src/academy/levels/NullifierVault.sol";

/// @notice Deploys the Academy and its levels, then writes their addresses where the frontend reads them.
/// forge script script/DeployAcademy.s.sol --rpc-url sepolia --broadcast
contract DeployAcademy is Script {
    string constant OUTPUT = "../frontend/src/lib/academy/deployments.json";

    Academy academy;
    string levelsJson;

    function run() external {
        vm.startBroadcast(vm.envUint("PRIVATE_KEY"));
        academy = new Academy();
        _register("public-ledger", new PublicLedgerLevel());
        _register("commit-reveal", new CommitRevealLevel());
        _register("merkle-registry", new MerkleRegistryLevel());
        _register("nullifier-vault", new NullifierVaultLevel());
        vm.stopBroadcast();

        string memory json = "deployment";
        vm.serializeUint(json, "chainId", block.chainid);
        vm.serializeAddress(json, "academy", address(academy));
        vm.writeJson(vm.serializeString(json, "levels", levelsJson), OUTPUT);
    }

    function _register(string memory slug, Level level) internal {
        academy.registerLevel(level);
        levelsJson = vm.serializeAddress("levels", slug, address(level));
    }
}
