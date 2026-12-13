import { defineConfig, env } from "prisma/config";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config();

/**
 * Prisma CLI migrations require session-level advisory locks (`pg_advisory_lock`).
 * Supabase's Transaction Pooler (port 6543) does not support advisory locks and
 * causes `prisma migrate deploy` to hang indefinitely. When `DIRECT_URL` is not
 * set (or still points to port 6543), automatically switch Supabase pooler URLs
 * to the Session Pooler on port 5432 and strip `pgbouncer=true`.
 */
function resolveMigrationUrl(): string {
  const raw = process.env.DIRECT_URL?.trim() || env("DATABASE_URL");
  if (!raw) return raw;

  try {
    const parsed = new URL(raw);
    if (parsed.hostname.toLowerCase().endsWith(".pooler.supabase.com") && parsed.port === "6543") {
      parsed.port = "5432";
      parsed.searchParams.delete("pgbouncer");
      parsed.searchParams.delete("connection_limit");
      return parsed.toString();
    }
    return raw;
  } catch {
    return raw
      .replace(/\.pooler\.supabase\.com:6543\b/i, ".pooler.supabase.com:5432")
      .replace(/([?&])pgbouncer=true(&?)/i, (_, prefix: string, suffix: string) =>
        prefix === "?" && suffix ? "?" : prefix === "&" && suffix ? "&" : "",
      );
  }
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: resolveMigrationUrl(),
  },
});
