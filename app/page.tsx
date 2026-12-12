"use client";
import { useDiscovery, CompareView } from "./discover";
import { useCatalog, Rating } from "./catalog";
import { launch } from "./pay";
import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Truck,
  Trash2,
  CheckCircle2,
  ShoppingCart,
  Heart,
  Columns2,
  X,
  LayoutGrid,
  Smartphone,
  Headphones,
  Laptop,
  AudioLines,
  SlidersHorizontal,
  ArrowRight,
  Check,
  Package,
  Plus,
  Minus,
} from "lucide-react";
import { products as P, cats, labels } from "./data";
type Bag = Record<number, number>;
const money = (n: number) => "₹" + n.toLocaleString("en-IN");
function photo(i: number) {
  return (
    <div className={"photo c" + (i >= 12 ? 0 : P[i].c)}>
      <img
        loading="lazy"
        src={
          "/" +
          i +
          ((i >= 12 && i <= 17) || (i >= 24 && i <= 28) || i >= 36
            ? ".webp"
            : ".png")
        }
        alt={P[i].name}
      />
    </div>
  );
}
export default function Home() {
  const [search, S] = useState(""),
    [modal, M] = useState(""),
    [fav, F] = useState<number[]>([]),
    [cmp, A] = useState<number[]>([]),
    [cart, B] = useState<Bag>({}),
    [detail, D] = useState(0),
    [busy, W] = useState(false),
    [error, E] = useState(""),
    [order, O] = useState(""),
    [history, H] = useState<any[]>([]),
    [ready, R] = useState(false),
    [saved, V] = useState(false);
  useEffect(() => {
    const d = JSON.parse(localStorage.prismStore || "{}");
    F(d.fav || []);
    B(d.cart || {});
    H(d.history || []);
    A(d.cmp || []);
    R(true);
  }, []);
  useEffect(() => {
    if (ready)
      localStorage.prismStore = JSON.stringify({ fav, cart, history, cmp });
  }, [fav, cart, history, cmp, ready]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) M("");
    };
    window.addEventListener("keydown", key);
    document.body.style.overflow = modal ? "hidden" : "";
    return () => window.removeEventListener("keydown", key);
  }, [busy, modal]);
  const { list, cat, C, T, clear, open, panel, toolbar, tags, number } =
    useCatalog(search, saved, fav);
  const discovery = useDiscovery(
    search,
    (v) => {
      clear();
      V(false);
      S(v);
      T("");
      window.scrollTo(0, 0);
    },
    photo,
    show,
  );
  function reset() {
    clear();
    S("");
    V(false);

    T("");
    M("");
  }
  function qty(i: number, q: number) {
    const b = { ...cart };
    if (q) b[i] = Math.min(q, 10);
    else delete b[i];
    B(b);
  }
  function toggle(a: number[], i: number) {
    return a.includes(i) ? a.filter((j) => j !== i) : [...a, i];
  }
  function compare(i: number) {
    if (!cmp.includes(i) && cmp.length >= 3) {
      M("Compare");
      return;
    }
    A(toggle(cmp, i));
  }

  const [selection, setSelection] = useState<Bag>({}),
    [fromCart, setFromCart] = useState(false),
    [slide, setSlide] = useState(0);
  const [address, setAddress] = useState({
    name: "",
    phone: "",
    street: "",
    city: "",
    state: "",
    pin: "",
  });
  const [method, setMethod] = useState("cod"),
    [gateway, setGateway] = useState(false),
    [proof, setProof] = useState<any>(null),
    [invoice, setInvoice] = useState<any>(null);
  const methods: Record<string, string> = {
    cod: "Cash on delivery",
    sim: "Payment simulator",
    razorpay: "Razorpay Test Mode",
  };
  useEffect(() => {
    fetch("/api/orders")
      .then((r) => r.json() as Promise<{ ready: boolean }>)
      .then((d) => setGateway(d.ready === true))
      .catch(() => setGateway(false));
  }, []);
  function printInvoice(h: any) {
    setInvoice(h);
    M("Demo invoice");
  }
  const feature = [5, 10, 3][slide];
  const cartMode = modal === "Cart",
    review = modal === "Review order";
  function checkout(i?: number, row = false) {
    setProof(null);
    setMethod("cod");
    setFromCart(i === undefined || row);
    setSelection(i === undefined ? { ...cart } : { [i]: row ? cart[i] : 1 });
    E("");
    O(crypto.randomUUID());
    M("Checkout");
  }
  const items = cartMode ? cart : selection,
    ids = Object.keys(items).map(Number),
    sum = ids.reduce((s, i) => s + items[i] * P[i].price, 0);
  async function submit() {
    if (busy) return;
    W(true);
    E("");
    try {
      async function send(result: any) {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: order, items, method, proof: result }),
        });
        if (!res.ok) throw Error();
        return res.json() as Promise<{
          order_id?: string;
          amount?: number;
          total?: number;
          method?: string;
          payment?: string;
        }>;
      }
      let data = await send(proof);
      if (method === "razorpay" && data.order_id) {
        if (data.amount !== sum * 100) throw Error();
        const response = await launch(data);
        setProof(response);
        data = await send(response);
      }
      if (data.total !== sum || data.method !== method) throw Error();
      H([
        {
          order,
          method,
          payment: data.payment,
          items,
          sum,
          date: new Date().toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          }),
        },
        ...history,
      ]);
      if (fromCart) {
        const next = { ...cart };
        for (const i of ids) {
          next[i] -= items[i];
          if (next[i] <= 0) delete next[i];
        }
        B(next);
      }
      M("Order placed");
    } catch {
      E(
        method === "razorpay"
          ? "Payment cancelled or unverified. Check the test payment status before retrying."
          : "We could not confirm this order. Please try again.",
      );
    } finally {
      W(false);
    }
  }
  function show(i: number) {
    D(i);
    M("Product details");
  }
  function saveLater(i: number) {
    if (!fav.includes(i)) F([...fav, i]);
    qty(i, 0);
  }
  useEffect(() => {
    document.querySelector(".box")?.scrollTo(0, 0);
  }, [modal]);
  function actions(i: number) {
    return (
      <div className="actions">
        <button
          onClick={() => {
            qty(i, (cart[i] || 0) + 1);
            M("Cart");
          }}
          disabled={cart[i] >= 10}
        >
          <ShoppingCart />
          {cart[i] >= 10 ? "Cart full" : "Add to cart"}
        </button>
        <button className="primary" onClick={() => checkout(i)}>
          Buy Now
        </button>
      </div>
    );
  }
  const p = P[detail],
    count = Object.values(cart).reduce((a, b) => a + b, 0);
  return (
    <>
      <header>
        <nav>
          <button
            className="logo"
            onClick={() => {
              reset();
              window.scrollTo(0, 0);
            }}
          >
            <i />
            Prism
          </button>
          {discovery.field}
          <button onClick={() => M("Compare")}>
            <Columns2 />
            <span>Compare</span>
            {cmp.length > 0 && cmp.length}
          </button>
          <button
            title="Saved products"
            className={saved ? "active" : ""}
            onClick={() => {
              reset();
              V(!saved);
            }}
          >
            <Heart fill={saved ? "currentColor" : "none"} />
            <span>Saved</span>
          </button>
          <button title="Orders" onClick={() => M("Orders")}>
            <Package />
            <span>Orders</span>
          </button>
          <button onClick={() => M("Cart")}>
            <ShoppingCart />
            <span>Cart</span>
            <b>{count}</b>
          </button>
        </nav>
      </header>
      <main>
        {!saved && !search && (
          <section className={"banner s" + slide}>
            <div className="copy">
              <div className="eyebrow">
                <i />
                PRISM SELECT
              </div>
              <h1>
                {
                  [
                    "Sound, in focus.",
                    "More room to create.",
                    "Small case. Big sound.",
                  ][slide]
                }
              </h1>
              <p>
                {
                  [
                    "Compare battery life, connectivity and price.",
                    "Explore MacBook models side by side.",
                    "Compare fit, noise cancellation and battery life.",
                  ][slide]
                }
              </p>
              <div className="heroactions">
                <button
                  className="primary"
                  onClick={() => {
                    clear();
                    C(P[feature].c);

                    document
                      .getElementById("catalog")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  Shop {cats[P[feature].c].toLowerCase()} <ArrowRight />
                </button>
                <button
                  onClick={() => {
                    A(
                      [
                        [5, 18],
                        [2, 27],
                        [3, 31],
                      ][slide],
                    );
                    M("Compare");
                  }}
                >
                  <Columns2 />
                  Compare models
                </button>
              </div>
              <div className="dots">
                {[0, 1, 2].map((n) => (
                  <button
                    key={n}
                    aria-label={"Feature " + (n + 1)}
                    className={slide === n ? "lit" : ""}
                    onClick={() => setSlide(n)}
                  />
                ))}
              </div>
            </div>
            <div className="rings" />
            <button className="showcase" onClick={() => show(feature)}>
              {photo(feature)}
            </button>
            <button className="tag" onClick={() => show(feature)}>
              <span>
                {P[feature].brand} {P[feature].name}
                <br />
                <strong>{money(P[feature].price)}</strong>
              </span>
              <ArrowRight />
            </button>
            <div className="arrows">
              <button
                aria-label="Previous feature"
                onClick={() => setSlide((slide + 2) % 3)}
              >
                <ChevronLeft />
              </button>
              <button
                aria-label="Next feature"
                onClick={() => setSlide((slide + 1) % 3)}
              >
                <ChevronRight />
              </button>
            </div>
          </section>
        )}
        <div id="catalog" />
        <div className="row">
          <h2>
            {saved
              ? "Saved products"
              : search
                ? "Search results"
                : "Explore products"}{" "}
            <small>{list.length}</small>
          </h2>
          <div className="tools">
            {discovery.toggle}
            <button className="mobileFilter" onClick={() => M("Filters")}>
              <SlidersHorizontal />
              Filters{number ? " (" + number + ")" : ""}
            </button>
            {toolbar}
          </div>
        </div>
        <div className="tabs">
          {[LayoutGrid, Smartphone, Headphones, Laptop, AudioLines].map(
            (Icon, i) => (
              <button
                key={i}
                className={cat === i ? "active" : ""}
                onClick={() => C(i)}
              >
                <Icon />
                {cats[i]}
              </button>
            ),
          )}
        </div>
        {!saved && discovery.strip}
        {tags}
        <div className={open ? "shelf expanded" : "shelf"}>
          {open && <div className="rail">{panel}</div>}
          <div className="results">
            <div className="grid">
              {list.map(({ id: i, name, brand, price, spec, c }) => (
                <article key={i}>
                  <div className="tile">
                    <button
                      className="pic"
                      onClick={() => {
                        D(i);
                        M("Product details");
                      }}
                    >
                      {photo(i)}
                    </button>
                    <button
                      className="heart"
                      aria-label={"Save " + name}
                      onClick={() => F(toggle(fav, i))}
                    >
                      <Heart fill={fav.includes(i) ? "#7047ef" : "none"} />
                    </button>
                    <button className="check" onClick={() => compare(i)}>
                      <i className={cmp.includes(i) ? "on" : ""}>
                        {cmp.includes(i) && <Check />}
                      </i>
                      Compare
                    </button>
                  </div>
                  <small>{brand}</small>
                  <h3 onClick={() => show(i)}>{name}</h3>
                  <p>
                    {spec[c === 1 ? 2 : 0]} · {spec[c === 3 ? 1 : 3]}
                  </p>
                  <Rating id={i} />
                  <strong>{money(price)}</strong>
                  {actions(i)}
                </article>
              ))}
            </div>
            {!list.length && (
              <p>
                No matching products.{" "}
                <button onClick={reset}>View all products</button>
              </p>
            )}
          </div>
        </div>
        <footer>Sample catalogue · Test checkout only</footer>
      </main>
      {!!cmp.length && (
        <aside>
          {cmp.length} of 3 selected
          <button className="primary" onClick={() => M("Compare")}>
            Compare <ArrowRight />
          </button>
          <button onClick={() => A([])}>
            <X />
          </button>
        </aside>
      )}
      {modal && (
        <div className="shade" onClick={() => !busy && M("")}>
          <div
            role="dialog"
            aria-modal="true"
            className={
              modal === "Filters"
                ? "box drawer"
                : ["Compare", "Cart", "Checkout", "Review order"].includes(
                      modal,
                    )
                  ? "box wide"
                  : "box"
            }
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row">
              <h2>{cartMode ? "Shopping cart (" + count + ")" : modal}</h2>
              <button aria-label="Close" disabled={busy} onClick={() => M("")}>
                <X />
              </button>
            </div>
            {modal === "Filters" && (
              <>
                {panel}
                <button className="primary apply" onClick={() => M("")}>
                  Show {list.length} results
                </button>
              </>
            )}
            {modal === "Product details" && (
              <>
                {photo(detail)}
                <h2>
                  {p.brand} {p.name}
                </h2>
                <Rating id={p.id} />
                <strong>{money(p.price)}</strong>
                {p.spec.map((v, j) => (
                  <p key={j}>
                    {labels[p.c][j]} · {v}
                  </p>
                ))}
                <button
                  onClick={() => {
                    if (!cmp.includes(detail) && cmp.length < 3)
                      A([...cmp, detail]);
                    M("Compare");
                  }}
                >
                  <Columns2 />
                  Compare models
                </button>
                {actions(detail)}
              </>
            )}
            {modal === "Compare" && (
              <CompareView
                ids={cmp}
                change={A}
                photo={photo}
                actions={actions}
              />
            )}
            {(cartMode || review || modal === "Checkout") &&
              (ids.length ? (
                <div className="purchase">
                  <div>
                    {cartMode ? (
                      <>
                        {ids.map((i) => (
                          <div className="cartrow" key={i}>
                            <button className="thumb" onClick={() => show(i)}>
                              {photo(i)}
                            </button>
                            <div>
                              <small>{P[i].brand}</small>
                              <h3>{P[i].name}</h3>
                              <p>{P[i].spec.join(" · ")}</p>
                              <div className="step">
                                <button
                                  aria-label="Decrease quantity"
                                  disabled={items[i] === 1}
                                  onClick={() => qty(i, items[i] - 1)}
                                >
                                  <Minus />
                                </button>
                                {items[i]}
                                <button
                                  aria-label="Increase quantity"
                                  disabled={items[i] >= 10}
                                  onClick={() => qty(i, items[i] + 1)}
                                >
                                  <Plus />
                                </button>
                              </div>
                            </div>
                            <div className="right">
                              <strong>{money(P[i].price * items[i])}</strong>
                              <button
                                className="primary"
                                onClick={() => checkout(i, true)}
                              >
                                Buy Now
                              </button>
                            </div>
                            <div className="links">
                              <button onClick={() => saveLater(i)}>
                                <Heart />
                                Save for later
                              </button>
                              <button onClick={() => qty(i, 0)}>
                                <Trash2 />
                                Remove
                              </button>
                            </div>
                          </div>
                        ))}
                        <button className="back" onClick={reset}>
                          <ChevronLeft />
                          Continue shopping
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="steps">
                          <span className={!review ? "here" : ""}>
                            1. Delivery
                          </span>
                          <ChevronRight />
                          <span className={review ? "here" : ""}>
                            2. Review & place order
                          </span>
                        </div>
                        {!review ? (
                          <form
                            id="shipping"
                            onSubmit={(e) => {
                              e.preventDefault();
                              M("Review order");
                            }}
                          >
                            <div className="row">
                              <h3>Delivery address</h3>
                              <button
                                type="button"
                                onClick={() =>
                                  setAddress({
                                    name: "Demo Customer",
                                    phone: "9000000000",
                                    street: "12 Sample Street",
                                    city: "Warangal",
                                    state: "Telangana",
                                    pin: "506002",
                                  })
                                }
                              >
                                Use sample address
                              </button>
                            </div>
                            <p>
                              For demonstration only. Address details stay in
                              this tab.
                            </p>
                            <div className="fields">
                              {(
                                Object.keys(address) as (keyof typeof address)[]
                              ).map((key, j) => (
                                <label key={key}>
                                  {
                                    [
                                      "Full name",
                                      "Mobile number",
                                      "House number, street and locality",
                                      "City",
                                      "State",
                                      "PIN code",
                                    ][j]
                                  }
                                  <input
                                    required
                                    value={address[key]}
                                    autoComplete="off"
                                    inputMode={
                                      j === 1 || j === 5 ? "numeric" : "text"
                                    }
                                    maxLength={j === 1 ? 10 : j === 5 ? 6 : 100}
                                    pattern={
                                      j === 1
                                        ? "[6-9][0-9]{9}"
                                        : j === 5
                                          ? "[1-9][0-9]{5}"
                                          : ".*\\S.*"
                                    }
                                    title={
                                      j === 1
                                        ? "10-digit Indian mobile number"
                                        : j === 5
                                          ? "6-digit PIN code"
                                          : "Required"
                                    }
                                    onChange={(e) =>
                                      setAddress({
                                        ...address,
                                        [key]: e.target.value,
                                      })
                                    }
                                  />
                                </label>
                              ))}
                            </div>
                          </form>
                        ) : (
                          <>
                            <div className="row">
                              <h3>Deliver to {address.name}</h3>
                              <button
                                disabled={busy}
                                onClick={() => M("Checkout")}
                              >
                                Edit address
                              </button>
                            </div>
                            <p>
                              {address.street}, {address.city}, {address.state}{" "}
                              – {address.pin}
                              <br />
                              {address.phone}
                            </p>
                            {ids.map((i) => (
                              <div className="line" key={i}>
                                {photo(i)}
                                <div>
                                  {P[i].name}
                                  <p>Qty {items[i]}</p>
                                </div>
                                {money(items[i] * P[i].price)}
                              </div>
                            ))}
                          </>
                        )}
                        <h3>Payment method</h3>
                        <div className="options">
                          {Object.entries(methods)
                            .filter(([key]) => !review || key === method)
                            .map(([key, title]) => (
                              <label
                                key={key}
                                className={method === key ? "selected" : ""}
                              >
                                <input
                                  type="radio"
                                  name="paymethod"
                                  checked={method === key}
                                  disabled={
                                    review ||
                                    busy ||
                                    (key === "razorpay" && !gateway)
                                  }
                                  onChange={() => {
                                    setMethod(key);
                                    setProof(null);
                                    O(crypto.randomUUID());
                                    E("");
                                  }}
                                />
                                <span>
                                  {title}
                                  <small>
                                    {key === "cod"
                                      ? "Demo order without online payment"
                                      : key === "sim"
                                        ? "Try a successful or failed payment without a gateway"
                                        : gateway
                                          ? "Online test payment via Razorpay"
                                          : "Unavailable until test keys are configured"}
                                  </small>
                                </span>
                              </label>
                            ))}
                        </div>
                        {fromCart && (
                          <button
                            disabled={busy}
                            className="back"
                            onClick={() => M("Cart")}
                          >
                            <ChevronLeft />
                            Return to cart
                          </button>
                        )}
                      </>
                    )}
                  </div>
                  <div key={modal} className="summary">
                    <h3>Order summary</h3>
                    {!cartMode &&
                      !review &&
                      ids.map((i) => (
                        <div key={i} className="row">
                          <span>
                            {P[i].name} × {items[i]}
                          </span>
                          {money(items[i] * P[i].price)}
                        </div>
                      ))}
                    <div className="row">
                      Subtotal (
                      {Object.values(items).reduce((a, b) => a + b, 0)}{" "}
                      {ids.length === 1 && items[ids[0]] === 1
                        ? "item"
                        : "items"}
                      )<span>{money(sum)}</span>
                    </div>
                    <div className="row">
                      Delivery<span className="free">Free</span>
                    </div>
                    <div className="row total">
                      Total<strong>{money(sum)}</strong>
                    </div>
                    {cartMode ? (
                      <button className="primary" onClick={() => checkout()}>
                        Checkout all <ArrowRight />
                      </button>
                    ) : review ? (
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={() => {
                          if (method === "sim") {
                            E("");
                            M("Simulate payment");
                          } else submit();
                        }}
                      >
                        {busy
                          ? "Processing…"
                          : method === "cod"
                            ? "Place Order"
                            : proof
                              ? "Verify payment"
                              : "Pay Now"}
                        <ArrowRight />
                      </button>
                    ) : (
                      <button className="primary" type="submit" form="shipping">
                        Review order <ArrowRight />
                      </button>
                    )}
                    <p>Demo checkout. No payment or shipment will be made.</p>
                    {error && <p role="alert">{error}</p>}
                  </div>
                </div>
              ) : (
                <div className="empty">
                  <ShoppingCart />
                  <h3>Your cart is empty</h3>
                  <button className="primary" onClick={reset}>
                    Explore products
                  </button>
                </div>
              ))}
            {modal === "Simulate payment" && (
              <div className="empty">
                <h2>{money(sum)}</h2>
                <p>Local simulation only. No payment details required.</p>
                <button className="primary" disabled={busy} onClick={submit}>
                  {busy ? "Processing…" : "Simulate success"}
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    E("Simulated payment failed. Your cart is unchanged.");
                    M("Review order");
                  }}
                >
                  Simulate failure
                </button>
                <button disabled={busy} onClick={() => M("Review order")}>
                  Back to review
                </button>
                {error && <p role="alert">{error}</p>}
              </div>
            )}
            {modal === "Demo invoice" && invoice && (
              <div className="paper">
                <h2>Prism</h2>
                <p>
                  Demo invoice · {invoice.date}
                  <br />
                  Order #{invoice.order.slice(0, 8).toUpperCase()}
                  <br />
                  {methods[invoice.method || "cod"]} {invoice.payment}
                </p>
                {Object.entries(invoice.items).map(([k, q]) => (
                  <div className="line" key={k}>
                    <div>
                      {P[+k].name} × {Number(q)}
                    </div>
                    {money(P[+k].price * Number(q))}
                  </div>
                ))}
                <h3>Total {money(invoice.sum)}</h3>
                <p>Sample transaction only. No funds collected.</p>
                <button className="primary" onClick={() => window.print()}>
                  Print / Save PDF
                </button>
                <button onClick={() => M("Orders")}>Back to orders</button>
              </div>
            )}
            {modal === "Order placed" && (
              <div className="empty">
                <CheckCircle2 />
                <h2>Thank you, {address.name}!</h2>
                <p>
                  Demo order #{order.slice(0, 8).toUpperCase()} confirmed.
                  <br />
                  Total {money(sum)} · No payment taken.
                  <br />
                  {methods[method]} {history[0]?.payment}
                </p>
                <button onClick={() => printInvoice(history[0])}>
                  View invoice
                </button>
                <button className="primary" onClick={() => M("Orders")}>
                  View orders
                </button>
                <button onClick={reset}>Continue shopping</button>
              </div>
            )}
            {modal === "Orders" && (
              <>
                {!history.length && <p>No orders on this device yet.</p>}
                {history.map((h) => (
                  <div className="receipt" key={h.order}>
                    <small>{h.date} · Demo order</small>
                    <h3>
                      #{h.order.slice(0, 8).toUpperCase()} · {money(h.sum)}
                    </h3>
                    <p>
                      {methods[h.method || "cod"]} {h.payment}
                    </p>
                    <button onClick={() => printInvoice(h)}>
                      View invoice
                    </button>
                    {Object.keys(h.items).map((i) => (
                      <div key={i} className="line">
                        {photo(+i)}
                        {P[+i].name} × {h.items[i]}
                      </div>
                    ))}
                    <button
                      onClick={() => {
                        const next = { ...cart };
                        for (const i of Object.keys(h.items))
                          next[+i] = Math.min(10, (next[+i] || 0) + h.items[i]);
                        B(next);
                        M("Cart");
                      }}
                    >
                      Add to cart again <ArrowRight />
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
