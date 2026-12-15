/* Compiled only by scripts/check-sqlcipher.cjs. Test files live in its private temporary folder. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "sqlite3.h"

static void check(int ok, const char *stage) {
  if (!ok) { fprintf(stderr, "Failed at %s\n", stage); exit(1); }
}

static void execute(sqlite3 *db, const char *sql) {
  check(exsqlite3_exec(db, sql, NULL, NULL, NULL) == SQLITE_OK, "statement");
}

static int number(sqlite3 *db, const char *sql) {
  exsqlite3_stmt *stmt = NULL;
  int value = -1;
  if (exsqlite3_prepare_v2(db, sql, -1, &stmt, NULL) == SQLITE_OK &&
      exsqlite3_step(stmt) == SQLITE_ROW) value = exsqlite3_column_int(stmt, 0);
  exsqlite3_finalize(stmt);
  return value;
}

static sqlite3 *connect_fixture(const char *key) {
  sqlite3 *db = NULL;
  check(exsqlite3_open("fixture.db", &db) == SQLITE_OK, "open");
  exsqlite3_stmt *version = NULL;
  check(exsqlite3_prepare_v2(db, "PRAGMA cipher_version", -1, &version, NULL) == SQLITE_OK &&
        exsqlite3_step(version) == SQLITE_ROW && exsqlite3_column_bytes(version, 0) > 0, "cipher availability");
  exsqlite3_finalize(version);
  if (key) {
    char sql[96];
    snprintf(sql, sizeof(sql), "PRAGMA key = \"x'%s'\";", key);
    execute(db, sql);
  }
  return db;
}

static void apply(sqlite3 *db, const char *path) {
  FILE *f = fopen(path, "rb");
  check(f != NULL, "migration file");
  char sql[65536];
  size_t size = fread(sql, 1, sizeof(sql), f);
  check(size > 0 && size < sizeof(sql) && feof(f), "migration size");
  fclose(f);
  sql[size] = 0;
  execute(db, sql);
}

int main(void) {
  char key[65] = {0};
  check(fread(key, 1, 64, stdin) == 64 && strspn(key, "0123456789abcdef") == 64, "fixture key");
  const char *schema = "SELECT count(*) AS n FROM sqlite_master";
  sqlite3 *db = connect_fixture(key);
  check(number(db, schema) == 0, "new database");
  execute(db, "PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  apply(db, "earlier.sql");
  execute(db, "INSERT INTO baseline_events VALUES ('fixture','recalibration','2026-12-14','synthetic-record');");
  check(exsqlite3_close(db) == SQLITE_OK, "first close");

  db = connect_fixture(NULL);
  check(number(db, schema) < 0, "reject missing key");
  check(exsqlite3_close(db) == SQLITE_OK, "close without key");
  const char original = key[0];
  key[0] = original == '0' ? '1' : '0';
  db = connect_fixture(key);
  check(number(db, schema) < 0, "reject incorrect key");
  check(exsqlite3_close(db) == SQLITE_OK, "close with wrong key");

  key[0] = original;
  db = connect_fixture(key);
  check(number(db, "PRAGMA user_version") == 2, "reopen v2");
  apply(db, "upgrade.sql");
  execute(db, "INSERT INTO run_checks VALUES ('fixture','2026-12-14','focused',NULL,'2026-12-14',0);");
  execute(db, "INSERT INTO research_question VALUES (1,'sleep');");
  execute(db, "INSERT INTO lifestyle_logs (local_date, focus, mood, updated_at_utc) VALUES ('2026-12-14',4,3,'2026-12-14');");
  execute(db, "INSERT INTO personal_experiments (id, kind, reference_start, start_date, end_date, status, created_at_utc) VALUES ('fx','more_reading','2026-12-01','2026-12-08','2026-12-21','active','2026-12-01');");
  check(exsqlite3_close(db) == SQLITE_OK, "upgrade close");
  db = connect_fixture(key);
  check(number(db, "PRAGMA user_version") == 6, "reopen v6");
  check(number(db, "SELECT count(*) FROM baseline_events WHERE note='synthetic-record'") == 1, "old record");
  check(number(db, "SELECT count(*) FROM run_checks WHERE setting IS NULL") == 1, "partial answer");
  check(number(db, "SELECT count(*) FROM research_question WHERE question='sleep'") == 1, "retained pin");
  check(number(db, "SELECT count(*) FROM lifestyle_logs WHERE focus=4 AND mood=3 AND energy IS NULL") == 1, "check-in ratings");
  check(number(db, "SELECT count(*) FROM personal_experiments WHERE if_then_plan IS NULL AND setup_done='[]'") == 1, "experiment plan defaults");
  check(exsqlite3_close(db) == SQLITE_OK, "final close");
  puts("SQLCipher cold opens, missing/wrong keys and v2 to v6 upgrade passed.");
  return 0;
}
