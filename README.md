# MCNews — MineSearch

MineSearch is an Information Retrieval news search engine for Minecraft news. It stores news articles in PostgreSQL, ranks them with classical IR models, and exposes the results through a Next.js frontend and a FastAPI backend.

This repository is the implementation deliverable for the Information Retrieval project requirements: a dataset of 500+ documents, two retrieval models (BM25 baseline and TF-IDF cosine-similarity comparison), a query set with relevance judgments, P@k/R@k evaluation, and an end-to-end search prototype.

## Features

- Full-text news search over 503 Minecraft news articles.
- Two offline retrieval models:
  - **BM25 Okapi** — default model served by the backend search API.
  - **TF-IDF + cosine similarity** — comparison model exported and evaluated offline.
- Ground-truth evaluation notebook with 5 queries and relevant article slugs, reporting P@k and R@k for both models at `k = 1, 3, 5, 10`.
- Topic clustering of articles with K-Means (TF-IDF features).
- News browsing and cluster filtering.
- Article detail pages with parsed HTML content and estimated reading time.

## Architecture

```text
PostgreSQL (articles, clusters)
        |
        +--> backend/notebooks/  -> build BM25, TF-IDF, and clustering artifacts
        |
        +--> FastAPI backend    -> BM25 search, latest articles, clusters, article detail
                    |
                    v
          Next.js frontend      -> Home, Search Results, News, Article Detail
```

### Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| Backend | FastAPI, Uvicorn, psycopg2 |
| Retrieval / ML | rank-bm25, scikit-learn, joblib, NumPy |
| Database | PostgreSQL |
| Notebooks | Jupyter / IPython |

## Repository structure

```text
MCNews/
├── README.md
├── backend/
│   ├── README.md
│   ├── config.yaml
│   ├── requirements.txt
│   ├── .env                       # local DB credentials (ignored by git)
│   ├── src/
│   │   └── main.py                # FastAPI application
│   ├── models/
│   │   ├── bm25_model.joblib      # serving model
│   │   └── tfidf_model.joblib     # comparison model
│   ├── notebooks/
│   │   ├── bm25.ipynb             # build + export BM25 model
│   │   ├── tfidf.ipynb            # build + export TF-IDF/cosine model
│   │   ├── clustering.ipynb       # K-Means article clustering
│   │   └── scraper.ipynb          # placeholder (not implemented)
│   └── tests/
│       └── metric_evaluation.ipynb # P@k / R@k evaluation for both models
└── frontend/
    ├── README.md
    ├── app/
    │   ├── page.tsx               # home + newest updates
    │   ├── search/page.tsx        # search results
    │   ├── news/page.tsx          # all news + cluster filter
    │   └── article/[id]/page.tsx  # article detail
    ├── components/
    └── lib/
        ├── api.ts                 # backend client
        └── types.ts
```

## Dataset and models

- **Documents:** 503 articles stored in PostgreSQL (`articles` table), keyed by slug-style `id`.
- **Document text:** article `content`, used by both retrieval models.
- **BM25 model:** `TfidfVectorizer(stop_words="english").build_analyzer()` tokenizes documents; `BM25Okapi` scores them. Saved as `{"model", "indexes", "analyzer"}` in `backend/models/bm25_model.joblib`.
- **TF-IDF model:** `TfidfVectorizer(stop_words="english")` fitted on article content. Saved as `{"vectorizer", "matrix", "indexes"}` in `backend/models/tfidf_model.joblib`; ranking uses `cosine_similarity`.
- **Clusters:** K-Means on TF-IDF features, written back to `articles.cluster_id` and `clusters` by `clustering.ipynb`.

Dataset preparation and database migration are not yet automated in the repository: the `scraper.ipynb` notebook is currently empty, and the application expects the `articles` and `clusters` tables to already exist in the configured PostgreSQL database. Re-run the model notebooks from `backend/notebooks/` whenever the article data changes.

## Evaluation

`backend/tests/metric_evaluation.ipynb` evaluates both models on the same 5 queries and ground-truth relevance sets:

- Metrics: **Precision@k** and **Recall@k**.
- Cutoffs: `k = 1, 3, 5, 10`.
- Output: per-query P@k/R@k values for each model and average per-model metrics.

Open the notebook from `backend/tests/` and run all cells (the relative model paths `../models/...` require that working directory).

## Setup and running

### Prerequisites

- Python 3 + `backend/.venv` or a virtual environment
- PostgreSQL database containing the `articles` and `clusters` tables
- Node.js + npm

### 1. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env` (do not commit it):

```env
DB_HOST=localhost
DB_NAME=mcnews
DB_USER=postgres
DB_PASSWORD=postgres
```

Run the API from the `backend/` directory so model paths resolve correctly:

```bash
cd backend
uvicorn src.main:app --reload
```

The API is available at `http://localhost:8000`. See `backend/README.md` for endpoint details.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. The frontend defaults to calling the backend at `http://localhost:8000`; set `API_URL` in `frontend/.env.local` if the backend is elsewhere. See `frontend/README.md` for route and UI details.

## API summary

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/` | Latest 5 articles |
| `GET` | `/search?q=&page=&page_size=` | BM25-ranked article search (max page size 10) |
| `GET` | `/articles/{id}` | Full article detail with HTML content |
| `GET` | `/clusters` | List clusters |
| `GET` | `/clusters/{cluster_id}/articles` | Articles in a cluster |

## Demo flow

1. Start the backend and frontend.
2. Use the home search bar with a query such as `deep freeze`, `nintendo switch 2 minecraft`, or `marketplace sale 2026`.
3. Inspect ranked results on `/search`.
4. Browse `/news` and filter by cluster.
5. Open an article to view its detail page.
6. Run `backend/tests/metric_evaluation.ipynb` to reproduce the P@k/R@k comparison.

## Current limitations

- The search API serves **BM25 only**; TF-IDF/cosine is not selectable from the API or UI yet.
- Only P@k and R@k are implemented; MAP and nDCG@k are not yet evaluated.
- Search results do not show relevance scores in the UI, and the frontend only displays the first result page.
- There is no automated pytest/API test suite yet beyond the notebook evaluation.
- Scraping, schema migration, and dataset snapshot export still need to be implemented for fully one-command reproducibility.
