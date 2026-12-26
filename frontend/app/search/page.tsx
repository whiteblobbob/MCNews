import { Suspense } from "react";
import SearchResultCard from "@/components/SearchResultCard";
import { searchArticles } from "@/lib/api";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function SearchContent({ searchParams }: { searchParams: SearchParams }) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const { total, articles } = query
    ? await searchArticles(query)
    : { total: 0, articles: [] };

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
