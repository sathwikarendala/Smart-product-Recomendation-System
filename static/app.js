const app = document.getElementById("app");
const inr = n => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const buyUrl = p => `https://www.amazon.in/s?k=${encodeURIComponent(p.brand + " " + p.name)}`;

const store = {
  get: k => JSON.parse(localStorage.getItem(k) || "[]"),
  set: (k, v) => { localStorage.setItem(k, JSON.stringify(v)); updateCounts(); },
};
function updateCounts() {
  document.getElementById("cartCount").textContent = store.get("cart").length;
  document.getElementById("cmpCount").textContent = store.get("compare").length;
}
function addToCart(id) { const c = store.get("cart"); if (!c.includes(id)) store.set("cart", [...c, id]); alert("Added to cart"); }
function toggleCompare(id) {
  let c = store.get("compare");
  if (c.includes(id)) c = c.filter(x => x !== id);
  else if (c.length >= 3) return alert("You can compare up to 3 products");
  else c.push(id);
  store.set("compare", c); route();
}

async function api(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error((await res.json()).error || "Request failed");
  return res.json();
}

const productImage = (p, eager = false) => `<img src="/static/products/${p.id}.jpg" alt="${esc(p.name)} — model-inspired illustration" width="816" height="816" loading="${eager ? "eager" : "lazy"}" decoding="async">`;

function card(p) {
  const cmp = store.get("compare").includes(p.id);
  return `<article class="card"><a href="#product/${p.id}" class="thumb">${productImage(p)}</a>
    <div class="body"><span class="meta">${esc(p.category)} · ${esc(p.brand)}</span>
    <a href="#product/${p.id}" class="name">${esc(p.name)}</a><strong>${inr(p.price)}</strong>
    ${p.similarity !== undefined ? `<span class="sim">Content similarity: <b>${p.similarity}%</b></span>` : ""}
    <div class="actions"><button class="btn" onclick="addToCart(${p.id})">Add to cart</button>
    <button class="btn ghost" onclick="toggleCompare(${p.id})">${cmp ? "✓ Comparing" : "Compare"}</button></div></div></article>`;
}

const filters = { q: "", category: "", max_price: "", sort: "" };
async function renderHome() {
  const cats = await api("/api/categories");
  app.innerHTML = `<h1>Find the right product, faster.</h1>
    <p style="color:var(--muted)">Open any product to see five similar items picked by a TF-IDF machine learning model.</p>
    <div class="filters"><input id="q" placeholder="Search by name, brand or keyword…" value="${esc(filters.q)}">
    <input id="max" type="number" min="0" placeholder="Max price ₹" value="${esc(filters.max_price)}">
    <select id="sort"><option value="">Sort: Default</option><option value="asc">Price: Low to high</option><option value="desc">Price: High to low</option></select></div>
    <div class="chips">${["", ...cats].map(c => `<button class="chip ${filters.category === c ? "on" : ""}" data-c="${esc(c)}">${esc(c || "All")}</button>`).join("")}</div>
    <div id="results"></div>`;
  document.getElementById("sort").value = filters.sort;
  const reload = () => loadResults();
  document.getElementById("q").oninput = e => { filters.q = e.target.value; reload(); };
  document.getElementById("max").oninput = e => { filters.max_price = e.target.value; reload(); };
  document.getElementById("sort").onchange = e => { filters.sort = e.target.value; reload(); };
  document.querySelectorAll(".chip").forEach(b => b.onclick = () => { filters.category = b.dataset.c; renderHome(); });
  loadResults();
}
async function loadResults() {
  const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
  const list = await api("/api/products?" + params);
  document.getElementById("results").innerHTML = list.length
    ? `<p class="meta">${list.length} products</p><div class="grid">${list.map(card).join("")}</div>`
    : `<div class="empty">No products match your search. Try a different keyword or clear the filters.</div>`;
}

