export interface DownloadOptions {
    outputDir: string;
    concurrency?: number;

    onProgress?: (file: string, current: number, total: number) => void;

    onStart?: (file: string, totalSize: number) => void;

    onComplete?: (file: string) => void;

    onError?: (file: string, error: Error) => void;

    onLog?: (message: string) => void;
}

export interface GalleryInfo {
    id: string;
    title: string;
    files: FileInfo[];
    totalSize: number;
}

export interface FileInfo {
    id: string;
    name: string;
    size: number;
    url?: string;
    extension?: string;
}

export interface Provider {
    name: string;
    canHandle(url: string): boolean;
    getGalleryInfo(url: string): Promise<GalleryInfo>;
    downloadFile(file: FileInfo, outputDir: string, getStream?: boolean): Promise<void>;
}
