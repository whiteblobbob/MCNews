# MineSearch Frontend

Next.js frontend for MCNews (MineSearch), an Information Retrieval news search engine for Minecraft news. The app provides the user-facing end-to-end prototype: search, browse latest articles, filter news by cluster, and read article details.

## Tech stack

- Next.js 16 (App Router)
- React 19
- TypeScript
- Tailwind CSS v4
- Server Components for data fetching from the FastAPI backend

## Requirements covered

- End-to-end search flow: query → FastAPI BM25 ranking → result list.
- News browsing with cluster filtering.
- Article detail view rendered from backend article data.
- Responsive landing page with hero search bar and newest updates carousel.
- Server-side API integration with configurable backend URL.

## Pages and routes

| Route | Description |
|---|---|
| `/` | Home page with hero search form and the 5 newest articles in a carousel. |
| `/search?q=...` | Search results page; calls the backend `/search` endpoint with `page=1`, `page_size=10` and shows total results, cluster tag, date, title, and excerpt. |
| `/news` | News index with cluster filter chips; fetches `/clusters` and `/clusters/{id}/articles`, merges results, and sorts newest first. |
| `/news?cluster=...` | Same news grid filtered to a selected cluster (or `Others` for unnamed clusters). |
| `/article/[id]` | Article detail page; fetches `/articles/{id}`, cleans HTML content, displays title, lead, thumbnail, metadata, and reading time, and returns a 404 for unknown articles. |

## Project structure

```text
frontend/
├── app/
│   ├── layout.tsx             # Root layout and metadata
│   ├── globals.css            # Global styles / design system
│   ├── page.tsx               # Home page
│   ├── search/page.tsx        # Search results
│   ├── news/page.tsx          # News list + cluster filter
│   └── article/[id]/page.tsx  # Article detail
├── components/
│   ├── Navbar.tsx             # Top navigation
│   ├── SearchResultCard.tsx   # Search result row/card
│   ├── NewsCard.tsx           # News grid card
│   ├── HomeCarousel.tsx       # Newest updates carousel
│   ├── BackButton.tsx
│   └── Tag.tsx                # Cluster tag
└── lib/
    ├── api.ts                 # Backend client + response mapping
    ├── types.ts               # Shared frontend types
    └── placeholders.ts        # Fallback author/lead text
```

## Backend integration

The frontend calls these backend endpoints from `lib/api.ts`:

| Frontend function | Backend endpoint | Used by |
|---|---|---|
| `getLatestArticles()` | `GET /` | Home carousel |
| `searchArticles(q, page, pageSize)` | `GET /search?q=&page=&page_size=` | Search page |
| `getClusters()` | `GET /clusters` | News page filters |
| `getClusterArticles(ids)` | `GET /clusters/{id}/articles` | News page cards |
| `getArticle(id)` | `GET /articles/{id}` | Article detail page |

Configuration:

- `API_URL` — backend base URL read on the server, defaulting to `http://localhost:8000`.
- Create `frontend/.env.local` when the backend is not on the default URL:

```env
API_URL=http://localhost:8000
```

## Installation and running

Prerequisites: Node.js, npm, and a running backend (see `../backend/README.md`).

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

### Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |

## User/demo flow

1. Open `/` and search for a Minecraft query (for example `deep freeze` or `nintendo switch 2 minecraft`).
2. View ranked results on `/search`.
3. Open `/news` and filter articles by cluster.
4. Select an article to view its detail page and estimated reading time.
5. Article content, thumbnails, and cluster tags are fetched live from the FastAPI backend.

## Current limitations

- Search result scores are returned by the backend but not displayed; `toCard` discards `score`.
- Only page 1 is fetched and there are no pagination controls yet.
- No model selector or dataset/model information display; the backend serves BM25 only.
- Empty searches show “No results found.” instead of a dedicated empty-query message.
- No automated frontend tests yet.
