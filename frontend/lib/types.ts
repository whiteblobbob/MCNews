export type CardArticle = {
  id: string;
  thumbnail_url: string | null;
  cluster_name: string;
  title: string;
  excerpt: string;
  date: string;
};

export type SearchArticle = CardArticle & {
  score: number;
  rank: number;
};
