import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";
import { withConnectionRetry } from "./connection-retry";
export { withConnectionRetry } from "./connection-retry";

type ConnectCallback = Parameters<pg.Pool["connect"]>[0];
// node-postgres uses both callback (pool.query) and promise (transactions) acquisition.
class ResilientPool extends pg.Pool {
  connect(): Promise<pg.PoolClient>;
  connect(cb: ConnectCallback): void;
  connect(cb?: ConnectCallback): Promise<pg.PoolClient> | void {
    const client = withConnectionRetry(() => super.connect());
    if (!cb) return client;
    void client.then(
      conn => cb(undefined, conn, conn.release.bind(conn)),
      err => cb(err, undefined, () => {}),
    );
  }
}

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new ResilientPool({
  connectionString: process.env.DATABASE_URL,
  max: 15,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});
pool.on("error", (err) => {
  console.error("[db] Unexpected idle client error (pool will reconnect):", err?.message ?? err);
});
export const db = drizzle(pool, { schema });

export * from "./schema";
