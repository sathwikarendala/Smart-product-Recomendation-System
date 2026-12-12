import { orderStore, persistentStorage, storageMode } from "../../../lib/order-store.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { products } from "../../data";
const fail = (status = 400) => new Response(null, { status });
function settings() {
  const {
    RAZORPAY_KEY_ID: key,
    RAZORPAY_KEY_SECRET: secret,
  } = process.env;
  return {
    key,
    secret,
    ready: Boolean(persistentStorage() && key?.startsWith("rzp_test_") && secret),
  };
}
export function GET() {
  return Response.json(
    { ready: settings().ready, storage: storageMode() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: Request) {
  try { return await placeOrder(req); }
  catch { return Response.json({ error: "Order service temporarily unavailable" }, { status: 503 }); }
}
async function placeOrder(req: Request) {
  const {
    id,
    items,
    method = "cod",
    proof,
  } = ((await req.json().catch(() => null)) || {}) as {
    id?: string;
    items?: Record<string, unknown>;
    method?: string;
    proof?: Record<string, string>;
  };
  if (
    typeof id !== "string" ||
    !/^[a-f0-9-]{36}$/.test(id) ||
    !items ||
    typeof items !== "object" ||
    Array.isArray(items) ||
    !Object.keys(items).length ||
    !["cod", "sim", "razorpay"].includes(method)
  )
    return fail();
  let total = 0;
  for (const [k, q] of Object.entries(items)) {
    if (
      String(+k) !== k ||
      !products[+k] ||
      typeof q !== "number" ||
      !Number.isInteger(q) ||
      q < 1 ||
      q > 10
    )
      return fail();
    total += products[+k].price * q;
  }
  const { key, secret, ready } = settings(),
    db = await orderStore(),
    basket = JSON.stringify(items),
    amount = total * 100;
  const find = () =>
    db.prepare("SELECT * FROM orders WHERE id=?").bind(id).first();
  const receipt = (r: any) =>
    r && r.items === basket && r.total === total && r.method === method
      ? Response.json({ id, total, method, payment: r.payment })
      : fail(409);
  const existing = await find();
  if (existing) return receipt(existing);
  let payment = method === "sim" ? "SIM-" + id.slice(0, 12) : null;
  if (method === "razorpay") {
    if (!ready) return fail(503);
    async function api(path: string, body?: object) {
      const r = await fetch("https://api.razorpay.com/v1/" + path, {
        method: body ? "POST" : "GET",
        headers: {
          Authorization: "Basic " + btoa(key + ":" + secret),
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(12000),
      });
      if (!r.ok) throw Error();
      return (await r.json()) as any;
    }
    const attempt = () =>
      db.prepare("SELECT * FROM payment_attempts WHERE id=?").bind(id).first();
    let row = await attempt();
    if (!row && !proof) {
      const r = await api("orders", { amount, currency: "INR", receipt: id });
      if (!r.id || r.amount !== amount || r.currency !== "INR")
        return fail(502);
      await db
        .prepare("INSERT OR IGNORE INTO payment_attempts VALUES(?,?,?,?)")
        .bind(id, r.id, basket, amount)
        .run();
      row = await attempt();
    }
    if (!row || row.basket !== basket || row.amount !== amount)
      return fail(409);
    if (!proof) return Response.json({ key, amount, order_id: row.gateway });
    const {
      razorpay_order_id: oid,
      razorpay_payment_id: pid,
      razorpay_signature: sig,
    } = proof;
    if (
      oid !== row.gateway ||
      typeof pid !== "string" ||
      !/^pay_[a-zA-Z0-9]+$/.test(pid) ||
      typeof sig !== "string" ||
      !/^[a-f0-9]{64}$/.test(sig)
    )
      return fail();
    const enc = new TextEncoder();
    const hkey = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret!),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    if (
      !(await crypto.subtle.verify(
        "HMAC",
        hkey,
        Uint8Array.from(sig.match(/../g)!, (v) => parseInt(v, 16)),
        enc.encode(row.gateway + "|" + pid),
      ))
    )
      return fail(403);
    const result = await api("payments/" + pid);
    if (
      result.id !== pid ||
      result.order_id !== row.gateway ||
      result.amount !== amount ||
      result.currency !== "INR" ||
      result.status !== "captured"
    )
      return fail(409);
    payment = pid;
  }
  await db
    .prepare(
      "INSERT OR IGNORE INTO orders(id,items,total,method,payment) VALUES(?,?,?,?,?)",
    )
    .bind(id, basket, total, method, payment)
    .run();
  return receipt(await find());
}
