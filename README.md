# MCNews — MineSearch

MineSearch adalah mesin pencari berita Information Retrieval untuk berita Minecraft. Aplikasi ini menyimpan artikel berita di PostgreSQL, memberi peringkat menggunakan model IR klasik, dan menampilkan hasilnya melalui frontend Next.js serta backend FastAPI.

Repositori ini merupakan hasil implementasi untuk kebutuhan proyek Information Retrieval: dataset berisi 500+ dokumen, dua model retrieval (baseline BM25 dan pembanding TF-IDF cosine-similarity), kumpulan query beserta penilaian relevansi, evaluasi P@k/R@k, dan prototipe pencarian end-to-end.

## Fitur

- Pencarian berita full-text pada 503 artikel berita Minecraft.
- Dua model retrieval offline:
  - **BM25 Okapi** — model default yang digunakan oleh API pencarian backend.
  - **TF-IDF + cosine similarity** — model pembanding yang diekspor dan dievaluasi secara offline.
- Notebook evaluasi ground-truth dengan 5 query dan slug artikel relevan, melaporkan P@k, R@k, MAP, dan nDCG@k untuk kedua model pada `k = 1, 3, 5, 10`.
- Pengelompokan topik artikel dengan K-Means (fitur TF-IDF).
- Penjelajahan berita dan penyaringan berdasarkan cluster.
- Halaman detail artikel dengan konten HTML yang telah diparsing dan perkiraan waktu baca.

## Arsitektur

```text
PostgreSQL (articles, clusters)
        |
        +--> backend/notebooks/  -> membangun artefak BM25, TF-IDF, dan clustering
        |
        +--> Backend FastAPI     -> pencarian BM25, artikel terbaru, cluster, detail artikel
                    |
                    v
          Frontend Next.js      -> Beranda, Hasil Pencarian, Berita, Detail Artikel
```

## Alur utama sistem

Sistem bergerak dari pengumpulan berita mentah hingga aplikasi pencarian yang berjalan melalui tahapan berikut:

1. **Scraping / pengumpulan artikel**
   Halaman berita Minecraft di-scrape menjadi record artikel: slug `id`, URL, thumbnail, title, subheadline, `content` teks biasa (digunakan untuk retrieval), `html_content` (digunakan untuk detail artikel), dan `created_at`. Di repositori saat ini, `backend/notebooks/scraper.ipynb` masih berupa placeholder kosong; 503 artikel yang ada sudah dimuat ke database sebelumnya. Scraper yang berfungsi seharusnya memasukkan baris baru ke tabel PostgreSQL `articles`.

