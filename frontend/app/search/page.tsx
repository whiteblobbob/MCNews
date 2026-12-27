import { Suspense } from "react";
import Pagination from "@/components/Pagination";
import SearchResultCard from "@/components/SearchResultCard";
import { searchArticles } from "@/lib/api";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const PAGE_SIZE = 10;

function parsePage(value: string | string[] | undefined): number {
  const page = typeof value === "string" ? Number(value) : 1;
  return Number.isInteger(page) && page > 0 ? page : 1;
}

async function SearchContent({ searchParams }: { searchParams: SearchParams }) {
  const { q, page: pageParam } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  let page = parsePage(pageParam);
  let result = query ? await searchArticles(query, page, PAGE_SIZE) : { total: 0, articles: [] };
  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  if (query && result.total > 0 && page > totalPages) {
    page = totalPages;
    result = await searchArticles(query, page, PAGE_SIZE);
  }
  const { total, articles } = result;

  const hrefForPage = (target: number) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (target > 1) params.set("page", String(target));
    const queryString = params.toString();
    return queryString ? `/search?${queryString}` : "/search";
  };

  return (
    <div className="page-container pt-12 pb-16">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-4">
          <h1 className="page-title">Search Results</h1>
          <form action="/search" method="get" role="search" className="search-bar search-bar--page">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/search.svg"
              alt=""
              width={16}
              height={16}
              className="size-4 shrink-0"
            />
            <input
              type="text"
              name="q"
              defaultValue={query}
              placeholder="Search anything..."
              aria-label="Search"
              className="search-bar__input"
            />
          </form>
          <p className="text-sm leading-pixel text-muted">
            Showing {total} {total === 1 ? "result" : "results"}
          </p>
        </div>

        <div className="flex flex-col gap-4">
          {articles.map((article) => (
            <SearchResultCard key={article.id} article={article} />
          ))}
          {articles.length === 0 && (
            <p className="text-base leading-pixel text-muted">No results found.</p>
          )}
        </div>

        <Pagination page={page} totalPages={totalPages} hrefForPage={hrefForPage} />
      </div>
    </div>
  );
}

export default function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<div className="page-container pt-12 pb-16" />}>
      <SearchContent searchParams={searchParams} />
    </Suspense>
  );
}
