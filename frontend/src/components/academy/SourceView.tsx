const KEYWORDS =
  /\b(contract|library|abstract|function|modifier|constructor|event|error|struct|mapping|returns?|external|public|internal|view|pure|payable|immutable|constant|memory|calldata|storage|if|else|for|revert|emit|new|is|import|from|pragma|override|virtual)\b/g;

/** Solidity with line numbers and light highlighting: comments dimmed, keywords tinted. */
export function SourceView({ name, source }: { name: string; source: string }) {
  const lines = source.trimEnd().split("\n");

  return (
    <details className="group rounded-md border border-border bg-void/60">
      <summary className="flex cursor-pointer items-center justify-between px-4 py-3 font-mono text-xs text-text-secondary hover:text-text-primary">
        <span>
          <span className="mr-2 text-cipher group-open:hidden">▸</span>
          <span className="mr-2 hidden text-cipher group-open:inline">▾</span>
          {name}.sol
        </span>
        <span className="text-muted">{lines.length} lines · the exact contract you are calling</span>
      </summary>
      <pre className="overflow-x-auto border-t border-border py-3 font-mono text-[11px] leading-[1.7]">
        {lines.map((line, index) => {
          const comment = line.indexOf("//");
          const code = comment >= 0 ? line.slice(0, comment) : line;
          const parts = code.split(KEYWORDS);
          return (
            <div key={index} className="flex px-4 hover:bg-white/[0.02]">
              <span className="w-8 shrink-0 select-none text-muted/60">{index + 1}</span>
              <span className="text-text-primary">
                {parts.map((part, position) =>
                  position % 2 ? (
                    <span key={position} className="text-signal">
                      {part}
                    </span>
                  ) : (
                    part
                  )
                )}
                {comment >= 0 && <span className="text-muted">{line.slice(comment)}</span>}
              </span>
            </div>
          );
        })}
      </pre>
    </details>
  );
}
