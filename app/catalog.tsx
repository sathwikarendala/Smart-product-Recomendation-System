import { query } from "./discover";
import { useState } from "react";
import { X, SlidersHorizontal } from "lucide-react";
import { products as P, cats, labels } from "./data";
type Product = (typeof P)[number];
const ratings = [4.7, 4.3, 4.8, 4.6, 4.5, 4.2, 4.9, 4.1, 3.9, 4.4, 4.7, 4.5];
const sales = [710, 430, 590, 920, 850, 215, 379, 673, 305, 189, 237, 267];
for (let i = 12; i < P.length; i++) {
  ratings.push((37 + ((i * 7) % 13)) / 10);
  sales.push(55 + ((i * 59) % 796));
}
const featureOrder = [
  0, 1, 2, 36, 3, 12, 42, 24, 30, 37, 4, 43, 18, 38, 25, 45, 13, 46, 31, 47, 5,
  48, 6, 39, 14, 40, 7, 41, 19, 44, 26, 49,
];
const rank = (i: number) =>
  featureOrder.includes(i) ? featureOrder.indexOf(i) : 100 + i;
const ranges: [number, number, string][] = [
  [0, 24999, "Under ₹25,000"],
  [25000, 49999, "₹25,000 – ₹49,999"],
  [50000, 99999, "₹50,000 – ₹99,999"],
  [100000, Infinity, "₹1,00,000 & above"],
];
const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");
export function Rating({ id }: { id: number }) {
  return (
    <div className="stars" title="Sample rating">
      <span>★</span> {ratings[id].toFixed(1)} <small> / 5</small>
    </div>
  );
}
export function useCatalog(search: string, saved: boolean, fav: number[]) {
  const [cat, setCat] = useState(0),
    [brands, setBrands] = useState<string[]>([]),
    [rating, rate] = useState(0),
    [values, setValues] = useState<Record<number, string[]>>({}),
    [min, lo] = useState(""),
    [max, hi] = useState(""),
    [sort, T] = useState(""),
    [open, flip] = useState(true);
  function C(i: number) {
    setCat(i);
    setValues({});
  }
  function price(a = "", b = "") {
    lo(a);
    hi(b);
  }
  function clear() {
    C(0);
    price();
    setBrands([]);
    rate(0);
  }
  const lower = Number(min),
    upper = max ? Number(max) : Infinity;
  const invalid =
    lower > upper ||
    lower < 0 ||
    upper < 0 ||
    !Number.isSafeInteger(lower) ||
    (!!max && !Number.isSafeInteger(upper));
  const parsed = query(search);
  const base = P.filter(
    (p) => (!saved || fav.includes(p.id)) && parsed.match(p),
  );
  function matches(p: Product, except = "") {
    return (
      (!cat || p.c === cat) &&
      (except === "brand" || !brands.length || brands.includes(p.brand)) &&
      (except === "rating" || ratings[p.id] >= rating) &&
      (except === "price" ||
        (!invalid && p.price >= lower && p.price <= upper)) &&
      Object.entries(values).every(
        ([j, v]) => j === except || !v.length || v.includes(String(p.spec[+j])),
      )
    );
  }
  const list = base
    .filter((p) => matches(p))
    .sort((a, b) =>
      sort === "low"
        ? a.price - b.price
        : sort === "high"
          ? b.price - a.price
          : sort === "rating"
            ? ratings[b.id] - ratings[a.id]
            : sort === "sales"
              ? sales[b.id] - sales[a.id]
              : sort === "new"
                ? b.id - a.id
                : rank(a.id) - rank(b.id),
    );
  const toggle = (arr: string[], v: string) =>
    arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
  const chips: { text: string; remove: () => void }[] = [];
  if (cat) chips.push({ text: cats[cat], remove: () => C(0) });
  brands.forEach((b) =>
    chips.push({ text: b, remove: () => setBrands(toggle(brands, b)) }),
  );
  if (min || max)
    chips.push({
      text: invalid
        ? "Invalid range"
        : max
          ? rupees(lower) + " – " + rupees(upper)
          : rupees(lower) + " & above",
      remove: () => price(),
    });
  if (rating) chips.push({ text: rating + " ★ & up", remove: () => rate(0) });
  function tick(j: number, v: string) {
    setValues({ ...values, [j]: toggle(values[j] || [], v) });
  }
  Object.entries(values).forEach(([j, arr]) =>
    arr.forEach((v) =>
      chips.push({
        text: labels[cat][+j] + ": " + v,
        remove: () => tick(+j, v),
      }),
    ),
  );
  function group(title: string, j = -1) {
    const brand = j === -1,
      field = (p: Product) => (brand ? p.brand : String(p.spec[j]));
    const options = [
      ...new Set(
        P.filter((p) =>
          brand ? !cat || cat === p.c || brands.includes(p.brand) : p.c === cat,
        ).map(field),
      ),
    ];
    if (options.length < 2) return null;
    return (
      <details key={title} open>
        <summary>{title}</summary>
        {options.map((v) => {
          const n = base.filter(
            (p) => matches(p, brand ? "brand" : String(j)) && field(p) === v,
          ).length;
          const checked = (brand ? brands : values[j] || []).includes(v);
          return (
            <label key={v}>
              <input
                type="checkbox"
                checked={checked}
                onChange={() =>
                  brand ? setBrands(toggle(brands, v)) : tick(j, v)
                }
              />
              {v}
              <em>{n}</em>
            </label>
          );
        })}
      </details>
    );
  }
  const panel = (
    <div className="facets">
      <div className="row">
        <strong>Refine results</strong>
        <button disabled={!chips.length} onClick={clear}>
          Clear all
        </button>
      </div>
      {group("Brand")}
      <details open>
        <summary>Price</summary>
        {ranges.map(([a, b, text]) => (
          <label key={a}>
            <input
              type="radio"
              checked={!!(min || max) && lower === a && upper === b}
              onChange={() =>
                price(a ? String(a) : "", isFinite(b) ? String(b) : "")
              }
            />
            {text}
          </label>
        ))}
        <div className="bounds">
          {["Min", "Max"].map((v, i) => (
            <label key={v}>
              ₹
              <input
                type="number"
                min="0"
                placeholder={v}
                aria-label={v + " price"}
                value={i ? max : min}
                onChange={(e) => (i ? hi : lo)(e.target.value)}
              />
            </label>
          ))}
        </div>
        {invalid && (
          <p role="alert">
            Use whole rupees and a maximum at least as high as the minimum.
          </p>
        )}
        {(min || max) && <button onClick={() => price()}>Reset price</button>}
      </details>
      <details open>
        <summary>Customer rating</summary>
        {[4.5, 4, 3].map((v) => (
          <label key={v}>
            <input
              type="radio"
              checked={rating === v}
              onChange={() => rate(v)}
            />
            <span className="gold">★</span>
            {v} & up
            <em>
              {
                base.filter((p) => matches(p, "rating") && ratings[p.id] >= v)
                  .length
              }
            </em>
          </label>
        ))}
        {rating > 0 && <button onClick={() => rate(0)}>Any rating</button>}
      </details>
      {cat > 0 && labels[cat].map((l, j) => group(l, j))}
    </div>
  );
  const toolbar = (
    <>
      <button
        className="desktopFilter"
        aria-expanded={open}
        onClick={() => flip(!open)}
      >
        <SlidersHorizontal />
        {open ? "Hide filters" : "Filters"}
        {chips.length ? " (" + chips.length + ")" : ""}
      </button>
      <label className="sorter">
        Sort by
        <select
          aria-label="Sort by"
          value={sort}
          onChange={(e) => T(e.target.value)}
        >
          <option value="">Featured</option>
          <option value="low">Price: Low to High</option>
          <option value="high">Price: High to Low</option>
          <option value="rating">Avg. Customer Review</option>
          <option value="new">Newest Arrivals</option>
          <option value="sales">Best Sellers</option>
        </select>
      </label>
    </>
  );
  const tags = (
    <div className="tags">
      {chips.map((c) => (
        <button key={c.text} onClick={c.remove}>
          {c.text}
          <X />
        </button>
      ))}
      {chips.length > 0 && <button onClick={clear}>Clear all</button>}
      <span aria-live="polite">
        {list.length} {list.length === 1 ? "result" : "results"} · Sample
        ratings & sales
      </span>
    </div>
  );
  return {
    list,
    cat,
    C,
    T,
    clear,
    open,
    panel,
    toolbar,
    tags,
    number: chips.length,
  };
}
