export class BunkrDecrypt {
    static decryptUrl(encrypted: string, timestamp: number): string | null {
        try {
            const encryptedBuffer = Buffer.from(encrypted, 'base64');
            const timeKey = Math.floor(timestamp / 3600);
            const secretKey = `SECRET_KEY_${timeKey}`;
            const secretKeyBuffer = Buffer.from(secretKey, 'utf-8');

            const decryptedBuffer = Buffer.alloc(encryptedBuffer.length);

            for (let i = 0; i < encryptedBuffer.length; i++) {
                decryptedBuffer[i] = encryptedBuffer[i] ^ secretKeyBuffer[i % secretKeyBuffer.length];
            }

            return decryptedBuffer.toString('utf-8');
        } catch (error) {
            console.error('Decryption failed:', error);
            return null;
        }
    }
}
