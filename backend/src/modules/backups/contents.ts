import type { Client } from "pg";

/** What a database holds, to tell whether a restored copy is whole (046 FR-008). */
export interface Contents {
  /** By table. */
  rows: Record<string, number>;
  /** In cents, by foyer and type. */
  totals: Record<string, string>;
}

/** Of any database of Finéa, whatever its version: the tables are the ones it has. */
export async function contentsOf(client: Client): Promise<Contents> {
  const tables = await client.query<{ name: string }>(
    `SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`
  );
  const rows: Contents["rows"] = {};
  for (const { name } of tables.rows) {
    const { rows: counted } = await client.query<{ count: string }>(
      `SELECT count(*) FROM ${client.escapeIdentifier(name)}`
    );
    rows[name] = Number(counted[0].count);
  }
  const totals = await client.query<{ key: string; total: string }>(
    `SELECT "foyerId" || ' ' || type AS key, sum("amountCents")::text AS total
     FROM transactions GROUP BY 1 ORDER BY 1`
  );
  return { rows, totals: Object.fromEntries(totals.rows.map(({ key, total }) => [key, total])) };
}

/** What is not the same, without quoting any amount or foyer (FR-009). */
export function differences(expected: Contents, found: Contents): string[] {
  const differ = <T>(a: Record<string, T>, b: Record<string, T>) =>
    [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((key) => a[key] !== b[key]);
  return [
    ...differ(expected.rows, found.rows),
    ...(differ(expected.totals, found.totals).length > 0 ? ["amounts"] : [])
  ];
}
