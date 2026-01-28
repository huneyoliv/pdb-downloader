from abc import ABC, abstractmethod
from typing import List, Optional, Dict, Any
from dataclasses import dataclass

@dataclass
class FileInfo:
    id: str
    name: str
    size: int
    url: Optional[str] = None
    extension: Optional[str] = None

@dataclass
class GalleryInfo:
    id: str
    title: str
    files: List[FileInfo]
    total_size: int

class Provider(ABC):
    @property
    @abstractmethod
    def name(self) -> str:

        pass

    @abstractmethod
    def can_handle(self, url: str) -> bool:

        pass

    @abstractmethod
    def get_gallery_info(self, url: str) -> GalleryInfo:

        pass

    @abstractmethod
    def download_file(self, file: FileInfo, output_dir: str):

        pass
