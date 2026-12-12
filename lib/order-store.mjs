import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";

const schema = [
  "CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, items TEXT NOT NULL, total INTEGER NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP, method TEXT NOT NULL DEFAULT 'cod', payment TEXT)",
  "CREATE TABLE IF NOT EXISTS payment_attempts (id TEXT PRIMARY KEY, gateway TEXT UNIQUE NOT NULL, basket TEXT NOT NULL, amount INTEGER NOT NULL)"
];
const credentials = () => [
  process.env.CLOUDFLARE_ACCOUNT_ID,
  process.env.CLOUDFLARE_D1_DATABASE_ID,
  process.env.CLOUDFLARE_D1_API_TOKEN
];
export function persistentStorage() { return credentials().every(Boolean); }
export function storageMode() {
  return persistentStorage() ? "persistent-d1" :
    credentials().some(Boolean) ? "misconfigured" : "temporary-demo";
}
let local;
let remoteInit;
async function remoteQuery(sql, params = []) {
  const [account, database, token] = credentials();
  if (!account || !database || !token) throw new Error("Incomplete D1 credentials");
  const url = "https://api.cloudflare.com/client/v4/accounts/" +
    encodeURIComponent(account) + "/d1/database/" + encodeURIComponent(database) + "/query";
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ sql, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(12000)
  });
  const payload = await response.json();
  const result = payload?.result?.[0];
  if (!response.ok || !payload.success || !result?.success)
    throw new Error("D1 query failed");
  return result.results ?? [];
}
function demoDatabase() {
  if (!local) {
    local = new DatabaseSync(process.env.PRISM_DEMO_DB_PATH || join(tmpdir(), "prism-demo-orders.sqlite"));
    local.exec("PRAGMA busy_timeout=5000");
    for (const sql of schema) local.exec(sql);
  }
  return local;
}
export async function orderStore() {
  const mode = storageMode();
  if (mode === "misconfigured") throw new Error("Configure all three D1 variables");
  if (mode === "persistent-d1") {
    if (!remoteInit) remoteInit = (async () => {
      for (const sql of schema) await remoteQuery(sql);
    })().catch(error => { remoteInit = undefined; throw error; });
    await remoteInit;
    return { prepare: sql => ({ bind: (...params) => ({
      first: async () => (await remoteQuery(sql, params))[0] ?? null,
      run: async () => { await remoteQuery(sql, params); }
    }) }) };
  }
  const db = demoDatabase();
  return { prepare: sql => ({ bind: (...params) => ({
    first: async () => db.prepare(sql).get(...params) ?? null,
    run: async () => { db.prepare(sql).run(...params); }
  }) }) };
}
