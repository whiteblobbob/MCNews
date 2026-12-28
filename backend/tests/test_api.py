import os
import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

import numpy as np
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))
os.chdir(BACKEND_DIR)

from src import main  # noqa: E402


def dt(day):
    return datetime(2026, 1, day, tzinfo=timezone.utc)


def make_article(article_id, day, cluster_id):
    return {
        "id": article_id,
        "url": f"https://www.minecraft.net/en-us/article/{article_id}",
        "thumbnail_url": f"https://cdn.example.com/{article_id}.png",
        "title": f"Title {article_id}",
        "subheadline": f"Subheadline {article_id}",
        "content": f"Content {article_id}",
        "html_content": f"<p>HTML {article_id}</p>",
        "created_at": dt(day),
        "cluster_id": cluster_id,
    }


class FakeCursor:
    def __init__(self, db):
        self.db = db
        self.rows = []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def execute(self, sql, params=None):
        query = " ".join(sql.split())
        params = params or ()

        if query.startswith("SELECT id, name FROM clusters"):
            self.rows = [dict(c) for c in sorted(self.db.clusters, key=lambda c: c["id"])]
            return

        if query.startswith("SELECT id FROM articles WHERE cluster_id = %s"):
            self.rows = [
                {"id": a["id"]}
                for a in self.db.articles
                if a["cluster_id"] == params[0]
            ]
            return

        if query.startswith("SELECT COUNT(*) AS total FROM articles"):
            articles = self.db.articles
            if "WHERE cluster_id = %s" in query:
                articles = [a for a in articles if a["cluster_id"] == params[0]]
            self.rows = [{"total": len(articles)}]
            return

        if "FROM articles a" not in query:
            raise AssertionError(f"Unexpected SQL: {query}")

        cluster_names = {c["id"]: c["name"] for c in self.db.clusters}
        include_html = "a.html_content" in query
        rows = []
        for article in self.db.articles:
            row = {
                key: article[key]
                for key in (
                    "id",
                    "url",
                    "thumbnail_url",
                    "title",
                    "subheadline",
                    "content",
                    "created_at",
                    "cluster_id",
                )
            }
            if include_html:
                row["html_content"] = article["html_content"]
            row["cluster_name"] = cluster_names.get(article["cluster_id"])
            rows.append(row)

        if "WHERE a.id = ANY(%s)" in query:
            wanted = set(params[0])
            self.rows = [r for r in rows if r["id"] in wanted]
        elif "WHERE a.cluster_id = %s" in query:
            cluster_id = params[0]
            matched = [r for r in rows if r["cluster_id"] == cluster_id]
            matched.sort(key=lambda r: (-r["created_at"].timestamp(), r["id"]))
            if "LIMIT %s OFFSET %s" in query:
                page_size, offset = params[1], params[2]
                matched = matched[offset:offset + page_size]
            self.rows = matched
        elif "WHERE a.id = %s" in query:
            article_id = params[0]
            self.rows = [r for r in rows if r["id"] == article_id][:1]
        else:
            rows.sort(key=lambda r: (-r["created_at"].timestamp(), r["id"]))
            if "LIMIT 5" in query:
                rows = rows[:5]
            elif "LIMIT %s OFFSET %s" in query:
                page_size, offset = params[0], params[1]
                rows = rows[offset:offset + page_size]
            self.rows = rows

    def fetchall(self):
        return list(self.rows)

    def fetchone(self):
        return self.rows[0] if self.rows else None


class FakeConnection:
    def __init__(self, db):
        self.db = db
        self.closed = False

    def cursor(self, *args, **kwargs):
        return FakeCursor(self.db)

    def close(self):
        self.closed = True


class FakeDB:
    def __init__(self, articles=None, clusters=None):
        self.articles = articles or []
        self.clusters = clusters or []
        self.connections = []

    def connect(self):
        conn = FakeConnection(self)
        self.connections.append(conn)
        return conn


class FakeAnalyzer:
    def __call__(self, query):
        return query.lower().split()


class FakeScorer:
    def __init__(self, scores):
        self.scores = scores

    def get_scores(self, tokens):
        if not tokens:
            return np.zeros(len(self.scores), dtype=float)
        return np.array(self.scores, dtype=float)


def fake_bm25(scores):
    return {"analyzer": FakeAnalyzer(), "model": FakeScorer(scores)}


