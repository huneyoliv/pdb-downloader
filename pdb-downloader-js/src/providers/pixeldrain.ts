import axios from 'axios';
import fs from 'fs-extra';
import path from 'path';
import { Provider, GalleryInfo, FileInfo } from '../utils/types';

export class PixeldrainProvider implements Provider {
    name = "Pixeldrain";

    canHandle(url: string): boolean {
        return url.includes('pixeldrain.com');
    }

    private getListId(url: string): string | null {
        const match = url.match(/pixeldrain\.com\/l\/([a-zA-Z0-9]+)/);
        return match ? match[1] : null;
    }

    private getFileId(url: string): string | null {
        const match = url.match(/pixeldrain\.com\/u\/([a-zA-Z0-9]+)/);
        return match ? match[1] : null;
    }

    async getGalleryInfo(url: string): Promise<GalleryInfo> {
        const listId = this.getListId(url);

        if (!listId) {
            const fileId = this.getFileId(url);
            if (fileId) {
                const infoUrl = `https://pixeldrain.com/api/file/${fileId}/info`;
                const response = await axios.get(infoUrl);
                const data: any = response.data;
                return {
                    id: fileId,
                    title: data.name || fileId,
                    totalSize: data.size,
                    files: [{
                        id: fileId,
                        name: data.name,
                        size: data.size,
                        extension: path.extname(data.name)
                    }]
                };
            }
            throw new Error("Invalid Pixeldrain list URL");
        }

        const apiUrl = `https://pixeldrain.com/api/list/${listId}`;
        try {
            const response = await axios.get(apiUrl);
            const data: any = response.data;

            const files: FileInfo[] = (data.files || []).map((f: any) => ({
                id: f.id,
                name: f.name,
                size: f.size,
                extension: path.extname(f.name),
                url: `https://pixeldrain.com/api/file/${f.id}`
            }));

            return {
                id: listId,
                title: data.title || "Pixeldrain Gallery",
                totalSize: files.reduce((acc, f) => acc + f.size, 0),
                files: files
            };

        } catch (error) {
            throw new Error(`Failed to fetch gallery info: ${error}`);
        }
    }

    async downloadFile(file: FileInfo, outputDir: string, getStream: boolean = false): Promise<any> {
        const downloadUrl = file.url || `https://pixeldrain.com/api/file/${file.id}`;
        const outputPath = path.join(outputDir, file.name);

        if (getStream) {
            const response = await axios({
                url: downloadUrl,
                method: 'GET',
                responseType: 'stream'
            });
            return response.data;
        }

        const writer = fs.createWriteStream(outputPath);
        const response = await axios({
            url: downloadUrl,
            method: 'GET',
            responseType: 'stream'
        });

        (response.data as any).pipe(writer);

        return new Promise((resolve, reject) => {
            writer.on('finish', resolve);
            writer.on('error', reject);
        });
    }
}
