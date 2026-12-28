# Frontend MineSearch

Frontend Next.js untuk MCNews (MineSearch), mesin pencari berita Information Retrieval untuk berita Minecraft. Aplikasi ini menyediakan prototipe end-to-end untuk pengguna: mencari, menjelajahi artikel terbaru, menyaring berita berdasarkan cluster, dan membaca detail artikel.

## Tech stack

- Next.js 16 (App Router)
- React 19
- TypeScript
- Tailwind CSS v4
- Server Components untuk mengambil data dari backend FastAPI

## Kebutuhan yang dipenuhi

- Alur pencarian end-to-end: query → peringkat BM25 FastAPI → daftar hasil.
- Penjelajahan berita dengan penyaringan cluster.
- Tampilan detail artikel yang dirender dari data artikel backend.
- Halaman landing responsif dengan bilah pencarian hero dan carousel pembaruan terbaru.
- Integrasi API sisi server dengan URL backend yang dapat dikonfigurasi.

## Halaman dan route

| Route | Deskripsi |
|---|---|
| `/` | Halaman beranda dengan form pencarian hero dan 5 artikel terbaru dalam carousel. |
| `/search?q=...` | Halaman hasil pencarian; memanggil endpoint backend `/search` dengan `page=1`, `page_size=10` dan menampilkan total hasil, tag cluster, tanggal, judul, dan excerpt. |
| `/news` | Indeks berita dengan chip filter cluster; mengambil `/clusters` dan `/clusters/{id}/articles`, menggabungkan hasil, dan mengurutkan dari yang terbaru. |
| `/news?cluster=...` | Grid berita yang sama tetapi disaring ke cluster terpilih (atau `Others` untuk cluster tanpa nama). |
| `/article/[id]` | Halaman detail artikel; mengambil `/articles/{id}`, membersihkan konten HTML, menampilkan judul, lead, thumbnail, metadata, dan waktu baca, serta mengembalikan 404 untuk artikel yang tidak dikenal. |

## Struktur proyek

```text
frontend/
├── app/
│   ├── layout.tsx             # Layout root dan metadata
│   ├── globals.css            # Gaya global / design system
│   ├── page.tsx               # Halaman beranda
│   ├── search/page.tsx        # Hasil pencarian
│   ├── news/page.tsx          # Daftar berita + filter cluster
│   └── article/[id]/page.tsx  # Detail artikel
├── components/
│   ├── Navbar.tsx             # Navigasi atas
│   ├── SearchResultCard.tsx   # Baris/kartu hasil pencarian
│   ├── NewsCard.tsx           # Kartu grid berita
│   ├── HomeCarousel.tsx       # Carousel pembaruan terbaru
│   ├── BackButton.tsx
│   └── Tag.tsx                # Tag cluster
└── lib/
    ├── api.ts                 # Klien backend + pemetaan respons
    ├── types.ts               # Tipe frontend bersama
    └── placeholders.ts        # Teks fallback author/lead
```

## Integrasi backend

Frontend memanggil endpoint backend berikut dari `lib/api.ts`:

| Fungsi frontend | Endpoint backend | Digunakan oleh |
|---|---|---|
| `getLatestArticles()` | `GET /` | Carousel beranda |
| `searchArticles(q, page, pageSize)` | `GET /search?q=&page=&page_size=` | Halaman pencarian |
| `getClusters()` | `GET /clusters` | Filter halaman berita |
| `getClusterArticles(ids)` | `GET /clusters/{id}/articles` | Kartu halaman berita |
| `getArticle(id)` | `GET /articles/{id}` | Halaman detail artikel |

Konfigurasi:

- `API_URL` — URL dasar backend yang dibaca di sisi server, default ke `http://localhost:8000`.
- Buat `frontend/.env.local` jika backend tidak berada di URL default:

```env
API_URL=http://localhost:8000
```

## Instalasi dan menjalankan

Prasyarat: Node.js, npm, dan backend yang sedang berjalan (lihat `../backend/README.md`).

```bash
cd frontend
npm install
npm run dev
```

Buka `http://localhost:3000`.

### Skrip

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server pengembangan Next.js |
| `npm run build` | Membuat build produksi |
| `npm start` | Menyajikan build produksi |

## Alur pengguna/demo

1. Buka `/` dan cari query Minecraft (misalnya `deep freeze` atau `nintendo switch 2 minecraft`).
2. Lihat hasil berperingkat di `/search`.
3. Buka `/news` dan saring artikel berdasarkan cluster.
4. Pilih artikel untuk melihat halaman detail dan perkiraan waktu baca.
5. Konten artikel, thumbnail, dan tag cluster diambil secara live dari backend FastAPI.

## Keterbatasan saat ini

- Skor hasil pencarian dikembalikan backend tetapi tidak ditampilkan; `toCard` membuang `score`.
- Hanya halaman 1 yang diambil dan belum ada kontrol paginasi.
- Tidak ada pemilih model atau informasi dataset/model; backend hanya melayani BM25.
- Pencarian kosong menampilkan “No results found.” alih-alih pesan khusus untuk query kosong.
- Belum ada pengujian otomatis frontend.
