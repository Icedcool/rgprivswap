"use client";

import { PARTS, type PartId } from "@/lib/academy/parts";
import { useInspector } from "@/lib/academy/inspector";

/**
 * The course's running diagram. Parts used by this level are lit, the one it
 * introduces is marked, and a staged or in-flight call highlights its route.
 */
export function SystemMap({ parts, introduces }: { parts: readonly PartId[]; introduces?: PartId }) {
  const { active } = useInspector();
  const route = active && active.phase !== "mined" && active.phase !== "reverted" ? active.request.parts ?? [] : [];
  const inFlight = active?.phase === "pending" || active?.phase === "signing";

  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-3 pt-2">
      {PARTS.map((part, index) => {
        const used = parts.includes(part.id);
        const onRoute = route.includes(part.id);
        return (
          <div key={part.id} className="flex shrink-0 items-center gap-1.5">
            {index > 0 && <span className={`h-px w-3 shrink-0 ${used ? "bg-cipher/40" : "bg-border"}`} />}
            <div
              title={part.blurb}
              className={`relative shrink-0 rounded-md border px-2.5 py-1.5 font-mono text-[11px] transition-all duration-300 ${
                onRoute
                  ? "border-cipher bg-cipher/15 text-cipher shadow-glow"
                  : used
                    ? "border-cipher/30 bg-cipher/[0.04] text-text-primary"
                    : "border-border text-muted"
              } ${onRoute && inFlight ? "animate-pulse" : ""}`}
            >
              {part.label}
              {part.id === introduces && (
                <span className="absolute -right-1.5 -top-2 rounded-sm bg-cipher px-1 text-[9px] font-semibold uppercase text-void">
                  new
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
