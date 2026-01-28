import os
import re
import requests
from ..utils.types import Provider, GalleryInfo, FileInfo

class PixeldrainProvider(Provider):
    @property
    def name(self) -> str:
        return "Pixeldrain"

    def can_handle(self, url: str) -> bool:
        return 'pixeldrain.com' in url

    def _get_list_id(self, url: str) -> str:
        match = re.search(r'pixeldrain\.com/l/([a-zA-Z0-9]+)', url)
        return match.group(1) if match else None

    def _get_file_id(self, url: str) -> str:
        match = re.search(r'pixeldrain\.com/u/([a-zA-Z0-9]+)', url)
        return match.group(1) if match else None

    def get_gallery_info(self, url: str) -> GalleryInfo:
        list_id = self._get_list_id(url)
        
        if not list_id:
            file_id = self._get_file_id(url)
            if file_id:
                 info_url = f"https://pixeldrain.com/api/file/{file_id}/info"
                 response = requests.get(info_url)
                 data = response.json()
                 return GalleryInfo(
                    id=file_id,
                    title=data.get('name', file_id),
                    total_size=data.get('size', 0),
                    files=[FileInfo(
                        id=file_id,
                        name=data.get('name', 'unknown'),
                        size=data.get('size', 0),
                        extension=os.path.splitext(data.get('name', ''))[1]
                    )]
                 )
            raise ValueError("Invalid Pixeldrain list URL")

        api_url = f"https://pixeldrain.com/api/list/{list_id}"
        try:
            response = requests.get(api_url)
            data = response.json()
            
            files = []
            for f in data.get('files', []):
                files.append(FileInfo(
                    id=f.get('id', ''),
                    name=f.get('name', 'unknown'),
                    size=f.get('size', 0),
                    extension=os.path.splitext(f.get('name', ''))[1],
                    url=f"https://pixeldrain.com/api/file/{f.get('id')}"
                ))
            
            return GalleryInfo(
                id=list_id,
                title=data.get('title', "Pixeldrain Gallery"),
                total_size=sum(f.size for f in files),
                files=files
            )

        except Exception as e:
            raise Exception(f"Failed to fetch gallery info: {e}")

    def download_file(self, file: FileInfo, output_dir: str):
        download_url = file.url or f"https://pixeldrain.com/api/file/{file.id}"
        output_path = os.path.join(output_dir, file.name)
        
        with requests.get(download_url, stream=True) as r:
            r.raise_for_status()
            with open(output_path, 'wb') as f:
                for chunk in r.iter_content(chunk_size=8192):
                    f.write(chunk)
