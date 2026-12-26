import { Suspense } from "react";
import HomeCarousel from "@/components/HomeCarousel";
import { getLatestArticles } from "@/lib/api";

async function LatestUpdates() {
  const articles = await getLatestArticles();
  if (articles.length === 0) {
    return <p className="text-base leading-pixel text-muted">No articles available right now.</p>;
  }
  return <HomeCarousel articles={articles} />;
}

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="page-container flex flex-col items-center pt-12">
          <div className="flex w-full max-w-[760px] flex-col items-center gap-7">
            <h1 className="text-center text-[42px] leading-pixel text-white">
              Search Anything Around Minecraft
            </h1>
            <form
              action="/search"
              method="get"
              role="search"
              className="search-bar search-bar--hero max-w-[624px]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/search-light.svg"
                alt=""
                width={18}
                height={18}
                className="size-[18px] shrink-0"
              />
              <input
                type="text"
                name="q"
                placeholder="Search anything..."
                aria-label="Search anything around Minecraft"
                className="search-bar__input"
              />
            </form>
          </div>
        </div>
      </section>

      <section className="page-container pt-10 pb-12">
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[28px] leading-pixel text-white">Newest Updates</h2>
          </div>
          <Suspense fallback={<div className="h-[271px]" />}>
            <LatestUpdates />
          </Suspense>
        </div>
      </section>
    </>
  );
}
