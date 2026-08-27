import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { join } from "node:path";
import * as schema from "./schema";

/**
 * Postgres from day one — see the note in schema.ts on why.
 *
 * Two drivers, one dialect:
 *
 *  - DATABASE_URL set  -> postgres.js over TCP. Works against Neon, a local Docker
 *    Postgres, Supabase, or anything else. This is the production path.
 *  - DATABASE_URL unset -> PGlite, which is real Postgres compiled to WASM, running
 *    in-process against a file under data/.pglite.
 *
 * The fallback exists so the app runs with zero setup. It is NOT a different database:
 * PGlite is genuine Postgres, so the SQL, the schema and the semantics are identical and
 * there is no dialect divergence to discover later. Setting DATABASE_URL switches to the
 * real server with no code change.
 *
 * Swapping either driver is a change to this file alone.
 */

type Db = PostgresJsDatabase<typeof schema>;

declare global {
  // eslint-disable-next-line no-var
  var __db: Db | undefined;
  // eslint-disable-next-line no-var
  var __pgClient: ReturnType<typeof postgres> | undefined;
}

async function build(): Promise<Db> {
  const url = process.env.DATABASE_URL;

  if (url) {
    // Reused across hot reloads so dev does not exhaust the connection pool.
    const client = globalThis.__pgClient ?? postgres(url, { max: 5 });
    if (process.env.NODE_ENV !== "production") globalThis.__pgClient = client;
    return drizzlePg(client, { schema });
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle: drizzlePglite } = await import("drizzle-orm/pglite");

  // NOTE: migrations are deliberately NOT run here. PGlite is single-writer, and Next
  // runs several worker processes — having each of them open the data directory and try
  // to migrate causes a lock conflict. Schema setup happens once, in `npm run db:init`.
  const client = new PGlite(join(process.cwd(), "data", ".pglite"));
  return drizzlePglite(client, { schema }) as unknown as Db;
}

export const db: Db = globalThis.__db ?? (await build());
if (process.env.NODE_ENV !== "production") globalThis.__db = db;

/** True when running on the zero-setup embedded database rather than a real server. */
export const isEmbeddedDb = !process.env.DATABASE_URL;

export { schema };
