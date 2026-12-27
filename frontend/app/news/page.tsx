import Link from "next/link";
import { Suspense } from "react";
import NewsCard from "@/components/NewsCard";
import Pagination from "@/components/Pagination";
import { getArticles, getClusterArticles, getClusters, OTHERS_LABEL } from "@/lib/api";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const PAGE_SIZE = 6;

function parsePage(value: string | string[] | undefined): number {
  const page = typeof value === "string" ? Number(value) : 1;
  return Number.isInteger(page) && page > 0 ? page : 1;
}

async function NewsContent({ searchParams }: { searchParams: SearchParams }) {
  const { cluster: clusterParam, page: pageParam } = await searchParams;
  const cluster = typeof clusterParam === "string" ? clusterParam.trim() : "";
  const selectedId = cluster === "" ? null : Number(cluster);
  const clusters = await getClusters();

  const chips = [
    { label: "All", href: "/news", active: selectedId === null },
    ...clusters.map((item) => ({
      label: item.name?.trim() || OTHERS_LABEL,
      href: `/news?cluster=${item.id}`,
      active: selectedId === item.id,
    })),
  ];

  const fetchArticles = (targetPage: number) =>
    selectedId === null
      ? getArticles(targetPage, PAGE_SIZE)
      : getClusterArticles(selectedId, targetPage, PAGE_SIZE);

  let page = parsePage(pageParam);
  let result = await fetchArticles(page);
  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  if (result.total > 0 && page > totalPages) {
    page = totalPages;
    result = await fetchArticles(page);
  }
  const { articles } = result;

  const hrefForPage = (target: number) => {
    const params = new URLSearchParams();
    if (cluster) params.set("cluster", cluster);
    if (target > 1) params.set("page", String(target));
    const queryString = params.toString();
    return queryString ? `/news?${queryString}` : "/news";
  };

  return (
    <>
      <nav className="flex flex-wrap gap-2" aria-label="Filter news">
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

      {articles.length === 0 ? (
        <p className="text-base leading-pixel text-muted">No articles found.</p>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <NewsCard key={article.id} article={article} />
          ))}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} hrefForPage={hrefForPage} />
    </>
  );
}

export default function NewsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="page-container pt-12 pb-16">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="page-title">News</h1>
          <p className="text-base leading-pixel text-muted">
            Latest updates, patches, and community stories.
          </p>
        </div>

        <Suspense fallback={<p className="text-base leading-pixel text-muted">Loading…</p>}>
          <NewsContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
