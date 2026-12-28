# Backend MCNews

Backend FastAPI untuk MineSearch, mesin pencari Information Retrieval atas artikel berita Minecraft yang tersimpan di PostgreSQL.

## Tanggung jawab

- Menyajikan API pencarian end-to-end menggunakan model BM25 yang diekspor.
- Menyediakan artikel terbaru, HTML detail artikel, daftar cluster, dan artikel per cluster.
- Membangun dan mengekspor artefak retrieval/clustering melalui notebook Jupyter.
- Mengevaluasi BM25 dan TF-IDF + cosine similarity menggunakan P@k dan R@k.

## Tech stack

- **API:** FastAPI, Uvicorn
- **Database:** PostgreSQL via `psycopg2`
- **Retrieval/ML:** `rank-bm25`, `scikit-learn`, `joblib`, `numpy`
- **Notebook:** Jupyter / IPython, `python-dotenv`

## Struktur direktori

```text
backend/
├── README.md
├── config.yaml               # cluster-amount, random-state
├── requirements.txt
├── .env                      # konfigurasi DB lokal (diabaikan git)
├── src/
│   └── main.py               # aplikasi FastAPI dan endpoint
├── models/
│   ├── bm25_model.joblib     # model BM25 yang digunakan API
│   └── tfidf_model.joblib    # model TF-IDF/cosine untuk evaluasi
├── notebooks/
│   ├── bm25.ipynb            # bangun + ekspor BM25
│   ├── tfidf.ipynb           # bangun + ekspor TF-IDF/cosine
│   ├── clustering.ipynb      # clustering K-Means dan pembaruan DB
│   └── scraper.ipynb         # placeholder (belum diimplementasikan)
└── tests/
    └── metric_evaluation.ipynb # evaluasi P@k / R@k untuk kedua model
```

## Lingkungan

Buat `backend/.env` (sudah diabaikan git):

```env
DB_HOST=127.0.0.1
DB_NAME=mcnews
DB_USER=postgres
DB_PASSWORD=postgres
```

`src/main.py` membaca variabel ini melalui `python-dotenv`, dengan `127.0.0.1`, `mcnews`, `postgres`, dan `postgres` sebagai nilai default fallback.

## Skema database yang diharapkan backend

API mengharapkan tabel PostgreSQL dengan setidaknya kolom berikut:

- `articles`: `id` (text/primary key slug), `url`, `thumbnail_url`, `title`, `subheadline`, `content`, `created_at`, `html_content`, `cluster_id`
- `clusters`: `id` (integer), `name` (text, nullable)

Skrip migrasi skema dan scraping saat ini belum disertakan di repositori. Dataset harus sudah dimuat ke database; model yang diekspor dibangun dari 503 artikel.

## Instalasi dan menjalankan

Jalankan perintah dari `backend/` agar path model relatif `models/bm25_model.joblib` dapat ditemukan:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn src.main:app --reload
```

URL dasar API: `http://localhost:8000`

## Endpoint API

| Metode | Endpoint | Parameter query | Deskripsi |
|---|---|---|---|
| `GET` | `/` | — | 5 artikel terbaru diurutkan berdasarkan `created_at`, termasuk nama cluster |
| `GET` | `/search` | `q` (wajib), `page` ≥ 1, `page_size` 1–10 | Artikel berperingkat BM25, disaring ke skor positif, dengan `total`, `page`, `page_size`, dan `score` |
| `GET` | `/articles/{id}` | — | Metadata artikel dan `html_content`; mengembalikan 404 jika tidak ditemukan |
| `GET` | `/clusters` | — | Semua cluster (`id`, `name`) |
| `GET` | `/clusters/{cluster_id}/articles` | — | Artikel yang ditugaskan ke sebuah cluster |

Baris hasil `/search` mencakup `id`, `url`, `thumbnail_url`, `title`, `subheadline`, `content`, `created_at`, `cluster_id`, `cluster_name`, dan `score`.

### Contoh request

```bash
curl "http://localhost:8000/"
curl "http://localhost:8000/search?q=deep%20freeze&page=1&page_size=10"
curl "http://localhost:8000/articles/play-deep-freeze"
curl "http://localhost:8000/clusters"
curl "http://localhost:8000/clusters/0/articles"
```

## Model retrieval

### BM25 (model yang digunakan)

- Dibangun oleh `notebooks/bm25.ipynb`.
- Tokenizer: `TfidfVectorizer(stop_words="english").build_analyzer()`.
- Scorer: `BM25Okapi`.
- Artefak: `models/bm25_model.joblib` dengan kunci `model`, `indexes`, `analyzer`.
- Digunakan oleh `/search`: skor diurutkan menurun dan hanya artikel dengan `score > 0` yang dikembalikan.

### TF-IDF + cosine similarity (model pembanding)

- Dibangun oleh `notebooks/tfidf.ipynb`.
- Vectorizer: `TfidfVectorizer(stop_words="english")` dilatih pada `content` artikel.
- Artefak: `models/tfidf_model.joblib` dengan kunci `vectorizer`, `matrix`, `indexes`.
- Query menggunakan `cosine_similarity(query_vector, matrix)`.
- Saat ini hanya dievaluasi secara offline; endpoint FastAPI `/search` masih menggunakan BM25.

### Clustering

- `notebooks/clustering.ipynb` melatih fitur TF-IDF dan K-Means, lalu mengisi `clusters` dan memperbarui `articles.cluster_id`.
- `config.yaml` saat ini berisi `cluster-amount: 9` dan `random-state: 42`; notebook saat ini menetapkan `n_clusters=6` secara hardcode.

### Membangun ulang artefak model

Buka notebook di Jupyter/VS Code dengan direktori kerja `backend/notebooks/` dan jalankan semua sel:

1. `bm25.ipynb` → menulis `../models/bm25_model.joblib`
2. `tfidf.ipynb` → menulis `../models/tfidf_model.joblib`
3. `clustering.ipynb` → memperbarui tabel cluster di PostgreSQL

Notebook memuat artikel dengan `SELECT id, content FROM articles;`, jadi database harus sudah terisi terlebih dahulu.

## Evaluasi

`tests/metric_evaluation.ipynb` memuat kedua model yang diekspor plus kumpulan query dan ground truth yang tertanam di notebook.

- Query: 5 query pencarian dengan slug artikel relevan.
- Metrik: `Precision@k = relevant_in_top_k / k`, `Recall@k = relevant_in_top_k / total_relevant`.
- Batas k: `k = 1, 3, 5, 10`.
- Pemeriksaan oracle: memastikan setiap slug ground-truth ada di kedua indeks model.
- Output: tabel per query dan tabel rata-rata per model.

Jalankan notebook dengan direktori kerja `backend/tests/` karena notebook memuat `../models/bm25_model.joblib` dan `../models/tfidf_model.joblib`.

## Keterbatasan backend saat ini

- Belum ada skrip migrasi/seed atau notebook scraper yang berfungsi di repositori.
- `/search` hanya mendukung BM25; TF-IDF belum terhubung ke API.
- `page_size` dibatasi maksimal 10.
- Belum ada suite pytest otomatis untuk endpoint, validasi, atau penanganan error.
- Belum ada metrik MAP/nDCG atau notebook analisis error.
