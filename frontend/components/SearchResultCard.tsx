import Link from "next/link";
import type { SearchArticle } from "@/lib/types";
import Tag from "./Tag";

export default function SearchResultCard({ article }: { article: SearchArticle }) {
  return (
    <Link href={`/article/${article.id}`} className="result-card">
      <div className="result-card__thumb" style={
        article.thumbnail_url
          ? { backgroundImage: `url("${article.thumbnail_url}")` }
          : undefined
      } />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="result-card__meta flex-wrap">
          <Tag>{article.cluster_name}</Tag>
          <span>Updated {article.date}</span>
          <span className="ml-auto">Rank #{article.rank}</span>
          <span>Score {article.score.toFixed(4)}</span>
        </div>
        <h2 className="result-card__title">{article.title}</h2>
        <p className="result-card__excerpt">{article.excerpt}</p>
      </div>
    </Link>
  );
}