class BackendApiTestCase(unittest.TestCase):
    def setUp(self):
        clusters = [
            {"id": 1, "name": "Dungeons"},
            {"id": 0, "name": "Updates"},
        ]
        articles = [
            make_article("a1", 6, 0),
            make_article("a2", 5, None),
            make_article("a3", 4, 1),
            make_article("a4", 4, 0),
            make_article("a5", 3, 1),
            make_article("a6", 1, 1),
        ]
        self.db = FakeDB(articles=articles, clusters=clusters)
        self.client = TestClient(main.app)

        self.patches = [
            patch.object(main, "get_db", self.db.connect),
            patch.object(main, "bm25_model", fake_bm25([0.0] * 6)),
            patch.object(main, "model_ids", ["a1", "a2", "a3", "a4", "a5", "a6"]),
        ]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()
        self.client.close()
        self.assertTrue(all(conn.closed for conn in self.db.connections))

    def set_model(self, model_ids, scores):
        main.model_ids = model_ids
        main.bm25_model = fake_bm25(scores)

    # GET /
    def test_root_returns_five_latest_articles_with_cluster_name(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["success"])
        result = body["result"]

        self.assertEqual([r["id"] for r in result], ["a1", "a2", "a3", "a4", "a5"])
        self.assertNotIn("html_content", result[0])
        self.assertEqual(result[0]["cluster_id"], 0)
        self.assertEqual(result[0]["cluster_name"], "Updates")
        self.assertIsNone(result[1]["cluster_id"])
        self.assertIsNone(result[1]["cluster_name"])
        self.assertEqual(result[3]["cluster_name"], "Updates")

    def test_root_empty_database(self):
        self.db.articles = []
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["result"], [])

    # GET /articles
    def test_articles_returns_paginated_rows_with_metadata(self):
        response = self.client.get("/articles", params={"page": 1, "page_size": 2})
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["success"])
        self.assertEqual(body["page"], 1)
        self.assertEqual(body["page_size"], 2)
        self.assertEqual(body["total"], 6)
        self.assertEqual([r["id"] for r in body["result"]], ["a1", "a2"])
        self.assertNotIn("html_content", body["result"][0])
        self.assertEqual(body["result"][0]["cluster_name"], "Updates")

    def test_articles_second_and_last_pages(self):
        page2 = self.client.get("/articles", params={"page": 2, "page_size": 2}).json()
        page3 = self.client.get("/articles", params={"page": 3, "page_size": 2}).json()
        page4 = self.client.get("/articles", params={"page": 4, "page_size": 2}).json()

        self.assertEqual([r["id"] for r in page2["result"]], ["a3", "a4"])
        self.assertEqual([r["id"] for r in page3["result"]], ["a5", "a6"])
        self.assertEqual(page4["result"], [])
        self.assertEqual(page4["total"], 6)

    def test_articles_page_size_capped_at_ten(self):
        response = self.client.get("/articles", params={"page_size": 50})
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["page_size"], 10)
        self.assertEqual(len(body["result"]), 6)

    def test_articles_validation_for_page_and_page_size(self):
        for params in (
            {"page": 0},
            {"page": -1},
            {"page": "abc"},
            {"page_size": 0},
            {"page_size": -5},
            {"page_size": "abc"},
        ):
            with self.subTest(params=params):
                self.assertEqual(self.client.get("/articles", params=params).status_code, 422)

    def test_articles_empty_database(self):
        self.db.articles = []
        body = self.client.get("/articles").json()
        self.assertEqual(body["total"], 0)
        self.assertEqual(body["result"], [])

    # GET /clusters
    def test_clusters_sorted_by_id(self):
        response = self.client.get("/clusters")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["success"])
        self.assertEqual(
            body["result"],
            [{"id": 0, "name": "Updates"}, {"id": 1, "name": "Dungeons"}],
        )

    def test_clusters_empty_database(self):
        self.db.clusters = []
        response = self.client.get("/clusters")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["result"], [])

    # GET /clusters/{cluster_id}/articles
    def test_cluster_articles_sorted_and_include_cluster_fields(self):
        response = self.client.get("/clusters/1/articles")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["success"])
        self.assertEqual(body["page"], 1)
        self.assertEqual(body["page_size"], 10)
        self.assertEqual(body["total"], 3)
        result = body["result"]
        self.assertEqual([r["id"] for r in result], ["a3", "a5", "a6"])
        for row in result:
            self.assertEqual(row["cluster_id"], 1)
            self.assertEqual(row["cluster_name"], "Dungeons")
            self.assertNotIn("html_content", row)

    def test_cluster_articles_pagination(self):
        page1 = self.client.get("/clusters/1/articles", params={"page": 1, "page_size": 2}).json()
        page2 = self.client.get("/clusters/1/articles", params={"page": 2, "page_size": 2}).json()
        page3 = self.client.get("/clusters/1/articles", params={"page": 3, "page_size": 2}).json()

        self.assertEqual([r["id"] for r in page1["result"]], ["a3", "a5"])
        self.assertEqual([r["id"] for r in page2["result"]], ["a6"])
        self.assertEqual(page3["result"], [])
        for page in (page1, page2, page3):
            self.assertEqual(page["total"], 3)
            self.assertEqual(page["page_size"], 2)

    def test_cluster_articles_page_size_capped_at_ten(self):
        response = self.client.get("/clusters/1/articles", params={"page_size": 50})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["page_size"], 10)

    def test_cluster_articles_validation_for_page_params(self):
        for params in (
            {"page": 0},
            {"page": "abc"},
            {"page_size": 0},
            {"page_size": "abc"},
        ):
            with self.subTest(params=params):
                response = self.client.get("/clusters/1/articles", params=params)
                self.assertEqual(response.status_code, 422)

    def test_cluster_articles_unknown_cluster_returns_empty_list(self):
        response = self.client.get("/clusters/999/articles")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["total"], 0)
        self.assertEqual(body["result"], [])

    def test_cluster_articles_non_integer_cluster_id_returns_422(self):
        response = self.client.get("/clusters/not-an-int/articles")
        self.assertEqual(response.status_code, 422)

    # GET /articles/{id}
    def test_article_detail_returns_html_content_and_cluster_fields(self):
        response = self.client.get("/articles/a3")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["success"])
        result = body["result"]
        self.assertEqual(result["id"], "a3")
        self.assertEqual(result["html_content"], "<p>HTML a3</p>")
        self.assertEqual(result["cluster_id"], 1)
        self.assertEqual(result["cluster_name"], "Dungeons")

    def test_article_detail_without_cluster_has_null_cluster_name(self):
        response = self.client.get("/articles/a2")
        self.assertEqual(response.status_code, 200)
        result = response.json()["result"]
        self.assertIsNone(result["cluster_id"])
        self.assertIsNone(result["cluster_name"])

    def test_article_detail_missing_returns_404(self):
        response = self.client.get("/articles/does-not-exist")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json(), {"detail": "Article not found"})

    # GET /search
    def test_search_only_positive_scores_sorted_desc(self):
        self.set_model(
            ["a1", "a2", "a3", "a4", "a5", "a6"],
            [0.0, 2.5, 1.0, 0.0, 3.0, 0.5],
        )
        response = self.client.get("/search", params={"q": "deep freeze"})
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["success"])
        self.assertEqual(body["q"], "deep freeze")
        self.assertEqual(body["page"], 1)
        self.assertEqual(body["page_size"], 10)
        self.assertEqual(body["total"], 4)
        self.assertEqual([r["id"] for r in body["result"]], ["a5", "a2", "a3", "a6"])
        self.assertEqual([r["score"] for r in body["result"]], [3.0, 2.5, 1.0, 0.5])
        self.assertNotIn("html_content", body["result"][0])
        self.assertEqual(body["result"][0]["cluster_name"], "Dungeons")
        self.assertIsNone(body["result"][1]["cluster_name"])

    def test_search_missing_query_returns_422(self):
        response = self.client.get("/search")
        self.assertEqual(response.status_code, 422)

    def test_search_empty_query_returns_no_results(self):
        self.set_model(["a1", "a2"], [3.0, 1.0])
        response = self.client.get("/search", params={"q": ""})
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["total"], 0)
        self.assertEqual(body["result"], [])

    def test_search_no_matching_documents(self):
        self.set_model(["a1", "a2"], [0.0, 0.0])
        response = self.client.get("/search", params={"q": "unmatched"})
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["total"], 0)
        self.assertEqual(body["result"], [])

    def test_search_pagination(self):
        self.set_model(
            ["a1", "a2", "a3", "a4", "a5", "a6"],
            [0.5, 1.0, 1.5, 2.0, 2.5, 3.0],
        )

        page1 = self.client.get("/search", params={"q": "x", "page": 1, "page_size": 2}).json()
        page2 = self.client.get("/search", params={"q": "x", "page": 2, "page_size": 2}).json()
        page3 = self.client.get("/search", params={"q": "x", "page": 3, "page_size": 2}).json()
        page4 = self.client.get("/search", params={"q": "x", "page": 4, "page_size": 2}).json()

        self.assertEqual([r["id"] for r in page1["result"]], ["a6", "a5"])
        self.assertEqual([r["id"] for r in page2["result"]], ["a4", "a3"])
        self.assertEqual([r["id"] for r in page3["result"]], ["a2", "a1"])
        self.assertEqual(page4["result"], [])
        for page in (page1, page2, page3, page4):
            self.assertEqual(page["total"], 6)
            self.assertEqual(page["page_size"], 2)

    def test_search_page_size_capped_at_ten(self):
        model_ids = [f"doc-{i}" for i in range(15)]
        self.set_model(model_ids, list(range(15, 0, -1)))
        self.db.articles = [
            make_article(article_id, 28 - i, 0) for i, article_id in enumerate(model_ids)
        ]

        response = self.client.get("/search", params={"q": "x", "page_size": 50})
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["page_size"], 10)
        self.assertEqual(len(body["result"]), 10)
        self.assertEqual(body["total"], 15)

    def test_search_validation_for_page_and_page_size(self):
        for params in (
            {"q": "x", "page": 0},
            {"q": "x", "page": -1},
            {"q": "x", "page": "abc"},
            {"q": "x", "page_size": 0},
            {"q": "x", "page_size": -5},
            {"q": "x", "page_size": "abc"},
        ):
            with self.subTest(params=params):
                response = self.client.get("/search", params=params)
                self.assertEqual(response.status_code, 422)

    def test_search_skips_model_ids_missing_from_database(self):
        self.set_model(["ghost", "a1"], [5.0, 1.0])
        response = self.client.get("/search", params={"q": "x"})
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["total"], 2)
        self.assertEqual([r["id"] for r in body["result"]], ["a1"])

    def test_search_page_beyond_results(self):
        self.set_model(["a1"], [2.0])
        response = self.client.get("/search", params={"q": "x", "page": 99})
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["total"], 1)
        self.assertEqual(body["result"], [])

    def test_search_filter_by_cluster_id(self):
        self.set_model(
            ["a1", "a2", "a3", "a4", "a5", "a6"],
            [0.5, 4.0, 1.5, 2.0, 2.5, 3.0],
        )
        response = self.client.get("/search", params={"q": "x", "cluster_id": 1})
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["cluster_id"], 1)
        self.assertEqual(body["total"], 3)
        self.assertEqual([r["id"] for r in body["result"]], ["a6", "a5", "a3"])
        self.assertEqual([r["score"] for r in body["result"]], [3.0, 2.5, 1.5])

    def test_search_filter_by_cluster_id_with_pagination(self):
        self.set_model(
            ["a1", "a2", "a3", "a4", "a5", "a6"],
            [0.5, 4.0, 1.5, 2.0, 5.0, 3.0],
        )
        page1 = self.client.get(
            "/search",
            params={"q": "x", "cluster_id": 1, "page": 1, "page_size": 2},
        ).json()
        page2 = self.client.get(
            "/search",
            params={"q": "x", "cluster_id": 1, "page": 2, "page_size": 2},
        ).json()

        self.assertEqual([r["id"] for r in page1["result"]], ["a5", "a6"])
        self.assertEqual([r["id"] for r in page2["result"]], ["a3"])
        for page in (page1, page2):
            self.assertEqual(page["total"], 3)
            self.assertEqual(page["page_size"], 2)

    def test_search_filter_by_unknown_cluster_returns_empty(self):
        self.set_model(["a1", "a2"], [3.0, 1.0])
        response = self.client.get("/search", params={"q": "x", "cluster_id": 999})
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["total"], 0)
        self.assertEqual(body["result"], [])

    def test_search_filter_with_no_positive_scores(self):
        self.set_model(["a1", "a2"], [0.0, 0.0])
        body = self.client.get("/search", params={"q": "x", "cluster_id": 0}).json()
        self.assertEqual(body["total"], 0)
        self.assertEqual(body["result"], [])

    def test_search_filter_invalid_cluster_id_returns_422(self):
        for invalid in ("abc", "1.5", ""):
            with self.subTest(invalid=invalid):
                response = self.client.get("/search", params={"q": "x", "cluster_id": invalid})
                self.assertEqual(response.status_code, 422)

    def test_search_without_filter_has_null_cluster_id(self):
        self.set_model(["a1"], [2.0])
        body = self.client.get("/search", params={"q": "x"}).json()
        self.assertIsNone(body["cluster_id"])
        self.assertEqual(len(body["result"]), 1)

    def test_method_not_allowed_returns_405(self):
        self.assertEqual(self.client.post("/").status_code, 405)
        self.assertEqual(self.client.post("/clusters").status_code, 405)


if __name__ == "__main__":
    unittest.main()
