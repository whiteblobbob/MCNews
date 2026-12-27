import Link from "next/link";

type PaginationProps = {
  page: number;
  totalPages: number;
  hrefForPage: (page: number) => string;
};

type PageItem =
  | { type: "page"; value: number }
  | { type: "ellipsis"; key: string };

function getPageItems(page: number, totalPages: number): PageItem[] {
  const visible = new Set([1, totalPages, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((value) => visible.add(value));
  if (page >= totalPages - 2) {
    [totalPages - 3, totalPages - 2, totalPages - 1].forEach((value) => visible.add(value));
  }

  const ordered = [...visible].filter((value) => value >= 1 && value <= totalPages).sort((a, b) => a - b);
  const items: PageItem[] = [];
  let previous = 0;
  for (const value of ordered) {
    if (value - previous > 1) {
      items.push({ type: "ellipsis", key: `ellipsis-${previous}-${value}` });
    }
    items.push({ type: "page", value });
    previous = value;
  }
  return items;
}

export default function Pagination({ page, totalPages, hrefForPage }: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav className="pagination" aria-label="Pagination">
      {page > 1 ? (
        <Link href={hrefForPage(page - 1)} className="pagination__link" aria-label="Previous page">
          {"<"}
        </Link>
      ) : (
        <span className="pagination__link pagination__link--disabled" aria-disabled="true">
          {"<"}
        </span>
      )}

      {getPageItems(page, totalPages).map((item) =>
        item.type === "ellipsis" ? (
          <span key={item.key} className="pagination__ellipsis" aria-hidden="true">
            …
          </span>
        ) : (
          <Link
            key={item.value}
            href={hrefForPage(item.value)}
            aria-label={`Page ${item.value}`}
            aria-current={item.value === page ? "page" : undefined}
            className={`pagination__link${item.value === page ? " pagination__link--active" : ""}`}
          >
            {item.value}
          </Link>
        ),
      )}

      {page < totalPages ? (
        <Link href={hrefForPage(page + 1)} className="pagination__link" aria-label="Next page">
          {">"}
        </Link>
      ) : (
        <span className="pagination__link pagination__link--disabled" aria-disabled="true">
          {">"}
        </span>
      )}
    </nav>
  );
}
