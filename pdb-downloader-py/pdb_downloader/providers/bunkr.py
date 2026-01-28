import os
import re
import requests
from bs4 import BeautifulSoup
from urllib.parse import urlparse
from ..utils.types import Provider, GalleryInfo, FileInfo
from ..utils.bunkr_decrypt import BunkrDecrypt

class BunkrProvider(Provider):
    def __init__(self):
        self.domains = ['bunkr.cr', 'bunkr.su', 'bunkr.la', 'bunkrr.su']
        self.headers = {
            "User-Agent": "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:136.0) Gecko/20100101 Firefox/136.0"
        }

    @property
    def name(self) -> str:
        return "Bunkr"

    def can_handle(self, url: str) -> bool:
        return any(d in url for d in self.domains)

    def _fetch_page(self, url: str) -> str:
        response = requests.get(url, headers=self.headers, timeout=30)
        return response.text

    def get_gallery_info(self, url: str) -> GalleryInfo:
        try:
            html = self._fetch_page(url)
            soup = BeautifulSoup(html, 'html.parser')
            
            title_elem = soup.find("h1")
            title = title_elem.get_text(strip=True) if title_elem else "Unknown Bunkr Album"

            files = []
            item_urls = []

            def extract_items(s):
                items = s.select("a.after\\:absolute.after\\:z-10.after\\:inset-0")
                found = []
                for item in items:
                    href = item.get('href')
                    if href:
                        if href.startswith('http'):
                            found.append(href)
                        else:
                            parsed = urlparse(url)
                            found.append(f"{parsed.scheme}://{parsed.netloc}{href}")
                return found

            item_urls.extend(extract_items(soup))


            pagination = soup.find("nav", class_="pagination")
            if pagination:
                page_nums = re.findall(r'\d+', pagination.get_text())
                if page_nums:
                    max_page = max(int(p) for p in page_nums)
                    for page in range(2, max_page + 1):
                        page_url = f"{url}?page={page}"
                        try:
                            p_html = self._fetch_page(page_url)
                            p_soup = BeautifulSoup(p_html, 'html.parser')
                            item_urls.extend(extract_items(p_soup))
                        except Exception as e:
                            print(f"Failed to fetch page {page}: {e}")

            for u in item_urls:
                files.append(FileInfo(
                    id=u,
                    name=u.split('/')[-1] or 'unknown',
                    size=0,
                    url=u
                ))

            return GalleryInfo(
                id=url,
                title=title,
                files=files,
                total_size=0
            )

        except Exception as e:
            raise Exception(f"Failed to fetch Bunkr gallery: {e}")

    def _get_download_link(self, item_url: str):
        try:
            html = self._fetch_page(item_url)
            soup = BeautifulSoup(html, 'html.parser')

            slug = item_url.rstrip("/").split("/")[-1]
            if not re.match(r'^[a-zA-Z0-9_-]+$', slug):
                for script in soup.find_all("script"):
                    text = script.get_text() if script.get_text() else ""
                    match = re.search(r'const\s+slug\s*=\s*"([a-zA-Z0-9_-]+)"', text)
                    if match:
                        slug = match.group(1)
                        break
            
            filename_elem = soup.find("h1")
            filename = filename_elem.get_text(strip=True) if filename_elem else slug

            api_endpoint = "https://bunkr.cr/api/vs"
            api_resp = requests.post(api_endpoint, json={"slug": slug}, headers=self.headers)
            
            data = api_resp.json()
            if data and data.get("url"):
                decrypted = BunkrDecrypt.decrypt_url(data["url"], data["timestamp"])
                if decrypted:
                    return decrypted, filename
            
        except Exception as e:
            print(f"Error getting download link for {item_url}: {e}")
        return None, None

    def download_file(self, file: FileInfo, output_dir: str):

        download_url, filename = self._get_download_link(file.url)
        
        if not download_url:
            raise Exception("Could not resolve real download link")
        
        safe_filename = "".join(c for c in filename if c.isalnum() or c in ' ._-').strip()
        output_path = os.path.join(output_dir, safe_filename)

        headers = self.headers.copy()
        headers["Referer"] = "https://get.bunkrr.su/"

        with requests.get(download_url, headers=headers, stream=True) as r:
            r.raise_for_status()
            with open(output_path, 'wb') as f:
                for chunk in r.iter_content(chunk_size=8192):
                    f.write(chunk)
