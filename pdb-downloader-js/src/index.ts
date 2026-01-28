import fs from 'fs-extra';
import { DownloadOptions, Provider, GalleryInfo } from './utils/types';
import { PixeldrainProvider } from './providers/pixeldrain';
import { BunkrProvider } from './providers/bunkr';

export class PDBDownloader {
    private providers: Provider[] = [];

    constructor() {
        this.providers.push(new PixeldrainProvider());
        this.providers.push(new BunkrProvider());
    }

    async download(url: string, options: DownloadOptions): Promise<void> {
        const provider = this.providers.find(p => p.canHandle(url));
        if (!provider) {
            throw new Error(`No provider found for ${url}`);
        }

        options.onLog?.(`Found provider: ${provider.name}`);


        let gallery: GalleryInfo;
        try {
            gallery = await provider.getGalleryInfo(url);
            options.onLog?.(`Gallery: ${gallery.title} - ${gallery.files.length} files`);
        } catch (e) {
            options.onError?.("Gallery Fetch", e as Error);
            return;
        }


        const baseDir = options.outputDir;
        const galleryDir = `${baseDir}/${sanitizeFilename(gallery.title)}`;
        fs.ensureDirSync(galleryDir);


        const concurrency = options.concurrency || 3;
        const queue = [...gallery.files];

        const workers = Array(concurrency).fill(null).map(async () => {
            while (queue.length > 0) {
                const file = queue.shift();
                if (!file) break;

                try {
                    options.onStart?.(file.name, file.size);

                    await provider.downloadFile(file, galleryDir);

                    options.onComplete?.(file.name);
                } catch (e) {
                    options.onError?.(file.name, e as Error);
                }
            }
        });

        await Promise.all(workers);
        options.onLog?.(`Download completed for ${gallery.title}`);
    }
}

function sanitizeFilename(name: string): string {
    return name.replace(/[^a-zA-Z0-9 \._-]/g, '').trim();
}


export * from './utils/types';
export * from './providers/pixeldrain';
export * from './providers/bunkr';
