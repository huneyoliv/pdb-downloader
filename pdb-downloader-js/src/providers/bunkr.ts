import axios from 'axios';
import fs from 'fs-extra';
import path from 'path';
import * as cheerio from 'cheerio';
import { Provider, GalleryInfo, FileInfo } from '../utils/types';
import { BunkrDecrypt } from '../utils/bunkr-decrypt';

export class BunkrProvider implements Provider {
    name = "Bunkr";
    private domains = ['bunkr.cr', 'bunkr.su', 'bunkr.la', 'bunkrr.su'];

    canHandle(url: string): boolean {
        return this.domains.some(d => url.includes(d));
    }

    private async fetchPage(url: string): Promise<string> {
        const response = await axios.get(url, {
            headers: {
                "User-Agent": "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:136.0) Gecko/20100101 Firefox/136.0"
            }
        });
        return response.data as string;
    }

    async getGalleryInfo(url: string): Promise<GalleryInfo> {
        try {
            const html = await this.fetchPage(url);
            const $ = cheerio.load(html);

            const title = $("h1").first().text().trim() || "Unknown Bunkr Album";
            const files: FileInfo[] = [];

            const extractItems = (ch: cheerio.CheerioAPI) => {
                const items: string[] = [];
                ch("a.after\\:absolute.after\\:z-10.after\\:inset-0").each((_, el) => {
                    const href = ch(el).attr('href');
                    if (href) {
                        const host = new URL(url).origin;
                        items.push(href.startsWith('http') ? href : `${host}${href}`);
                    }
                });
                return items;
            };

            const itemUrls = extractItems($);

            const paginationText = $("nav.pagination").text();
            if (paginationText) {
                const pages = (paginationText.match(/\d+/g) || []).map(Number);
                const maxPage = Math.max(...pages, 0);

                for (let p = 2; p <= maxPage; p++) {
                    const pageUrl = `${url}?page=${p}`;
                    try {
                        const pHtml = await this.fetchPage(pageUrl);
                        const p$ = cheerio.load(pHtml);
                        const pItems = extractItems(p$);
                        itemUrls.push(...pItems);
                    } catch (e) {
                        console.warn(`Failed to fetch page ${p}: ${e}`);
                    }
                }
            }

            itemUrls.forEach((u) => {
                files.push({
                    id: u,
                    name: u.split('/').pop() || 'unknown',
                    size: 0,
                    url: u
                });
            });

            return {
                id: url,
                title,
                files,
                totalSize: 0
            };

        } catch (error) {
            throw new Error(`Failed to fetch Bunkr gallery: ${error}`);
        }
    }

    private async getDownloadLink(itemUrl: string): Promise<{ url: string, filename: string } | null> {
        try {
            const html = await this.fetchPage(itemUrl);
            const $ = cheerio.load(html);

            let slug = itemUrl.split('/').pop() || '';
            if (!slug.match(/^[a-zA-Z0-9_-]+$/)) {
                $('script').each((_, el) => {
                    const txt = $(el).html() || '';
                    const match = txt.match(/const\s+slug\s*=\s*"([a-zA-Z0-9_-]+)"/);
                    if (match) slug = match[1];
                });
            }

            const filename = $("h1").first().text().trim() || slug;

            const apiEndpoint = "https://bunkr.cr/api/vs";
            const apiResp = await axios.post(apiEndpoint, { slug }, {
                headers: {
                    "User-Agent": "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:136.0) Gecko/20100101 Firefox/136.0"
                }
            });

            const data: any = apiResp.data;
            if (data && data.url) {
                const decrypted = BunkrDecrypt.decryptUrl(data.url, data.timestamp);
                if (decrypted) return { url: decrypted, filename };
            }

        } catch (e) {
            console.error(`Error getting download link for ${itemUrl}: ${e}`);
        }
        return null;
    }

    async downloadFile(file: FileInfo, outputDir: string, getStream: boolean = false): Promise<any> {
        const linkInfo = await this.getDownloadLink(file.url!);

        if (!linkInfo) throw new Error("Could not resolve real download link");

        const { url: downloadUrl, filename } = linkInfo;
        const finalFilename = sanitizeFilename(filename);
        const outputPath = path.join(outputDir, finalFilename);

        if (getStream) {
            const response = await axios({
                url: downloadUrl,
                method: 'GET',
                responseType: 'stream',
                headers: { "Referer": "https://get.bunkrr.su/" }
            });
            return response.data;
        }

        const writer = fs.createWriteStream(outputPath);
        const response = await axios({
            url: downloadUrl,
            method: 'GET',
            responseType: 'stream',
            headers: { "Referer": "https://get.bunkrr.su/" }
        });

        (response.data as any).pipe(writer);

        return new Promise((resolve, reject) => {
            writer.on('finish', resolve);
            writer.on('error', reject);
        });
    }
}

function sanitizeFilename(name: string): string {
    return name.replace(/[^a-zA-Z0-9 \._-]/g, '').trim();
}
