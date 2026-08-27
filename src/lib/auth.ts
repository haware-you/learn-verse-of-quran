import { db } from "./db";
import { users } from "./db/schema";
import { eq } from "drizzle-orm";

/**
 * THE ONLY PLACE THE CURRENT USER IS HARDCODED.
 *
 * Every query in the app takes a userId argument already, and every user-owned table
 * carries user_id. Wiring real auth later means replacing the body of this function with
 * a session lookup — nothing else in the codebase changes, and no data migrates.
 */
export async function getCurrentUserId(): Promise<string> {
  const fromEnv = process.env.LOCAL_USER_ID;
  if (fromEnv) return fromEnv;

  // Fallback: first user in the table, so a fresh clone works after `npm run db:init`.
  const [first] = await db.select({ id: users.id }).from(users).limit(1);
  if (!first) {
    throw new Error("No user exists. Run `npm run db:init` to create your local user.");
  }
  return first.id;
}

export async function ensureUser(id: string, name: string) {
  const existing = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (existing.length) return existing[0];
  const [created] = await db.insert(users).values({ id, name }).returning();
  return created;
}
