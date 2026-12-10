import { resolve } from "node:path";
import { createSqliteDatabase } from "../worker/db/sqlite";
import { runMigrations } from "./migrations";

const databasePath =
  process.env.DATABASE_PATH ?? resolve(process.cwd(), "data/baby-tracker.db");
const database = createSqliteDatabase(databasePath);

runMigrations(database.raw);
database.close();

console.log(`Database ready: ${databasePath}`);
