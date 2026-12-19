/**
 * Serialized writes on the app's single SQLite connection.
 *
 * expo-sqlite's `withTransactionAsync` sends BEGIN … COMMIT on the shared connection, so any
 * statement issued meanwhile (a log edit, a session save) runs inside that transaction and is
 * committed or rolled back with it. A second BEGIN fails with "cannot start a transaction within
 * a transaction". `withExclusiveTransactionAsync` avoids this with a separate connection, but it
 * throws on web and the new connection never receives the SQLCipher key or `foreign_keys`
 * pragma that `db.ts` applies, so it cannot be used here without device validation (D-045).
 *
 * Every write therefore goes through this FIFO queue: one write task (a single statement or a
 * whole transaction) at a time, in call order, on web and native alike. A failed task does not
 * block the next one. Reads are not queued; a read during a transaction sees its uncommitted rows.
 *
 * A queued task must never call another queued function: it would wait for itself. Inside a
 * task, use the `write*` helpers from repositories.ts, which take the database directly.
 */
let tail: Promise<void> = Promise.resolve();

export function serializeWrite<T>(task: () => Promise<T>): Promise<T> {
  const result = tail.then(task);
  tail = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}
