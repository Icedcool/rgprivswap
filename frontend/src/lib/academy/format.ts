import { toHex } from "viem";

export const short = (hex: string, lead = 6, tail = 4) =>
  hex.length <= lead + tail + 3 ? hex : `${hex.slice(0, lead)}…${hex.slice(-tail)}`;

/** Field elements and other 256-bit numbers read better as fixed-width hex. */
export const fieldHex = (value: bigint) => toHex(value, { size: 32 });

/** Render any decoded ABI value as text. Large integers are shown as hex. */
export function formatValue(value: unknown): string {
  if (typeof value === "bigint") return value > 0xffffffffffffffffn ? fieldHex(value) : value.toString();
  if (typeof value === "string") return value;
  if (typeof value === "boolean" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return `[${value.map(formatValue).join(", ")}]`;
  if (value && typeof value === "object") {
    return `{ ${Object.entries(value)
      .map(([key, entry]) => `${key}: ${formatValue(entry)}`)
      .join(", ")} }`;
  }
  return String(value);
}

export const formatTime = (seconds: bigint | number) =>
  new Date(Number(seconds) * 1000).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