2. **Persiapan database**
   PostgreSQL harus memiliki tabel `articles` dan `clusters`. Pengaturan koneksi database diletakkan di `backend/.env` (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`). Skrip migrasi skema/seed belum diotomatisasi di repositori.

3. **Clustering dan pembangunan indeks/model**
   Setelah artikel tersedia di database, jalankan notebook dari `backend/notebooks/`:
   - `clustering.ipynb` membaca konten artikel, membangun fitur TF-IDF, menjalankan K-Means, memasukkan cluster ke tabel `clusters`, dan memperbarui `articles.cluster_id`.
   - `bm25.ipynb` membaca `id, content` dari `articles`, melakukan tokenisasi dengan analyzer TF-IDF, membangun `BM25Okapi`, dan mengekspor `backend/models/bm25_model.joblib`.
   - `tfidf.ipynb` membangun matriks TF-IDF dan mengekspor `backend/models/tfidf_model.joblib` untuk evaluasi cosine-similarity.

   Jalankan ulang notebook-notebook tersebut setiap kali dataset artikel berubah.

4. **Evaluasi offline**
   Jalankan `backend/tests/metric_evaluation.ipynb` dari `backend/tests/`. Notebook ini memuat kedua model yang diekspor, memberi peringkat dokumen untuk kumpulan query, dan melaporkan P@k, R@k, MAP, dan nDCG@k untuk BM25 dan TF-IDF.

5. **Backend dijalankan**
   Jalankan FastAPI dari `backend/` dengan `uvicorn src.main:app --reload`. Saat startup, `src/main.py` memuat `models/bm25_model.joblib`; koneksi PostgreSQL dibuka per request. API melayani `/search`, artikel terbaru, cluster, dan detail artikel di `http://localhost:8000`:
   - `GET /search?q=...` melakukan tokenisasi query dengan analyzer tersimpan, menilai semua dokumen dengan BM25, menyaring skor nol, mengurutkan menurun, menerapkan `page`/`page_size`, mengambil baris artikel yang cocok dari PostgreSQL, dan mengembalikan JSON dengan `score`.
   - Endpoint lainnya membaca artikel terbaru, daftar cluster/artikel per cluster, atau HTML artikel langsung dari PostgreSQL.

6. **Frontend dijalankan**
   Jalankan Next.js dari `frontend/` dengan `npm run dev`. Komponen server Next.js memanggil backend menggunakan `API_URL` (default `http://localhost:8000`). Aplikasi tersedia di `http://localhost:3000`:
   - `/` menampilkan bilah pencarian dan artikel terbaru.
   - Mengirim query akan menavigasi ke `/search?q=...`, yang memanggil endpoint backend `/search` dan menampilkan hasil berperingkat.
   - `/news` memanggil `/clusters` dan `/clusters/{id}/articles` untuk penyaringan cluster.
   - `/article/{id}` memanggil `/articles/{id}` dan menampilkan halaman detail artikel.

Singkatnya: **scrape artikel → simpan di PostgreSQL → clustering + bangun/ekspor model → evaluasi model → jalankan FastAPI → jalankan frontend Next.js → pengguna mencari dan membaca artikel berperingkat secara live.**

### Tech stack

| Lapisan | Teknologi |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| Backend | FastAPI, Uvicorn, psycopg2 |
| Retrieval / ML | rank-bm25, scikit-learn, joblib, NumPy |
| Database | PostgreSQL |
| Notebook | Jupyter / IPython |

## Struktur repositori

```text
MCNews/
├── README.md
├── backend/
│   ├── README.md
│   ├── config.yaml
│   ├── requirements.txt
│   ├── .env                       # kredensial DB lokal (diabaikan git)
│   ├── src/
│   │   └── main.py                # aplikasi FastAPI
│   ├── models/
│   │   ├── bm25_model.joblib      # model yang digunakan untuk serving
│   │   └── tfidf_model.joblib     # model pembanding
│   ├── notebooks/
│   │   ├── bm25.ipynb             # membangun + mengekspor model BM25
│   │   ├── tfidf.ipynb            # membangun + mengekspor model TF-IDF/cosine
│   │   ├── clustering.ipynb       # clustering artikel K-Means
│   │   └── scraper.ipynb          # placeholder (belum diimplementasikan)
│   └── tests/
│       └── metric_evaluation.ipynb # evaluasi P@k / R@k untuk kedua model
└── frontend/
    ├── README.md
    ├── app/
    │   ├── page.tsx               # beranda + pembaruan terbaru
    │   ├── search/page.tsx        # hasil pencarian
    │   ├── news/page.tsx          # semua berita + filter cluster
    │   └── article/[id]/page.tsx  # detail artikel
    ├── components/
    └── lib/
        ├── api.ts                 # klien backend
        └── types.ts
```

## Dataset dan model

- **Dokumen:** 503 artikel yang disimpan di PostgreSQL (tabel `articles`), dengan `id` bergaya slug sebagai kunci.
- **Teks dokumen:** `content` artikel, digunakan oleh kedua model retrieval.
- **Model BM25:** `TfidfVectorizer(stop_words="english").build_analyzer()` melakukan tokenisasi dokumen; `BM25Okapi` menilai skor. Disimpan sebagai `{"model", "indexes", "analyzer"}` di `backend/models/bm25_model.joblib`.
- **Model TF-IDF:** `TfidfVectorizer(stop_words="english")` dilatih pada konten artikel. Disimpan sebagai `{"vectorizer", "matrix", "indexes"}` di `backend/models/tfidf_model.joblib`; peringkat menggunakan `cosine_similarity`.
- **Cluster:** K-Means pada fitur TF-IDF, ditulis kembali ke `articles.cluster_id` dan `clusters` oleh `clustering.ipynb`.

Persiapan dataset dan migrasi database belum diotomatisasi di repositori: notebook `scraper.ipynb` saat ini kosong, dan aplikasi mengharapkan tabel `articles` serta `clusters` sudah ada di database PostgreSQL yang dikonfigurasi. Jalankan ulang notebook model dari `backend/notebooks/` setiap kali data artikel berubah.

## Evaluasi

`backend/tests/metric_evaluation.ipynb` mengevaluasi kedua model pada 5 query yang sama dan kumpulan relevansi ground-truth:

- Metrik: **Precision@k**, **Recall@k**, **MAP**, dan **nDCG@k**.
- Batas k: `k = 1, 3, 5, 10`.
- Output: nilai P@k, R@k, nDCG@k, dan AP per query untuk setiap model, plus rata-rata metrik per model termasuk MAP.

Buka notebook dari `backend/tests/` dan jalankan semua sel (path model relatif `../models/...` membutuhkan direktori kerja tersebut).

## Instalasi dan menjalankan

### Prasyarat

- Python 3 + `backend/.venv` atau virtual environment
- Database PostgreSQL yang berisi tabel `articles` dan `clusters`
- Node.js + npm

### 1. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Buat `backend/.env` (jangan di-commit):

```env
DB_HOST=localhost
DB_NAME=mcnews
DB_USER=postgres
DB_PASSWORD=postgres
```

Jalankan API dari direktori `backend/` agar path model dapat ditemukan dengan benar:

```bash
cd backend
uvicorn src.main:app --reload
```

API tersedia di `http://localhost:8000`. Lihat `backend/README.md` untuk detail endpoint.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Buka `http://localhost:3000`. Frontend secara default memanggil backend di `http://localhost:8000`; atur `API_URL` di `frontend/.env.local` jika backend berada di tempat lain. Lihat `frontend/README.md` untuk detail route dan UI.

## Ringkasan API

| Metode | Endpoint | Fungsi |
|---|---|---|
| `GET` | `/` | 5 artikel terbaru |
| `GET` | `/search?q=&page=&page_size=` | Pencarian artikel berperingkat BM25 (ukuran halaman maksimal 10) |
| `GET` | `/articles/{id}` | Detail artikel lengkap dengan konten HTML |
| `GET` | `/clusters` | Daftar cluster |
| `GET` | `/clusters/{cluster_id}/articles` | Artikel dalam sebuah cluster |

## Alur demo

1. Jalankan backend dan frontend.
2. Gunakan bilah pencarian di beranda dengan query seperti `deep freeze`, `nintendo switch 2 minecraft`, atau `marketplace sale 2026`.
3. Periksa hasil berperingkat di `/search`.
4. Jelajahi `/news` dan saring berdasarkan cluster.
5. Buka artikel untuk melihat halaman detailnya.
6. Jalankan `backend/tests/metric_evaluation.ipynb` untuk mereproduksi perbandingan P@k/R@k/MAP/nDCG@k.

## Keterbatasan saat ini

- API pencarian hanya melayani **BM25**; TF-IDF/cosine belum dapat dipilih dari API maupun UI.
- Hasil pencarian tidak menampilkan skor relevansi di UI, dan frontend hanya menampilkan halaman hasil pertama.
- Belum ada suite pengujian otomatis pytest/API selain evaluasi notebook.
- Scraping, migrasi skema, dan ekspor snapshot dataset masih perlu diimplementasikan untuk reproduktibilitas satu perintah.
