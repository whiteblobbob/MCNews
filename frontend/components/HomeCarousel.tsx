"use client";

import { useState } from "react";
import type { CardArticle } from "@/lib/types";
import NewsCard from "./NewsCard";

const PER_PAGE = 3;

export default function HomeCarousel({ articles }: { articles: CardArticle[] }) {
  const pages = Math.max(1, Math.ceil(articles.length / PER_PAGE));
  const [page, setPage] = useState(0);
  const visible = articles.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const go = (delta: number) => setPage((current) => (current + delta + pages) % pages);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <button
          type="button"
          className="icon-btn"
          onClick={() => go(-1)}
          aria-label="Previous news"
        >
          {"<"}
        </button>
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((article) => (
            <NewsCard key={article.id} article={article} />
          ))}
        </div>
        <button type="button" className="icon-btn" onClick={() => go(1)} aria-label="Next news">
          {">"}
        </button>
      </div>
      <div className="flex items-center justify-center gap-2">
        {Array.from({ length: pages }, (_, index) => (
          <button
            key={index}
            type="button"
            onClick={() => setPage(index)}
            aria-label={`Go to page ${index + 1}`}
            aria-current={index === page ? "true" : undefined}
            className={`size-2 rounded-full ${index === page ? "bg-white" : "bg-white/35"}`}
          />
        ))}
      </div>
    </div>
  );
}
