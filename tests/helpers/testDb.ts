/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

/** An expo-sqlite-shaped wrapper over an in-memory node:sqlite database (synthetic data only). */
export function wrapSqlite(sql: DatabaseSync): SQLiteDatabase {
  return {
    execAsync: async (statement: string) => sql.exec(statement),
    getFirstAsync: async (statement: string, ...params: SQLInputValue[]) => sql.prepare(statement).get(...params) ?? null,
    getAllAsync: async (statement: string, ...params: SQLInputValue[]) => sql.prepare(statement).all(...params),
    runAsync: async (statement: string, ...params: SQLInputValue[]) => sql.prepare(statement).run(...params),
    withTransactionAsync: async (fn: () => Promise<void>) => {
      sql.exec('BEGIN');
      try {
        await fn();
        sql.exec('COMMIT');
      } catch (e) {
        sql.exec('ROLLBACK');
        throw e;
      }
    },
    prepareAsync: async (statement: string) => {
      const stmt = sql.prepare(statement);
      return { executeAsync: async (...p: SQLInputValue[]) => stmt.run(...p), finalizeAsync: async () => {} };
    },
  } as unknown as SQLiteDatabase;
}

/** Every row of every table, ordered, for field-by-field comparison (protocol C8). */
export function dumpAllTables(sql: DatabaseSync): Record<string, unknown[]> {
  const tables = (sql.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[]).map((r) => r.name);
  return Object.fromEntries(tables.map((t) => [t, sql.prepare(`SELECT * FROM ${t} ORDER BY 1, 2`).all()]));
}
