import base64
from itertools import cycle
import math

class BunkrDecrypt:
    @staticmethod
    def decrypt_url(encrypted: str, timestamp: int) -> str:
        try:
            encrypted_bytes = base64.b64decode(encrypted)
            time_key = math.floor(timestamp / 3600)
            secret_key = f"SECRET_KEY_{time_key}"
            secret_key_bytes = secret_key.encode("utf-8")
            cycled_key = cycle(secret_key_bytes)
            
            decrypted_bytes = bytearray(byte ^ next(cycled_key) for byte in encrypted_bytes)
            return decrypted_bytes.decode("utf-8", errors="ignore")
        except Exception as e:
            print(f"Decryption failed: {e}")
            return None
