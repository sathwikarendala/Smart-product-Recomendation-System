"""Content-based recommender using TF-IDF and cosine similarity."""
import re
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

def product_text(p):
    parts = [p["name"], p["brand"], p["category"], p["category"], p["description"],
             *p["specs"].values(), *p["features"]]
    return re.sub(r"[^a-z0-9\s]", " ", " ".join(parts).lower())

class Recommender:
    def __init__(self, products):
        self.products = products
        self.index = {p["id"]: i for i, p in enumerate(products)}
        matrix = TfidfVectorizer(stop_words="english").fit_transform(product_text(p) for p in products)
        self.similarity = cosine_similarity(matrix)

    def recommend(self, product_id, k=5):
        if product_id not in self.index:
            return []
        i = self.index[product_id]
        ranked = sorted(enumerate(self.similarity[i]), key=lambda x: x[1], reverse=True)
        return [{**self.products[j], "similarity": round(float(s) * 100, 1)}
                for j, s in ranked if j != i][:k]
