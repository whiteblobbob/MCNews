import requests
from bs4 import BeautifulSoup
from sklearn.feature_extraction.text import TfidfVectorizer

def scrape_articles(urls):
    docs = {}

    for url in urls:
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
        
        for element in soup.find_all("div", class_="MC_Link_Style_RichText")[:-2]:
            content += element.get_text(strip=True) + " "

        docs[url] = content.strip()

    return docs

if __name__ == "__main__":
    urls = [
        "https://www.minecraft.net/en-us/article/minecraft-26-4-snapshot-9",
        "https://www.minecraft.net/en-us/article/minecraft-preview-26-70-26",
        "https://www.minecraft.net/en-us/article/twitchcon-gamedrop-name",
        "https://www.minecraft.net/en-us/article/the-humblers-awaken",
        "https://www.minecraft.net/en-us/article/twitchcon-gamedrop-features",
    ]

    articles = scrape_articles(urls)
    print(articles)