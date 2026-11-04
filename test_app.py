import unittest
from app import app

class FindlyTests(unittest.TestCase):
    def setUp(self): self.c = app.test_client()
    def test_products(self): self.assertEqual(len(self.c.get("/api/products").json), 18)
    def test_search(self): self.assertTrue(all("Apple" == p["brand"] for p in self.c.get("/api/products?q=apple").json))
    def test_sort(self):
        prices = [p["price"] for p in self.c.get("/api/products?sort=asc").json]
        self.assertEqual(prices, sorted(prices))
    def test_recommend(self):
        recs = self.c.get("/api/recommend/1").json
        self.assertEqual(len(recs), 5); self.assertNotIn(1, [r["id"] for r in recs])
    def test_compare_validation(self): self.assertEqual(self.c.get("/api/compare?ids=1").status_code, 400)

if __name__ == "__main__": unittest.main()
