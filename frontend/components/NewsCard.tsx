import Link from "next/link";
import type { CardArticle } from "@/lib/types";
import Tag from "./Tag";

export default function NewsCard({ article }: { article: CardArticle }) {
  return (
    <Link href={`/article/${article.id}`} className="news-card">
      <div
        className="news-card__thumb"
        style={
          article.thumbnail_url
            ? { backgroundImage: `url("${article.thumbnail_url}")` }
            : undefined
        }
      >
        <span className="absolute top-3 left-3">
          <Tag>{article.cluster_name}</Tag>
        </span>
      </div>
      <div className="news-card__body">
        <h3 className="news-card__title">{article.title}</h3>
        <p className="news-card__excerpt">{article.excerpt}</p>
      </div>
    </Link>
  );
}
