import os
import concurrent.futures
from typing import Callable, Optional
from .utils.types import Provider, GalleryInfo
from .providers.pixeldrain import PixeldrainProvider
from .providers.bunkr import BunkrProvider

class PDBDownloader:
    def __init__(self):
        self.providers = [
            PixeldrainProvider(),
            BunkrProvider()
        ]

    def download(self, url: str, 
                 output_dir: str, 
                 concurrency: int = 3,
                 on_log: Optional[Callable[[str], None]] = None,
                 on_start: Optional[Callable[[str, int], None]] = None,
                 on_complete: Optional[Callable[[str], None]] = None,
                 on_error: Optional[Callable[[str, Exception], None]] = None):
        
        provider = next((p for p in self.providers if p.can_handle(url)), None)
        if not provider:
            raise ValueError(f"No provider found for {url}")

        if on_log: on_log(f"Found provider: {provider.name}")


        try:
            gallery = provider.get_gallery_info(url)
            if on_log: on_log(f"Gallery: {gallery.title} - {len(gallery.files)} files")
        except Exception as e:
            if on_error: on_error("Gallery Fetch", e)
            return


        safe_title = "".join(c for c in gallery.title if c.isalnum() or c in ' ._-').strip()
        gallery_dir = os.path.join(output_dir, safe_title)
        os.makedirs(gallery_dir, exist_ok=True)


        def process_file(file):
            try:
                if on_start: on_start(file.name, file.size)
                provider.download_file(file, gallery_dir)
                if on_complete: on_complete(file.name)
            except Exception as e:
                if on_error: on_error(file.name, e)

        with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as executor:
            executor.map(process_file, gallery.files)

        if on_log: on_log(f"Download completed for {gallery.title}")