async function renderProduct(id) {
  const [p, recs] = await Promise.all([api(`/api/products/${id}`), api(`/api/recommend/${id}`)]);
  app.innerHTML = `<a href="#home" class="meta">← All products</a><div class="detail" style="margin-top:16px">
    <div class="thumb">${productImage(p, true)}</div><div><span class="meta">${esc(p.category)} · ${esc(p.brand)}</span>
    <h1>${esc(p.name)}</h1><h2>${inr(p.price)}</h2><p style="color:var(--muted)">${esc(p.description)}</p>
    <table>${Object.entries(p.specs).map(([k, v]) => `<tr><td style="color:var(--muted)">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table>
    <ul>${p.features.map(f => `<li>${esc(f)}</li>`).join("")}</ul>
    <div class="actions"><button class="btn" onclick="addToCart(${p.id})">Add to cart</button>
    <a class="btn ghost" target="_blank" rel="noopener" href="${buyUrl(p)}">Buy on Amazon ↗</a></div></div></div>
    <h2 style="margin-top:48px">Recommended for you</h2><p class="meta">Top 5 by TF-IDF cosine similarity</p>
    <div class="grid">${recs.map(card).join("")}</div>`;
}

async function renderCompare() {
  const ids = store.get("compare");
  if (ids.length < 2) { app.innerHTML = `<div class="empty"><h1>Compare products</h1>Select 2 or 3 products with "Compare". (${ids.length} selected)</div>`; return; }
  const items = await api("/api/compare?ids=" + ids.join(","));
  const min = Math.min(...items.map(p => p.price));
  const keys = [...new Set(items.flatMap(p => Object.keys(p.specs)))];
  const rows = [["Category", p => p.category], ["Brand", p => p.brand], ...keys.map(k => [k, p => p.specs[k] || "—"]), ["Key features", p => p.features.join(", ")]];
  app.innerHTML = `<h1>Compare products</h1><div class="scroll"><table>
    <tr><th></th>${items.map(p => `<th><div class="product-mini">${productImage(p)}</div><a class="name" href="#product/${p.id}">${esc(p.name)}</a> <button class="btn ghost" onclick="toggleCompare(${p.id})">remove</button></th>`).join("")}</tr>
    <tr><td>Price</td>${items.map(p => `<td>${inr(p.price)} ${p.price === min ? "<b>Lowest</b>" : `<span class="meta">+${inr(p.price - min)}</span>`}</td>`).join("")}</tr>
    ${rows.map(([label, get]) => { const v = items.map(get); const d = new Set(v).size > 1;
      return `<tr><td style="color:var(--muted)">${esc(label)}</td>${v.map(x => `<td class="${d ? "diff" : ""}">${esc(x)}</td>`).join("")}</tr>`; }).join("")}
    </table></div><p class="meta">Shaded rows show where products differ.</p>`;
}

async function renderCart() {
  const ids = store.get("cart");
  const items = await Promise.all(ids.map(id => api(`/api/products/${id}`)));
  const total = items.reduce((s, p) => s + p.price, 0);
  app.innerHTML = `<h1>Your cart</h1>` + (items.length ? `<div class="scroll"><table>${items.map(p => `<tr>
    <td><div class="product-mini">${productImage(p)}</div><a class="name" href="#product/${p.id}">${esc(p.name)}</a><div class="meta">${esc(p.category)}</div></td><td>${inr(p.price)}</td>
    <td><a target="_blank" rel="noopener" href="${buyUrl(p)}">Buy ↗</a></td><td><button class="btn ghost" onclick="removeFromCart(${p.id})">Remove</button></td></tr>`).join("")}</table></div>
    <div class="total"><span>${items.length} item(s)</span><b>Total: ${inr(total)}</b></div>` : `<div class="empty">Your cart is empty.</div>`);
}
function removeFromCart(id) { store.set("cart", store.get("cart").filter(x => x !== id)); renderCart(); }

function renderAbout() {
  app.innerHTML = `<h1>About Findly</h1><p>Findly is a product recommendation and comparison platform. It links to stores to buy and does not process payments.</p>
    <h2>How recommendations work</h2><ol><li>Combine name, brand, category, description, specs and features into text.</li>
    <li>Clean the text and remove English stop words.</li><li>Convert to TF-IDF vectors (scikit-learn TfidfVectorizer).</li>
    <li>Compute cosine similarity between every pair of products.</li><li>Show the top five, excluding the selected product.</li></ol>`;
}

async function route() {
  const [page, id] = location.hash.slice(1).split("/");
  try {
    if (page === "product") await renderProduct(Number(id));
    else if (page === "compare") await renderCompare();
    else if (page === "cart") await renderCart();
    else if (page === "about") renderAbout();
    else await renderHome();
  } catch (err) { app.innerHTML = `<div class="empty">${esc(err.message)}</div>`; }
  updateCounts();
}
window.addEventListener("hashchange", route);
route();
