import {
  encodeFunctionData,
  getAbiItem,
  toFunctionSelector,
  toFunctionSignature,
  type Abi,
  type AbiFunction,
  type Address,
  type Hex,
} from "viem";

export interface CalldataWord {
  hex: string;
  /** Index of the argument this word belongs to. */
  arg: number;
  label: string;
}

export interface Dissection {
  data: Hex;
  signature: string;
  selector: Hex;
  inputs: { name: string; type: string }[];
  words: CalldataWord[];
}

const isDynamic = (type: string) => type === "string" || type === "bytes" || type.endsWith("[]");

/**
 * Split ABI-encoded calldata into its 4-byte selector and 32-byte words, and say
 * what each word is. Static arguments sit in the head. Dynamic ones put an
 * offset in the head and their length and contents in the tail.
 */
export function dissect(abi: Abi, functionName: string, args: readonly unknown[] = []): Dissection {
  const item = getAbiItem({ abi, name: functionName, args } as never) as AbiFunction;
  const data = encodeFunctionData({ abi, functionName, args } as never);
  const body = data.slice(10);
  const hexWords = body.match(/.{64}/g) ?? [];
  const inputs = item.inputs.map((input, i) => ({ name: input.name || `arg${i}`, type: input.type }));

  // A fixed-size array such as uint256[8] is static: its elements sit in the head, one word each.
  const head = inputs.flatMap((input, arg) => {
    const length = isDynamic(input.type) ? 1 : Number(/\[(\d+)\]$/.exec(input.type)?.[1] ?? 1);
    return Array.from({ length }, (_, element) => ({
      arg,
      label: isDynamic(input.type) ? `${input.name} offset` : length > 1 ? `${input.name}[${element}]` : input.name,
    }));
  });

  const tails = head
    .map(({ arg }, position) => ({
      arg,
      start: isDynamic(inputs[arg].type) ? Number(BigInt("0x" + hexWords[position])) / 32 : -1,
    }))
    .filter((tail) => tail.start >= 0)
    .sort((a, b) => a.start - b.start);

  const words = hexWords.map((hex, position): CalldataWord => {
    if (position < head.length) return { hex, ...head[position] };
    const tail = tails.filter((candidate) => candidate.start <= position).at(-1)!;
    const input = inputs[tail.arg];
    const element = input.type.endsWith("[]") ? `${input.name}[${position - tail.start - 1}]` : `${input.name} bytes`;
    const label = position === tail.start ? `${input.name} length` : element;
    return { hex, arg: tail.arg, label };
  });

  return {
    data,
    signature: toFunctionSignature(item),
    selector: toFunctionSelector(item),
    inputs,
    words,
  };
}

function castArgument(value: unknown): string {
  if (Array.isArray(value)) return `"[${value.map((entry) => String(entry)).join(",")}]"`;
  if (typeof value === "string" && !value.startsWith("0x")) return JSON.stringify(value);
  return String(value);
}

/** The same call written for Foundry's `cast`, so it can be replayed from a terminal. */
export function castCommand(
  address: Address,
  signature: string,
  args: readonly unknown[] = [],
  value?: bigint
): string {
  return [
    `cast send ${address}`,
    `  "${signature}"`,
    ...args.map((arg) => `  ${castArgument(arg)}`),
    ...(value ? [`  --value ${value}wei`] : []),
    "  --rpc-url $SEPOLIA_RPC_URL --private-key $PRIVATE_KEY",
  ].join(" \\\n");
}
