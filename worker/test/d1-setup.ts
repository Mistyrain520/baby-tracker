import { runMigrations } from "../../server/migrations";
import { createSqliteDatabase } from "../db/sqlite";
import type { Env } from "../types";

export async function createTestD1Env(): Promise<Env> {
  const database = createSqliteDatabase(":memory:");
  runMigrations(database.raw, { log: false });
  return { DB: database };
}

export async function clearD1Tables(env: Env): Promise<void> {
  const tables = [
    "daily_task_completions",
    "daily_tasks",
    "growth_entries",
    "pump_entries",
    "nappy_entries",
    "feed_entries",
    "sleep_entries",
    "sessions",
    "config",
  ];

  for (const table of tables) {
    await env.DB.prepare(`DELETE FROM ${table}`).run();
  }
}

export async function execSQL(env: Env, sql: string): Promise<void> {
  env.DB.exec(sql);
}

export async function cleanupProxy(): Promise<void> {}
