/**
 * Creates the schema and the local user. Run once before `npm run dev`.
 *
 * Handles both paths:
 *  - DATABASE_URL set   -> applies the generated migrations to that Postgres server.
 *  - DATABASE_URL unset -> applies them to the embedded PGlite database in data/.pglite.
 *
 * Migration lives here rather than in src/lib/db/index.ts because PGlite is single-writer
 * and Next runs multiple worker processes; migrating from the request path made them
 * collide on the data directory.
 */
import "dotenv/config";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { users } from "../src/lib/db/schema.ts";
import * as schema from "../src/lib/db/schema.ts";

const MIGRATIONS = join(process.cwd(), "drizzle");
const USER_ID = process.env.LOCAL_USER_ID ?? "00000000-0000-0000-0000-000000000001";
const USER_NAME = process.env.LOCAL_USER_NAME ?? "Local";

async function main() {
  const url = process.env.DATABASE_URL;
  // Both drivers expose the same query API; typed as the postgres-js flavour, matching
  // src/lib/db/index.ts.
  let db: PostgresJsDatabase<typeof schema>;
  let close: () => Promise<void> = async () => {};

  if (url) {
    const postgres = (await import("postgres")).default;
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const client = postgres(url, { max: 1 });
    const instance = drizzle(client, { schema });
    console.log("Applying migrations to the Postgres server in DATABASE_URL…");
    await migrate(instance, { migrationsFolder: MIGRATIONS });
    db = instance as never;
    close = async () => {
      await client.end();
    };
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const client = new PGlite(join(process.cwd(), "data", ".pglite"));
    const instance = drizzle(client, { schema });
    console.log("No DATABASE_URL — applying migrations to the embedded database (data/.pglite)…");
    await migrate(instance, { migrationsFolder: MIGRATIONS });
    db = instance as never;
    close = async () => {
      await client.close();
    };
  }

  const existing = await db.select().from(users).where(eq(users.id, USER_ID));
  if (existing.length) {
    console.log(`User already exists: ${USER_ID} (${existing[0].name})`);
  } else {
    await db.insert(users).values({ id: USER_ID, name: USER_NAME });
    console.log(`Created user ${USER_ID} (${USER_NAME})`);
  }

  await close();
  console.log("OK  database ready");
  process.exit(0);
}

main().catch((err) => {
  console.error("db-init failed:", err);
  process.exit(1);
});
