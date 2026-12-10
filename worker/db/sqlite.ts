import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { Database as BunDatabase, type SQLQueryBindings } from "bun:sqlite";

export interface SqliteStatement {
  bind(...values: unknown[]): SqliteStatement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean }>;
}

export interface SqliteDatabase {
  prepare(sql: string): SqliteStatement;
  exec(sql: string): void;
  close(): void;
}

function normalizeValue(value: unknown): SQLQueryBindings {
  return value === undefined ? null : (value as SQLQueryBindings);
}

class BunSqliteStatement implements SqliteStatement {
  constructor(
    private readonly database: BunDatabase,
    private readonly sql: string,
    private readonly values: SQLQueryBindings[] = [],
  ) {}

  bind(...values: unknown[]): SqliteStatement {
    return new BunSqliteStatement(
      this.database,
      this.sql,
      values.map(normalizeValue),
    );
  }

  async first<T>(): Promise<T | null> {
    const row = this.database
      .query<T, SQLQueryBindings[]>(this.sql)
      .get(...this.values);
    return row ?? null;
  }

  async all<T>(): Promise<{ results: T[] }> {
    const results = this.database
      .query<T, SQLQueryBindings[]>(this.sql)
      .all(...this.values);
    return { results };
  }

  async run(): Promise<{ success: boolean }> {
    this.database
      .query<unknown, SQLQueryBindings[]>(this.sql)
      .run(...this.values);
    return { success: true };
  }
}

class BunSqliteDatabase implements SqliteDatabase {
  readonly raw: BunDatabase;

  constructor(path: string) {
    if (path !== ":memory:") {
      mkdirSync(dirname(path), { recursive: true });
    }

    this.raw = new BunDatabase(path, { create: true });
    this.raw.exec("PRAGMA foreign_keys = ON;");
    this.raw.exec("PRAGMA busy_timeout = 5000;");

    if (path !== ":memory:") {
      this.raw.exec("PRAGMA journal_mode = WAL;");
    }
  }

  prepare(sql: string): SqliteStatement {
    return new BunSqliteStatement(this.raw, sql);
  }

  exec(sql: string): void {
    this.raw.exec(sql);
  }

  close(): void {
    this.raw.close();
  }
}

export function createSqliteDatabase(path: string): BunSqliteDatabase {
  return new BunSqliteDatabase(path);
}
