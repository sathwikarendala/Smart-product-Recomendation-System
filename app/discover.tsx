import { useState, useEffect, useRef } from "react";
import { Search, History, X, Sparkles, Plus, Replace } from "lucide-react";
import { products as P, cats, labels } from "./data";
import type { ReactNode } from "react";
type Item = (typeof P)[number];
type RecordItem = { text: string; count: number; budget: number };
type ImageFn = (id: number) => ReactNode;
const money = (n: number) => "₹" + n.toLocaleString("en-IN");
const aliases = [
  "",
  "mobile mobiles phones smartphone cellphone",
  "headset headphones over ear",
  "notebook computer laptops",
  "earphones buds earbuds tws",
  "clothes apparel fashion",
  "accessory accessories fashion",
  "shoes footwear accessories",
  "sport sports equipment",
  "audio speakers",
];
const normalize = (x: string) =>
  x
    .toLowerCase()
    .replace(/t[ -]?shirts?\b/g, "tshirt")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function query(raw: string) {
  let max = Infinity,
    min = 0;
  const text = raw
    .toLowerCase()
    .replace(
      /(under|below|upto|up to|above|over)\s*(?:₹|rs\.?|inr)?\s*([\d,]+)\s*(k)?\b/g,
      (_, op, n, k) => {
        let value = Number(n.replaceAll(",", "")) * (k ? 1000 : 1);
        if (["above", "over"].includes(op)) min = value;
        else max = value;
        return " ";
      },
    );
  const words = normalize(text).split(" ").filter(Boolean);
  return {
    max,
    min,
    match: (p: Item) => {
      const hay = normalize(
        [
          p.brand,
          p.name,
          cats[p.c],
          aliases[p.c],
          ...p.spec,
          p.id === 39 ? "dresses" : "",
          p.id === 37 ? "t shirt tees" : "",
        ].join(" "),
      );
      return (
        p.price <= max &&
        p.price >= min &&
        words.every(
          (w) =>
            hay.includes(w) ||
            (w.length > 3 && w.endsWith("s") && hay.includes(w.slice(0, -1))),
        )
      );
    },
  };
}
export function useDiscovery(
  search: string,
  update: (v: string) => void,
  photo: ImageFn,
  show: (i: number) => void,
) {
  const [records, set] = useState<RecordItem[]>([]),
    [visible, open] = useState(false),
    [rec, recommend] = useState(false),
    [tracking, track] = useState(true);
  const ref = useRef<HTMLDivElement>(null),
    dirty = useRef(false);
  useEffect(() => {
    set(JSON.parse(localStorage.prismQueries || "[]"));
    track(localStorage.prismTrack !== "off");
  }, []);
  function save(arr: RecordItem[]) {
    set(arr);
    localStorage.prismQueries = JSON.stringify(arr);
  }
  function commit(raw: string, close = true) {
    const text = raw.trim().replace(/\s+/g, " ");
    dirty.current = false;
    if (close) open(false);
    if (!text || !tracking) return;
    const q = query(text),
      prices = P.filter(q.match)
        .map((p) => p.price)
        .sort((a, b) => a - b);
    const prev = records.find(
      (r) => r.text.toLowerCase() === text.toLowerCase(),
    );
    const budget = isFinite(q.max)
      ? q.max
      : prices[Math.floor(prices.length / 2)] || 0;
    save(
      [
        { text, count: (prev?.count || 0) + 1, budget },
        ...records.filter((r) => r !== prev),
      ].slice(0, 20),
    );
  }
  function run(text: string) {
    update(text);
    commit(text);
    window.scrollTo(0, 0);
  }
  const suggestions = P.filter(query(search).match).slice(0, 5);
  const signals = records
    .map((r, j) => {
      const q = query(r.text),
        hits = P.filter(q.match);
      return { ...r, q, hits, w: (1 + Math.log2(r.count)) / (1 + j * 0.14) };
    })
    .filter((r) => r.hits.length);
  const picks = P.map((p) => {
    let score = 0,
      reason = "",
      best = 0;
    for (const r of signals) {
      const direct = r.q.match(p);
      if (!direct && !r.hits.some((h) => h.c === p.c)) continue;
      if (p.price > r.q.max || p.price < r.q.min) continue;
      const affinity =
        Math.min(p.price, r.budget) / Math.max(p.price, r.budget);
      const points = r.w * (direct ? 2 : 0.65) * (0.35 + affinity);
      score += points;
      if (points > best) {
        best = points;
        reason = r.text;
      }
    }
    return { p, score, reason };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
  const field = (
    <div
      className="finder"
      ref={ref}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          if (dirty.current) commit(search);
          open(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") open(false);
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(search);
        }}
      >
        <input
          type="search"
          maxLength={70}
          aria-label="Search products"
          value={search}
          onFocus={() => open(true)}
          onClick={() => open(true)}
          onChange={(e) => {
            dirty.current = true;
            update(e.target.value);
            open(true);
          }}
          placeholder="Search products, brands or a budget"
        />
        {search && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              dirty.current = false;
              update("");
              open(false);
            }}
          >
            <X />
          </button>
        )}
        <button aria-label="Search" type="submit">
          <Search />
        </button>
      </form>
      {visible && (
        <div className="suggest">
          {search.trim() && (
            <>
              <button onClick={() => run(search)}>
                <Search />
                Search for “{search}”
              </button>
              {suggestions.map((p) => (
                <button key={p.id} onClick={() => run(p.name)}>
                  {photo(p.id)}
                  {p.name}
                  <em>{money(p.price)}</em>
                </button>
              ))}
            </>
          )}
          <div className="row">
            <strong>Search history</strong>
            {records.length > 0 && (
              <button
                onClick={() => {
                  dirty.current = false;
                  save([]);
                }}
              >
                Clear all
              </button>
            )}
          </div>
          {!records.length && (
            <p>
              {tracking
                ? "Try “laptops under 80000” or “clothing”."
                : "History is paused."}
            </p>
          )}
          {records.map((r) => (
            <div className="recent" key={r.text}>
              <button onClick={() => run(r.text)}>
                <History />
                {r.text}
                <em>×{r.count}</em>
              </button>
              <button
                aria-label={"Forget " + r.text}
                onClick={() => save(records.filter((x) => x !== r))}
              >
                <X />
              </button>
            </div>
          ))}
          <button
            onClick={() => {
              localStorage.prismTrack = tracking ? "off" : "on";
              track(!tracking);
            }}
          >
            {tracking ? "Pause" : "Resume"} history on this device
          </button>
        </div>
      )}
    </div>
  );
  const toggle = (
    <button
      className={"recommend " + (rec ? "chosen" : "")}
      aria-pressed={rec}
      onClick={() => recommend(!rec)}
    >
      <Sparkles />
      For you
    </button>
  );
  const strip = rec && (
    <div className="personal">
      <div className="row">
        <strong>Recommended for you</strong>
        <button
          aria-label="Hide recommendations"
          onClick={() => recommend(false)}
        >
          <X />
        </button>
      </div>
      <p>
        {picks.length
          ? "Based on your recent searches, search frequency and price range."
          : "Search for products to personalise this list. Try “headphones under 30000”."}
      </p>
      <div>
        {picks.map(({ p, reason }) => (
          <button key={p.id} onClick={() => show(p.id)}>
            {photo(p.id)}
            <div>
              {p.name}
              <strong>{money(p.price)}</strong>
              <small>From “{reason}”</small>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
  return { field, toggle, strip };
}
export function CompareView({
  ids,
  change,
  photo,
  actions,
}: {
  ids: number[];
  change: (ids: number[]) => void;
  photo: ImageFn;
  actions: ImageFn;
}) {
  const [slot, pick] = useState<number | null>(
      ids.length < 2 ? ids.length : null,
    ),
    [term, type] = useState(""),
    [diff, filter] = useState(false);
  const cost = Math.min(...ids.map((i) => P[i].price));
  const options = P.filter(
    (p) => !ids.includes(p.id) && query(term).match(p),
  ).sort((a, b) => Number(b.c === P[ids[0]]?.c) - Number(a.c === P[ids[0]]?.c));
  function select(j: number | null) {
    type("");
    pick(j);
  }
  const fields = [...new Set(ids.flatMap((i) => labels[P[i].c]))];
  const val = (i: number, key: string) =>
    P[i].spec[labels[P[i].c].indexOf(key)] || "—";
  return (
    <div className="matchup">
      <div className="row">
        <p>Choose up to three products to compare.</p>
        {ids.length > 0 && (
          <button
            onClick={() => {
              change([]);
              select(0);
            }}
          >
            Start over
          </button>
        )}
      </div>
      <div className="slots">
        {[0, 1, 2].map((j) => {
          const p = P[ids[j]];
          return p ? (
            <div className={slot === j ? "editing" : ""} key={j}>
              <button
                className="del"
                aria-label={"Remove " + p.name}
                onClick={() => {
                  change(ids.filter((i) => i !== p.id));
                  select(ids.length <= 2 ? ids.length - 1 : null);
                }}
              >
                <X />
              </button>
              {photo(p.id)}
              <small>{p.brand}</small>
              <h3>{p.name}</h3>
              <strong>{money(p.price)}</strong>
              <p>
                {ids.length === 1
                  ? "Selected"
                  : p.price === cost
                    ? "Lowest price"
                    : money(p.price - cost) + " more"}
              </p>
              <button onClick={() => select(j)}>
                <Replace />
                Swap
              </button>
            </div>
          ) : (
            <button
              className="addModel"
              key={j}
              onClick={() => select(ids.length)}
            >
              <Plus />
              Add product
            </button>
          );
        })}
      </div>
      {slot !== null && (
        <div className="chooser">
          <div className="row">
            <Search />
            <input
              aria-label="Find a model"
              placeholder="Find a model by name or brand"
              value={term}
              onChange={(e) => type(e.target.value)}
            />
            {ids.length > 0 && (
              <button onClick={() => select(null)}>Done</button>
            )}
          </div>
          <div>
            {options.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  const next = ids.slice();
                  next[slot] = p.id;
                  change(next);
                  select(next.length < 2 ? next.length : null);
                }}
              >
                {photo(p.id)}
                <div>
                  {p.name}
                  <small>{money(p.price)}</small>
                </div>
                <Plus />
              </button>
            ))}
            {!options.length && <p>No other models match this search.</p>}
          </div>
        </div>
      )}
      {ids.length > 1 && (
        <>
          <div className="row">
            <h3>Specifications</h3>
            <label className="diff">
              <input
                type="checkbox"
                checked={diff}
                onChange={(e) => filter(e.target.checked)}
              />
              Differences only
            </label>
          </div>
          <div style={{ "--models": ids.length } as any}>
            {fields.map((k) => {
              const different = new Set(ids.map((i) => val(i, k))).size > 1;
              return !different && diff ? null : (
                <div className={"specrow " + (different ? "vary" : "")} key={k}>
                  <small>{k}</small>
                  <div>
                    {ids.map((i) => (
                      <div key={i}>{val(i, k)}</div>
                    ))}
                  </div>
                </div>
              );
            })}
            {diff &&
              fields.every(
                (k) => new Set(ids.map((i) => val(i, k))).size === 1,
              ) && <p>These specifications match.</p>}
            <div className="modelActions">
              {ids.map((i) => (
                <div key={i}>
                  {P[i].name}
                  {actions(i)}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
