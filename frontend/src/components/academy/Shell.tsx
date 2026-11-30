"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useAccount } from "wagmi";
import { WalletButton } from "@/components/WalletButton";
import { useEnrollment } from "@/lib/academy/hooks";

const NAV = [
  { href: "/", label: "levels" },
  { href: "/sandbox", label: "swap sandbox" },
  { href: "/admin", label: "admin" },
];

function EnrollmentBadge() {
  const { address } = useAccount();
  const enrollment = useEnrollment(address);
  if (!address || !enrollment) return null;
  return (
    <span
      title={enrollment.enrolled ? "This wallet is on the course roster" : "This wallet is not on the roster, so its progress is not graded"}
      className={`hidden rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest md:inline ${
        enrollment.enrolled ? "border-cipher/30 text-cipher" : "border-border text-muted"
      }`}
    >
      {enrollment.enrolled ? `enrolled${enrollment.cohort ? ` · ${enrollment.cohort}` : ""}` : "not on roster"}
    </span>
  );
}

export function Shell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const pathname = usePathname();
  const width = wide ? "max-w-[1560px]" : "max-w-6xl";

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none fixed inset-0 bg-cipher-glow" />
      <div className="grid-overlay pointer-events-none fixed inset-0 opacity-50" />

      <header className="sticky top-0 z-50 border-b border-border bg-void/85 backdrop-blur-md">
        <div className={`mx-auto flex items-center justify-between gap-6 px-5 py-3 ${width}`}>
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 grid-cols-2 gap-0.5 rounded-md border border-cipher/40 p-1">
                <i className="rounded-[1px] bg-cipher" />
                <i className="rounded-[1px] bg-cipher/30" />
                <i className="rounded-[1px] bg-cipher/30" />
                <i className="rounded-[1px] bg-cipher" />
              </span>
              <span className="font-mono text-sm font-semibold tracking-tight text-text-primary">
                privacy<span className="text-cipher">.academy</span>
              </span>
            </Link>
            <nav className="hidden items-center gap-5 sm:flex">
              {NAV.map((item) => {
                const current = item.href === "/" ? pathname === "/" || pathname.startsWith("/level") : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`font-mono text-xs transition-colors ${current ? "text-cipher" : "text-text-secondary hover:text-text-primary"}`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <EnrollmentBadge />
            <WalletButton />
          </div>
        </div>
      </header>

      <main className={`relative mx-auto px-5 py-10 ${width}`}>{children}</main>
    </div>
  );
}
