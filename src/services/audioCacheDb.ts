import { cacheKeyPayload } from "../utils/ttsText";
const DB_NAME = "sagia_voice_audio_cache";
const DB_VERSION = 1;
const STORE_NAME = "chunks";
const MAX_ENTRIES = 150;
const MAX_TOTAL_BYTES = 100 * 1024 * 1024; // 100 MB cap

export interface StoredAudioEntry {
  key: string;
  blob: Blob;
  tokenCount: number;
  sizeBytes: number;
  lastAccessedAt: number;
}

export interface AudioCacheStats {
  count: number;
  totalBytes: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
          store.createIndex("lastAccessedAt", "lastAccessedAt", { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

/**
 * Computes a deterministic cache key from (engine, voice, speed, text).
 * Uses SHA-256 when Web Crypto is available, with an FNV-1a fallback.
 */
export async function hashCacheKey(
  engine: string,
  voice: string,
  speed: number,
  text: string,
): Promise<string> {
  const payload = cacheKeyPayload(engine, voice, speed, text);
  if (typeof crypto !== "undefined" && crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(payload);
      const digest = await crypto.subtle.digest("SHA-256", encoded);
      const bytes = new Uint8Array(digest);
      let hex = "";
      for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, "0");
      }
      return `${engine}_${hex.slice(0, 32)}`;
    } catch {
      // Fall through to synchronous FNV-1a hash
    }
  }

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b);
  }
  return `${engine}_${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}_${payload.length}`;
}

export async function getPersistentAudio(
  key: string,
): Promise<{ blob: Blob; tokenCount: number } | null> {
  const db = await openDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const entry = req.result as StoredAudioEntry | undefined;
        if (!entry || !(entry.blob instanceof Blob)) {
          resolve(null);
          return;
        }
        entry.lastAccessedAt = Date.now();
        store.put(entry);
        resolve({ blob: entry.blob, tokenCount: entry.tokenCount });
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function evictIfNeeded(db: IDBDatabase): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const entries = (req.result as StoredAudioEntry[]).sort(
          (a, b) => a.lastAccessedAt - b.lastAccessedAt,
        );
        let totalBytes = entries.reduce((sum, e) => sum + (e.sizeBytes || 0), 0);
        let count = entries.length;

        for (const entry of entries) {
          if (count <= MAX_ENTRIES && totalBytes <= MAX_TOTAL_BYTES) break;
          store.delete(entry.key);
          count -= 1;
          totalBytes -= entry.sizeBytes || 0;
        }
        resolve();
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function putPersistentAudio(
  key: string,
  blob: Blob,
  tokenCount: number,
): Promise<void> {
  const db = await openDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const entry: StoredAudioEntry = {
        key,
        blob,
        tokenCount,
        sizeBytes: blob.size,
        lastAccessedAt: Date.now(),
      };
      store.put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });

  await evictIfNeeded(db);
}

export async function deletePersistentAudio(key: string): Promise<void> {
  const db = await openDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearPersistentAudioCache(): Promise<void> {
  const db = await openDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getPersistentAudioStats(): Promise<AudioCacheStats> {
  const db = await openDb();
  if (!db) return { count: 0, totalBytes: 0 };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const entries = req.result as StoredAudioEntry[];
        const totalBytes = entries.reduce((sum, e) => sum + (e.sizeBytes || 0), 0);
        resolve({ count: entries.length, totalBytes });
      };
      req.onerror = () => resolve({ count: 0, totalBytes: 0 });
    } catch {
      resolve({ count: 0, totalBytes: 0 });
    }
  });
}
