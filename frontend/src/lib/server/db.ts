import postgres from "postgres";

export interface Student {
  id: number;
  name: string;
  student_id: string;
  wallet: string;
  previous_wallets: string[];
  cohort: string;
}

/** Thrown when the deployment has no database configured, so routes can answer 503. */
export class NotConfigured extends Error {}

let ready: Promise<postgres.Sql> | undefined;

/**
 * The shared connection, with the roster table created on first use. Names live
 * only in this database. Wallet addresses are stored lowercase.
 */
export function db(): Promise<postgres.Sql> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new NotConfigured("DATABASE_URL is not set");

  ready ??= (async () => {
    const sql = postgres(url, { max: 1, onnotice: () => {} });
    await sql`
      create table if not exists students (
        id bigserial primary key,
        name text not null,
        student_id text not null default '',
        wallet text not null unique,
        previous_wallets text[] not null default '{}',
        cohort text not null default '',
        created_at timestamptz not null default now()
      )`;
    return sql;
  })();
  // A failed first connection must not poison every later request.
  ready.catch(() => (ready = undefined));
  return ready;
}
