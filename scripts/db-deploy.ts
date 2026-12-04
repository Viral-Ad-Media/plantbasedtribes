/**
 * Runs on every Vercel build (see "vercel-build" in package.json):
 *   1. applies any pending Drizzle migrations in ./drizzle, then
 *   2. seeds posts and categories, but only when the post table is empty.
 *
 * Migrations are tracked in drizzle.__drizzle_migrations, so re-running is a
 * no-op. Seeding never runs against a database that already has posts, so
 * admin edits are never overwritten by a deploy.
 */
import "dotenv/config";
import { execSync } from "node:child_process";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

async function main() {
  // Prefer the direct (non-pooled) Neon connection for DDL.
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) {
    console.log("[db-deploy] DATABASE_URL is not set; skipping migrations.");
    return;
  }

  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    console.log("[db-deploy] Applying migrations...");
    await migrate(drizzle(pool), { migrationsFolder: path.join(__dirname, "../drizzle") });
    console.log("[db-deploy] Migrations are up to date.");

    const { rows } = await pool.query<{ n: number }>("select count(*)::int as n from post");
    if (rows[0].n > 0) {
      console.log(`[db-deploy] Found ${rows[0].n} posts; skipping seed.`);
      return;
    }
  } finally {
    await pool.end();
  }

  console.log("[db-deploy] Post table is empty; seeding...");
  execSync("npx tsx --conditions=react-server scripts/seed.ts", { stdio: "inherit", cwd: path.join(__dirname, "..") });
}

main().catch((e) => {
  console.error("[db-deploy] Failed:", e);
  process.exit(1);
});
