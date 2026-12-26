import Link from "next/link";
import { Suspense } from "react";
import NewsCard from "@/components/NewsCard";
import { getClusterArticles, getClusters, OTHERS_LABEL } from "@/lib/api";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function NewsContent({ searchParams }: { searchParams: SearchParams }) {
  const { cluster } = await searchParams;
  const selected = (typeof cluster === "string" ? cluster.trim() : "").toLowerCase();
  const clusters = await getClusters();

  const named = new Map<string, { name: string; ids: number[] }>();
  const unnamedIds: number[] = [];
  for (const item of clusters) {
    const name = item.name?.trim();
    if (!name) {
      unnamedIds.push(item.id);
      continue;
    }
    const key = name.toLowerCase();
    const group = named.get(key);
    if (group) group.ids.push(item.id);
    else named.set(key, { name, ids: [item.id] });
  }

  const chips = [
    { label: "All", href: "/news", active: selected === "" },
    ...Array.from(named.entries()).map(([key, group]) => ({
      label: group.name,
      href: `/news?cluster=${encodeURIComponent(group.name)}`,
      active: selected === key,
    })),
    ...(unnamedIds.length > 0
      ? [
          {
            label: OTHERS_LABEL,
            href: `/news?cluster=${OTHERS_LABEL}`,
            active: selected === OTHERS_LABEL,
          },
        ]
      : []),
  ];

  let clusterIds: number[];
  if (!selected) clusterIds = clusters.map((item) => item.id);
  else if (selected === OTHERS_LABEL) clusterIds = unnamedIds;
  else clusterIds = named.get(selected)?.ids ?? [];

  const articles = await getClusterArticles(clusterIds);

  return (
    <>
      <nav className="flex flex-wrap gap-2" aria-label="Filter news">
        {chips.map((chip) => (
          <Link
            key={chip.label}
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
