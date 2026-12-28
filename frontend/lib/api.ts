import { cache } from "react";
import { PLACEHOLDER_LEAD } from "./placeholders";
import type { CardArticle, SearchArticle } from "./types";

const API_URL = process.env.API_URL ?? "http://localhost:8000";

type ArticleRow = {
  id: string;
  url: string;
  thumbnail_url: string | null;
  title: string | null;
  subheadline: string | null;
  content: string;
  created_at: string;
  cluster_id: number | null;
  cluster_name: string | null;
};

export type Cluster = {
  id: number;
  name: string | null;
};

export const OTHERS_LABEL = "Others";

type SearchRow = ArticleRow & { score: number };

type SearchResponse = {
  success: boolean;
  q: string;
  page: number;
  page_size: number;
  total: number;
  result: SearchRow[];
};

type LatestResponse = {
  success: boolean;
  result: ArticleRow[];
};

type PaginatedArticlesResponse = {
  success: boolean;
  page: number;
  page_size: number;
  total: number;
  result: ArticleRow[];
};

type ArticleResponse = {
  success: boolean;
  result: {
    id: string;
    url: string;
    title: string | null;
    subheadline: string | null;
    created_at: string;
    thumbnail_url: string | null;
    cluster_name: string | null;
    html_content: string;
  };
};

type ClustersResponse = {
  success: boolean;
  result: Cluster[];
};

export type SearchResult = {
  total: number;
  articles: SearchArticle[];
};

export type PaginatedArticles = {
  total: number;
  articles: CardArticle[];
};

export type ArticleDetailView = {
  id: string;
  thumbnail_url: string | null;
  cluster_name: string;
  title: string;
  lead: string;
  date: string;
  readTime: number;
  html: string;
};

// Average silent reading speed for English non-fiction: 238 wpm (Brysbaert, 2019).
// shortcut: ignores images/figures (stripped placeholders), which would add ~12s each.
const WORDS_PER_MINUTE = 238;

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${API_URL}${path}`, { cache: "no-store" });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString().slice(0, 10);
}

function toImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `https://www.minecraft.net${path.startsWith("/") ? "" : "/"}${path}`;
}

// Fallback while older backend rows have no title saved yet.
function humanizeId(id: string): string {
  let slug = id;
  while (/(\d+)-(\d+)/.test(slug)) {
    slug = slug.replace(/(\d+)-(\d+)/g, "$1.$2");
  }
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function makeExcerpt(content: string, length = 140): string {
  const text = content.replace(/\s+/g, " ").trim();
  if (text.length <= length) return text;
  const cut = text.slice(0, length);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : length).trim()}…`;
}

function toClusterName(name: string | null | undefined): string {
  return name?.trim() || OTHERS_LABEL;
}

function toCard(row: ArticleRow): CardArticle {
  return {
    id: row.id,
    thumbnail_url: toImageUrl(row.thumbnail_url),
    cluster_name: toClusterName(row.cluster_name),
    title: row.title?.trim() || humanizeId(row.id),
    excerpt: makeExcerpt(row.content),
    date: formatDate(row.created_at),
  };
}

export async function getLatestArticles(): Promise<CardArticle[]> {
  const data = await getJson<LatestResponse>("/");
  return data?.result?.map(toCard) ?? [];
}

export async function searchArticles(
  q: string,
  page = 1,
  pageSize = 10,
  clusterId?: number | null,
): Promise<SearchResult> {
  const params = new URLSearchParams({
    q,
    page: String(page),
    page_size: String(pageSize),
  });
  if (clusterId != null) params.set("cluster_id", String(clusterId));
  const data = await getJson<SearchResponse>(`/search?${params.toString()}`);
  if (!data) return { total: 0, articles: [] };
  const start = (page - 1) * pageSize;
  return {
    total: data.total,
    articles: data.result.map((row, index) => ({
      ...toCard(row),
      score: Number(row.score),
      rank: start + index + 1,
    })),
  };
}

export async function getClusters(): Promise<Cluster[]> {
  const data = await getJson<ClustersResponse>("/clusters");
  return data?.result ?? [];
}

export async function getArticles(page = 1, pageSize = 10): Promise<PaginatedArticles> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  const data = await getJson<PaginatedArticlesResponse>(`/articles?${params.toString()}`);
  if (!data) return { total: 0, articles: [] };
  return {
    total: data.total,
    articles: data.result.map(toCard),
  };
}

export async function getClusterArticles(
  clusterId: number,
  page = 1,
  pageSize = 10,
): Promise<PaginatedArticles> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  const data = await getJson<PaginatedArticlesResponse>(
    `/clusters/${clusterId}/articles?${params.toString()}`,
  );
  if (!data) return { total: 0, articles: [] };
  return {
    total: data.total,
    articles: data.result.map(toCard),
  };
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&quot;": '"',
  "&#39;": "'",
  "&lt;": "<",
  "&gt;": ">",
  "&nbsp;": " ",
};

function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&(amp|quot|#39|lt|gt|nbsp);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\s+/g, " ")
    .trim();
}

function extractFirstTag(html: string, tag: string): { text: string; rest: string } | null {
  const match = html.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  if (!match) return null;
  return { text: stripTags(match[1]), rest: html.replace(match[0], "") };
}

export const getArticle = cache(async (id: string): Promise<ArticleDetailView | null> => {
  const data = await getJson<ArticleResponse>(`/articles/${encodeURIComponent(id)}`);
  if (!data?.success || !data.result) return null;

  // Images/embeds are empty placeholders for now.
  const clean = data.result.html_content
    .replace(/<(script|style|iframe|picture|figure)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<img\b[^>]*>/gi, "");

  const heading = extractFirstTag(clean, "h1");
  const subtitle = extractFirstTag(heading?.rest ?? clean, "h2");
  const words = stripTags(clean).split(/\s+/).filter(Boolean).length;

  return {
    id: data.result.id,
    title: data.result.title?.trim() || heading?.text || humanizeId(id),
    lead: data.result.subheadline?.trim() || subtitle?.text || PLACEHOLDER_LEAD,
    date: formatDate(data.result.created_at),
    readTime: Math.max(1, Math.ceil(words / WORDS_PER_MINUTE)),
    thumbnail_url: toImageUrl(data.result.thumbnail_url),
    cluster_name: toClusterName(data.result.cluster_name),
    html: subtitle?.rest ?? heading?.rest ?? clean,
  };
});
