import json, sqlite3
from pathlib import Path

DB_PATH = Path(__file__).with_name("findly.db")

def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Create tables and load products.json once."""
    with get_conn() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL);
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY, name TEXT NOT NULL, brand TEXT, price INTEGER NOT NULL,
            description TEXT, specs TEXT, features TEXT,
            category_id INTEGER NOT NULL REFERENCES categories(id));
        """)
        if conn.execute("SELECT COUNT(*) FROM products").fetchone()[0]:
            return
        for p in json.loads(Path(__file__).with_name("products.json").read_text()):
            conn.execute("INSERT OR IGNORE INTO categories(name) VALUES (?)", (p["category"],))
            cat_id = conn.execute("SELECT id FROM categories WHERE name=?", (p["category"],)).fetchone()[0]
            conn.execute("INSERT INTO products VALUES (?,?,?,?,?,?,?,?)",
                (p["id"], p["name"], p["brand"], p["price"], p["description"],
                 json.dumps(p["specs"]), json.dumps(p["features"]), cat_id))

def row_to_dict(r):
    d = dict(r)
    d["specs"] = json.loads(d["specs"]); d["features"] = json.loads(d["features"])
    return d

def fetch_products(where="", params=()):
    sql = f"""SELECT p.id, p.name, p.brand, p.price, p.description, p.specs, p.features, c.name AS category
              FROM products p JOIN categories c ON c.id = p.category_id {where}"""
    with get_conn() as conn:
        return [row_to_dict(r) for r in conn.execute(sql, params)]
