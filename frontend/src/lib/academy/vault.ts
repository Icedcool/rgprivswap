"use client";

import { useCallback, useEffect, useState } from "react";

const revive = (_: string, value: unknown) =>
  typeof value === "string" && /^\d+n$/.test(value) ? BigInt(value.slice(0, -1)) : value;
const replace = (_: string, value: unknown) => (typeof value === "bigint" ? `${value}n` : value);

/**
 * Secrets that never leave the browser, kept in localStorage per level instance.
 * This is the "wallet knows" half of every lesson.
 */
export function useVault<T>(key: string) {
  const storageKey = `academy:${key}`;
  const [value, setValue] = useState<T>();

  useEffect(() => {
    const stored = localStorage.getItem(storageKey);
    setValue(stored ? (JSON.parse(stored, revive) as T) : undefined);
  }, [storageKey]);

  const save = useCallback(
    (next: T) => {
      localStorage.setItem(storageKey, JSON.stringify(next, replace));
      setValue(next);
    },
    [storageKey]
  );

  return [value, save] as const;
}
