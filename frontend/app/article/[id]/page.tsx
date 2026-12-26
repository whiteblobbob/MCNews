import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BackButton from "@/components/BackButton";
import Tag from "@/components/Tag";
import { getArticle } from "@/lib/api";
import { PLACEHOLDER_AUTHOR } from "@/lib/placeholders";

type Params = Promise<{ id: string }>;

// Article content is request-time only; render it blocking so unknown ids return a real 404.
export const instant = false;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const article = await getArticle(id);
  return { title: article ? `${article.title} — MineSearch` : "MineSearch" };
}

export default async function ArticlePage({ params }: { params: Params }) {
  const { id } = await params;
  const article = await getArticle(id);
  if (!article) notFound();

  const meta = [`By ${PLACEHOLDER_AUTHOR}`, article.date, `${article.readTime} min read`].join(
    "  •  ",
  );

  return (
    <div className="page-container pt-12 pb-16">
      <div className="flex flex-col gap-8">
        <BackButton />

        <article className="flex flex-col gap-6">
          <header className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Tag>{article.cluster_name}</Tag>
              <p className="text-sm leading-pixel whitespace-pre text-muted">{meta}</p>
            </div>
            <h1 className="article-title max-w-[900px]">{article.title}</h1>
            <p className="article-lead max-w-[900px]">{article.lead}</p>
          </header>


          <img
            src={article.thumbnail_url ?? "/images/hero-bg.jpg"}
            alt={article.title}
            className="article-hero"
          />

          {article.html && (
            <div className="article-html" dangerouslySetInnerHTML={{ __html: article.html }} />
          )}
        </article>
      </div>
    </div>
  );
}
