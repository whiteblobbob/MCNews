import time
import requests
import psycopg2
from bs4 import BeautifulSoup
from sklearn.feature_extraction.text import TfidfVectorizer

def scrape_articles(urls, delay=1):
    conn = psycopg2.connect(
    host="127.0.0.1",
    dbname="mcnews",
    user="postgres",
    password="postgres"
)

    cursor = conn.cursor()

    docs = {}

    for url in urls:
        print(f"Scraping {url}...")
        time.sleep(delay)  # Delay between requests to avoid overwhelming the server
        res = requests.get(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Accept-Language": "en-US,en;q=0.9",
            }
        )

        soup = BeautifulSoup(res.text, "html.parser")
        content = ""
        html_content = ""

        # thumbnail
        thumbnail_element = soup.find_all("img", class_="article-head__image")[0]
        thumbnail_url = thumbnail_element["src"]
        
        # header
        header_element = soup.find_all("h1", class_="MC_Heading_1")[0]
        title = header_element.get_text().replace("\n", "").replace("\xa0", "")
        content += title + " "

        # subheadline
        subheadline_element = soup.find_all("p", class_="MC_articleHeroA_header_subheadline")[0]
        subheadline = subheadline_element.get_text().replace("\n", "").replace("\xa0", "")
        content += subheadline + " "

        # content
        for element in soup.find_all("div", class_="MC_Link_Style_RichText")[:-2]:
            content += element.get_text(separator=" ").replace("\n", "").replace("\xa0", "") + " "
            html_content += element.decode_contents()

        article_id = url.rsplit("/", 1)[-1]
        docs[article_id] = {
            "url": url,
            "title": title,
            "subheadline": subheadline,
            "content": content.strip(),
            "thumbnail_url": thumbnail_url,
        }

        # add to db
        cursor.execute("""
            INSERT INTO articles (id, url, title, subheadline, content, html_content, thumbnail_url)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (id) DO NOTHING;
        """, (article_id, url, title, subheadline, content.strip(), html_content.strip(), thumbnail_url))

    conn.commit()

    return docs

def get_urls(size, limit, delay=1, page=1):
    api_url = "https://net-secondary.web.minecraft-services.net/api/v1.0/en-us/search"

    urls = []

    while True:
        if limit and page > limit:
            break

        print(f"Retrieving page {page}...")

        time.sleep(delay)  # Delay between requests to avoid overwhelming the server

        results = requests.get(
            api_url,
            {
                "page": page,
                "pageSize": size,
                "sortType": "Recent",
                "category": "News",
                "newsOnly": True,
                "geography": "ID"
            }
        ).json()["result"]["results"]

        if len(results) == 0:
            break

        urls.extend([res["url"] for res in results])
        page += 1

    return urls

if __name__ == "__main__":
    # retrieve url
    print("Retrieving URLs...")
    urls = get_urls(24, 6, page=5)

    print(f"Retrieved {len(urls)} URLs. Scraping articles...")
    docs = scrape_articles(urls)