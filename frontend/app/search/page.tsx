import Link from "next/link";
import { Suspense } from "react";
import Pagination from "@/components/Pagination";
import SearchResultCard from "@/components/SearchResultCard";
import { getClusters, OTHERS_LABEL, searchArticles } from "@/lib/api";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const PAGE_SIZE = 10;

function parsePage(value: string | string[] | undefined): number {
  const page = typeof value === "string" ? Number(value) : 1;
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function searchHref(query: string, cluster: string, page = 1): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (cluster) params.set("cluster", cluster);
  if (page > 1) params.set("page", String(page));
  const queryString = params.toString();
  return queryString ? `/search?${queryString}` : "/search";
}

async function SearchContent({ searchParams }: { searchParams: SearchParams }) {
  const { q, page: pageParam, cluster: clusterParam } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const cluster = typeof clusterParam === "string" ? clusterParam.trim() : "";
  const clusterId = cluster === "" ? null : Number(cluster);
  const clusters = await getClusters();

  const chips = [
    { label: "All", href: searchHref(query, ""), active: clusterId === null },
    ...clusters.map((item) => ({
      label: item.name?.trim() || OTHERS_LABEL,
      href: searchHref(query, String(item.id)),
      active: clusterId === item.id,
    })),
  ];

  let page = parsePage(pageParam);
  let result = query
    ? await searchArticles(query, page, PAGE_SIZE, clusterId)
    : { total: 0, articles: [] };
  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  if (query && result.total > 0 && page > totalPages) {
    page = totalPages;
    result = await searchArticles(query, page, PAGE_SIZE, clusterId);
  }
  const { total, articles } = result;

  const hrefForPage = (target: number) => searchHref(query, cluster, target);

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
            {cluster && <input type="hidden" name="cluster" value={cluster} />}
          </form>
          <nav className="flex flex-wrap gap-2" aria-label="Filter search by tag">
            {chips.map((chip) => (
              <Link
                key={chip.href}
                href={chip.href}
                aria-current={chip.active ? "page" : undefined}
                className={`filter-chip${chip.active ? " filter-chip--active" : ""}`}
              >
                {chip.label}
              </Link>
            ))}
          </nav>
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
