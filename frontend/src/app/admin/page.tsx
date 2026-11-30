"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount, useSignMessage } from "wagmi";
import { Shell } from "@/components/academy/Shell";
import { Gradebook } from "@/components/admin/Gradebook";
import { Roster } from "@/components/admin/Roster";
import { api, type Student } from "@/components/admin/api";
import { signInMessage } from "@/lib/academy/signin";

const TABS = ["gradebook", "roster"] as const;

function SignIn({ onDone }: { onDone: () => void }) {
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [error, setError] = useState<string>();

  const signIn = async () => {
    if (!address) return;
    try {
      setError(undefined);
      const issuedAt = new Date().toISOString();
      const signature = await signMessageAsync({ message: signInMessage(address, issuedAt) });
      await api("session", "POST", { address, issuedAt, signature });
      onDone();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message.split("\n")[0] : "Sign-in failed");
    }
  };

  return (
    <div className="card mx-auto mt-16 max-w-md text-center">
      <h1 className="font-mono text-xl font-semibold text-text-primary">Instructor sign-in</h1>
      <p className="mt-2 text-sm text-text-secondary">
        Sign a message with an instructor wallet. It costs no gas and sends no transaction; the server checks the
        signature against its list of admin addresses.
      </p>
      <button className="btn-privacy mt-6 text-sm" disabled={!address} onClick={signIn}>
        {address ? "Sign in with wallet" : "Connect a wallet first"}
      </button>
      {error && <p className="mt-4 font-mono text-xs text-error">{error}</p>}
    </div>
  );
}

export default function AdminPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<(typeof TABS)[number]>("gradebook");
  const session = useQuery({ queryKey: ["session"], queryFn: () => api<{ admin: string | null }>("session") });
  const admin = session.data?.admin;
  const students = useQuery({ queryKey: ["students"], queryFn: () => api<Student[]>("students"), enabled: !!admin });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["session"] });

  if (session.isLoading) return <Shell>{null}</Shell>;
  if (!admin) {
    return (
      <Shell>
        <SignIn onDone={refresh} />
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.25em] text-cipher">instructor</div>
          <h1 className="font-mono text-3xl font-bold text-text-primary">Course admin</h1>
        </div>
        <div className="flex items-center gap-4 font-mono text-xs">
          <span className="text-muted">{admin}</span>
          <button className="text-text-secondary hover:text-cipher" onClick={() => api("session", "DELETE").then(refresh)}>
            sign out
          </button>
        </div>
      </div>

      <div className="mb-6 flex gap-1 border-b border-border">
        {TABS.map((name) => (
          <button
            key={name}
            onClick={() => setTab(name)}
            className={`-mb-px border-b-2 px-4 py-2 font-mono text-xs uppercase tracking-widest transition-colors ${
              tab === name ? "border-cipher text-cipher" : "border-transparent text-text-secondary hover:text-text-primary"
            }`}
          >
            {name}
          </button>
        ))}
      </div>

      {students.error ? (
        <p className="rounded-md border border-alert/30 bg-alert/[0.05] px-4 py-3 font-mono text-xs text-alert">
          {students.error.message}. Set DATABASE_URL, ADMIN_ADDRESSES and SESSION_SECRET in the deployment&apos;s environment.
        </p>
      ) : !students.data ? null : tab === "roster" ? (
        <Roster students={students.data} />
      ) : (
        <Gradebook students={students.data} />
      )}
    </Shell>
  );
}
