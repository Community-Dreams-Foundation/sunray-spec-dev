import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

export type DbHandle = ReturnType<typeof drizzle<typeof schema>>;

export function createDb(filePath: string): DbHandle {
  const sqlite = new Database(filePath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return drizzle(sqlite, { schema });
}

const DB_PATH = process.env.DATABASE_PATH ?? "data/app.db";

export const db = createDb(DB_PATH);
