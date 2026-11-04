from flask import Flask, jsonify, request, render_template, abort
from database import init_db, fetch_products
from recommender import Recommender

app = Flask(__name__)
init_db()
recommender = Recommender(fetch_products())

@app.get("/")
def home():
    return render_template("index.html")

@app.get("/api/products")
def products():
    """Search (q), filter (category, max_price) and sort (asc|desc)."""
    clauses, params = [], []
    if q := request.args.get("q", "").strip():
        for word in q.split()[:10]:
            clauses.append("(p.name || ' ' || p.brand || ' ' || c.name || ' ' || p.description) LIKE ?")
            params.append(f"%{word}%")
    if cat := request.args.get("category"):
        clauses.append("c.name = ?"); params.append(cat)
    if mp := request.args.get("max_price"):
        if not mp.isdigit():
            return jsonify(error="max_price must be a whole number"), 400
        clauses.append("p.price <= ?"); params.append(int(mp))
    where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
    sort = {"asc": " ORDER BY p.price ASC", "desc": " ORDER BY p.price DESC"}.get(request.args.get("sort"), " ORDER BY p.id")
    return jsonify(fetch_products(where + sort, params))

@app.get("/api/categories")
def categories():
    return jsonify(sorted({p["category"] for p in fetch_products()}))

@app.get("/api/products/<int:pid>")
def product(pid):
    rows = fetch_products("WHERE p.id = ?", (pid,))
    if not rows: abort(404)
    return jsonify(rows[0])

@app.get("/api/recommend/<int:pid>")
def recommend(pid):
    recs = recommender.recommend(pid)
    if not recs: return jsonify(error="Product not found"), 404
    return jsonify(recs)

@app.get("/api/compare")
def compare():
    try:
        ids = [int(x) for x in request.args.get("ids", "").split(",") if x][:3]
    except ValueError:
        return jsonify(error="ids must be integers"), 400
    if len(ids) < 2: return jsonify(error="Select 2 or 3 products"), 400
    marks = ",".join("?" * len(ids))
    return jsonify(fetch_products(f"WHERE p.id IN ({marks})", ids))

@app.errorhandler(404)
def not_found(_):
    return jsonify(error="Not found"), 404

if __name__ == "__main__":
    app.run(debug=True)
