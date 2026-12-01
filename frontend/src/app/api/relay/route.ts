import { NextResponse } from "next/server";
import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  http,
  isAddress,
  parseAbi,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";
import { levelAddress } from "@/lib/academy/chain";

export const dynamic = "force-dynamic";

/**
 * The relayer for level 6: a funded key that submits withdrawals for addresses with no ETH
 * and is paid back out of the withdrawal. It never learns whose deposit it is paying out.
 * It only needs to check that the fee covers the gas and that the call will succeed.
 */
const abi = parseAbi([
  "function pool() view returns (address)",
  "function withdraw(uint256[8] proof, uint256 root_, uint256 nullifierHash, address recipient, address relayer, uint256 fee)",
  "error UnknownRoot()",
  "error AlreadySpent()",
  "error FeeTooHigh()",
  "error InvalidProof()",
  "error TransferFailed()",
]);

/** Upper bound on the gas a withdrawal uses. The fee is priced on this. */
const GAS = 500_000n;

function relayer() {
  const key = process.env.RELAYER_PRIVATE_KEY;
  const factory = levelAddress("relayers");
  if (!key || !factory) return null;
  const account = privateKeyToAccount((key.startsWith("0x") ? key : `0x${key}`) as Hex);
  const transport = http(process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com");
  return {
    account,
    factory,
    reader: createPublicClient({ chain: sepolia, transport }),
    wallet: createWalletClient({ account, chain: sepolia, transport }),
  };
}

const unavailable = () => NextResponse.json({ error: "No relayer is configured on this server." }, { status: 503 });
const refuse = (error: string) => NextResponse.json({ error }, { status: 400 });

/** The relayer's address and the fee it asks for right now, with headroom for the gas price moving. */
export async function GET() {
  const service = relayer();
  if (!service) return unavailable();
  const cost = (await service.reader.getGasPrice()) * GAS;
  return NextResponse.json({ relayer: service.account.address, fee: ((cost * 3n) / 2n).toString() });
}

export async function POST(request: Request) {
  const service = relayer();
  if (!service) return unavailable();
  const { account, factory, reader, wallet } = service;

  let proof: bigint[], root: bigint, nullifierHash: bigint, fee: bigint, recipient: string;
  try {
    const body = await request.json();
    proof = (body.proof as string[]).map(BigInt);
    [root, nullifierHash, fee] = [BigInt(body.root), BigInt(body.nullifierHash), BigInt(body.fee)];
    recipient = body.recipient;
    if (proof.length !== 8 || !isAddress(recipient)) throw new Error();
  } catch {
    return refuse("Expected { proof: 8 numbers, root, nullifierHash, recipient, fee }.");
  }

  if (fee < (await reader.getGasPrice()) * GAS) return refuse("The fee no longer covers the gas. Ask for a new quote.");

  try {
    const pool = await reader.readContract({ address: factory, abi, functionName: "pool" });
    // A dry run first, so the relayer never pays for a withdrawal that would revert.
    const { request: call } = await reader.simulateContract({
      account,
      address: pool,
      abi,
      functionName: "withdraw",
      args: [proof as never, root, nullifierHash, recipient, account.address, fee],
    });
    return NextResponse.json({ hash: await wallet.writeContract(call) });
  } catch (error) {
    const revert = error instanceof BaseError && error.walk((cause) => cause instanceof ContractFunctionRevertedError);
    const name = revert instanceof ContractFunctionRevertedError ? revert.data?.errorName : undefined;
    return refuse(name ? `The pool would reject this withdrawal: ${name}()` : "The relayer could not send this withdrawal.");
  }
}
