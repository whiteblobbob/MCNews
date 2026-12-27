# MCNews Backend

FastAPI backend for MineSearch, an Information Retrieval search engine over Minecraft news articles stored in PostgreSQL.

## Responsibilities

- Serve the end-to-end search API using the exported BM25 model.
- Expose latest articles, article detail HTML, cluster lists, and cluster articles.
- Build and export retrieval/clustering artifacts through Jupyter notebooks.
- Evaluate BM25 and TF-IDF + cosine similarity using P@k and R@k.

## Tech stack

- **API:** FastAPI, Uvicorn
- **Database:** PostgreSQL via `psycopg2`
- **Retrieval/ML:** `rank-bm25`, `scikit-learn`, `joblib`, `numpy`
- **Notebooks:** Jupyter / IPython, `python-dotenv`

## Directory structure

```text
backend/
├── README.md
├── config.yaml               # cluster-amount, random-state
├── requirements.txt
├── .env                      # local DB config (ignored by git)
├── src/
│   └── main.py               # FastAPI app and endpoints
├── models/
│   ├── bm25_model.joblib     # BM25 model used by the API
│   └── tfidf_model.joblib    # TF-IDF/cosine model used for evaluation
├── notebooks/
│   ├── bm25.ipynb            # build + export BM25
│   ├── tfidf.ipynb           # build + export TF-IDF/cosine
│   ├── clustering.ipynb      # K-Means clustering and DB update
│   └── scraper.ipynb         # placeholder (not implemented)
└── tests/
    └── metric_evaluation.ipynb # P@k / R@k evaluation for both models
```

## Environment

Create `backend/.env` (already ignored by git):

```env
DB_HOST=127.0.0.1
DB_NAME=mcnews
DB_USER=postgres
DB_PASSWORD=postgres
```

`src/main.py` reads these variables through `python-dotenv`, with `127.0.0.1`, `mcnews`, `postgres`, and `postgres` as fallback defaults.

## Database schema expected by the backend

The API expects PostgreSQL tables with at least these columns:

- `articles`: `id` (text/primary key slug), `url`, `thumbnail_url`, `title`, `subheadline`, `content`, `created_at`, `html_content`, `cluster_id`
- `clusters`: `id` (integer), `name` (text, nullable)

Schema migration and scraping scripts are not currently included in the repository. The dataset must already be loaded into the database; the exported models were built from 503 articles.

## Installation and running

Run commands from `backend/` so the relative model path `models/bm25_model.joblib` resolves:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn src.main:app --reload
```

API base URL: `http://localhost:8000`

## API endpoints

| Method | Endpoint | Query params | Description |
|---|---|---|---|
| `GET` | `/` | — | Latest 5 articles ordered by `created_at`, including cluster name |
| `GET` | `/search` | `q` (required), `page` ≥ 1, `page_size` 1–10 | BM25-ranked articles, filtered to positive scores, with `total`, `page`, `page_size`, and `score` |
| `GET` | `/articles/{id}` | — | Article metadata and `html_content`; returns 404 if not found |
| `GET` | `/clusters` | — | All clusters (`id`, `name`) |
| `GET` | `/clusters/{cluster_id}/articles` | — | Articles assigned to a cluster |

`/search` result rows include `id`, `url`, `thumbnail_url`, `title`, `subheadline`, `content`, `created_at`, `cluster_id`, `cluster_name`, and `score`.

### Example requests

```bash
curl "http://localhost:8000/"
curl "http://localhost:8000/search?q=deep%20freeze&page=1&page_size=10"
curl "http://localhost:8000/articles/play-deep-freeze"
curl "http://localhost:8000/clusters"
curl "http://localhost:8000/clusters/0/articles"
```

## Retrieval models

### BM25 (served model)

- Built by `notebooks/bm25.ipynb`.
- Tokenizer: `TfidfVectorizer(stop_words="english").build_analyzer()`.
- Scorer: `BM25Okapi`.
- Artifact: `models/bm25_model.joblib` with keys `model`, `indexes`, `analyzer`.
- Used by `/search`: scores are sorted descending and only articles with `score > 0` are returned.

### TF-IDF + cosine similarity (comparison model)

- Built by `notebooks/tfidf.ipynb`.
- Vectorizer: `TfidfVectorizer(stop_words="english")` fitted on article `content`.
- Artifact: `models/tfidf_model.joblib` with keys `vectorizer`, `matrix`, `indexes`.
- Querying uses `cosine_similarity(query_vector, matrix)`.
- Currently evaluated offline only; the FastAPI `/search` endpoint still uses BM25.

### Clustering

- `notebooks/clustering.ipynb` fits TF-IDF features and K-Means, then populates `clusters` and updates `articles.cluster_id`.
- `config.yaml` currently contains `cluster-amount: 9` and `random-state: 42`; the notebook currently hardcodes the final `n_clusters=6`.

### Rebuilding model artifacts

Open the notebooks in Jupyter/VS Code with the working directory set to `backend/notebooks/` and run all cells:

1. `bm25.ipynb` → writes `../models/bm25_model.joblib`
2. `tfidf.ipynb` → writes `../models/tfidf_model.joblib`
3. `clustering.ipynb` → updates cluster tables in PostgreSQL

The notebooks load articles with `SELECT id, content FROM articles;`, so the database must be populated first.

## Evaluation

`tests/metric_evaluation.ipynb` loads both exported models plus the query set and ground truth embedded in the notebook.

- Queries: 5 search queries with relevant article slugs.
- Metrics: `Precision@k = relevant_in_top_k / k`, `Recall@k = relevant_in_top_k / total_relevant`.
- Cutoffs: `k = 1, 3, 5, 10`.
- Oracle check: asserts every ground-truth slug exists in both model indexes.
- Outputs per-query tables and average per-model tables.

Run the notebook with working directory `backend/tests/` because it loads `../models/bm25_model.joblib` and `../models/tfidf_model.joblib`.

## Current backend limitations

- No migration/seed script or working scraper notebook in the repository.
- `/search` supports only BM25; TF-IDF is not wired into the API.
- `page_size` is capped at 10.
- No automated pytest suite for endpoints, validation, or error handling yet.
- No MAP/nDCG metrics or error-analysis notebook yet.
