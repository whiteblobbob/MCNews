import os

import joblib
import numpy as np
import psycopg2
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from psycopg2.extras import RealDictCursor

load_dotenv()

app = FastAPI()

# load model bm25
bm25_model = dict(joblib.load("models/bm25_model.joblib"))
model_ids = bm25_model.get("indexes")


def get_db():
    return psycopg2.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        dbname=os.getenv("DB_NAME", "mcnews"),
        user=os.getenv("DB_USER", "postgres"),
        password=os.getenv("DB_PASSWORD", "postgres"),
    )


@app.get("/")
async def read_root():
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                """
                SELECT a.id, a.url, a.thumbnail_url, a.title, a.subheadline, a.content,
                       a.created_at, a.cluster_id, c.name AS cluster_name
                FROM articles a
                LEFT JOIN clusters c ON c.id = a.cluster_id
                ORDER BY a.created_at DESC, a.id ASC
                LIMIT 5
                """
            )
            return {"success": True, "result": cur.fetchall()}
    finally:
        conn.close()


@app.get("/search")
async def search(
    q: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1),
    cluster_id: int | None = Query(None),
):
    page_size = min(page_size, 10)
    tokenized_query = bm25_model["analyzer"](q)
    scores = bm25_model["model"].get_scores(tokenized_query)
    order = [
        (model_ids[i], float(scores[i]))
        for i in np.argsort(scores)[::-1]
        if scores[i] > 0
    ]

    if cluster_id is not None and order:
        conn = get_db()
        try:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    "SELECT id FROM articles WHERE cluster_id = %s",
                    (cluster_id,),
                )
                allowed_ids = {row["id"] for row in cur.fetchall()}
        finally:
            conn.close()
        order = [(doc_id, score) for doc_id, score in order if doc_id in allowed_ids]

    total = len(order)
    start = (page - 1) * page_size
    page_items = order[start:start + page_size]
    page_ids = [doc_id for doc_id, _ in page_items]

    docs = {}
    if page_ids:
        conn = get_db()
        try:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """
                    SELECT a.id, a.url, a.thumbnail_url, a.title, a.subheadline, a.content,
                           a.created_at, a.cluster_id, c.name AS cluster_name
                    FROM articles a
                    LEFT JOIN clusters c ON c.id = a.cluster_id
                    WHERE a.id = ANY(%s)
                    """,
                    (page_ids,),
                )
                docs = {row["id"]: row for row in cur.fetchall()}
        finally:
            conn.close()

    results = [
        {**docs[doc_id], "score": score}
        for doc_id, score in page_items
        if doc_id in docs
    ]

    return {
        "success": True,
        "q": q,
        "page": page,
        "page_size": page_size,
        "cluster_id": cluster_id,
        "total": total,
        "result": results,
    }


@app.get("/articles")
async def get_articles(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1),
):
    page_size = min(page_size, 10)
    offset = (page - 1) * page_size
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute("SELECT COUNT(*) AS total FROM articles")
            total = cur.fetchone()["total"]
            cur.execute(
                """
                SELECT a.id, a.url, a.thumbnail_url, a.title, a.subheadline, a.content,
                       a.created_at, a.cluster_id, c.name AS cluster_name
                FROM articles a
                LEFT JOIN clusters c ON c.id = a.cluster_id
                ORDER BY a.created_at DESC, a.id ASC
                LIMIT %s OFFSET %s
                """,
                (page_size, offset),
            )
            result = cur.fetchall()
    finally:
        conn.close()

    return {
        "success": True,
        "page": page,
        "page_size": page_size,
        "total": total,
        "result": result,
    }


@app.get("/articles/{id}")
async def get_article_html(id: str):
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                """
                SELECT a.id, a.url, a.thumbnail_url, a.title, a.subheadline, a.created_at,
                       a.html_content, a.cluster_id, c.name AS cluster_name
                FROM articles a
                LEFT JOIN clusters c ON c.id = a.cluster_id
                WHERE a.id = %s
                """,
                (id,),
            )
            article = cur.fetchone()
    finally:
        conn.close()

    if article is None:
        raise HTTPException(status_code=404, detail="Article not found")

    return {"success": True, "result": article}


@app.get("/clusters")
async def get_clusters():
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute("SELECT id, name FROM clusters ORDER BY id")
            return {"success": True, "result": cur.fetchall()}
    finally:
        conn.close()


@app.get("/clusters/{cluster_id}/articles")
async def get_cluster_articles(
    cluster_id: int,
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1),
):
    page_size = min(page_size, 10)
    offset = (page - 1) * page_size
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                "SELECT COUNT(*) AS total FROM articles WHERE cluster_id = %s",
                (cluster_id,),
            )
            total = cur.fetchone()["total"]
            cur.execute(
                """
                SELECT a.id, a.url, a.thumbnail_url, a.title, a.subheadline, a.content,
                       a.created_at, a.cluster_id, c.name AS cluster_name
                FROM articles a
                LEFT JOIN clusters c ON c.id = a.cluster_id
                WHERE a.cluster_id = %s
                ORDER BY a.created_at DESC, a.id ASC
                LIMIT %s OFFSET %s
                """,
                (cluster_id, page_size, offset),
            )
            result = cur.fetchall()
    finally:
        conn.close()

    return {
        "success": True,
        "page": page,
        "page_size": page_size,
        "total": total,
        "result": result,
    }
