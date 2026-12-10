import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Database } from "bun:sqlite";

interface MigrationOptions {
  log?: boolean;
}

export function runMigrations(
  database: Database,
  { log = true }: MigrationOptions = {},
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
  `);

  const applied = new Set(
    database
      .query<{ name: string }, []>("SELECT name FROM schema_migrations")
      .all()
      .map((row) => row.name),
  );

  const migrationsDir = join(process.cwd(), "migrations");
  const files = readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  const applyMigration = database.transaction((file: string) => {
    database.exec(readFileSync(join(migrationsDir, file), "utf8"));
    database.query("INSERT INTO schema_migrations (name) VALUES (?)").run(file);
  });

  for (const file of files) {
    if (!applied.has(file)) {
      applyMigration(file);
      if (log) {
        console.log(`Applied migration ${file}`);
      }
    }
  }
}
