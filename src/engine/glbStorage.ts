const DB_NAME = 'orbitcel_assets_db';
const STORE_NAME = 'custom_glb';
const ACTIVE_KEY = 'active_glb_v1';

interface StoredGlbRecord {
  name: string;
  blob: Blob;
  savedAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka IndexedDB'));
  });
}

export async function saveCustomGlbToIndexedDb(file: File): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const rec: StoredGlbRecord = { name: file.name, blob: file, savedAt: Date.now() };
      tx.objectStore(STORE_NAME).put(rec, ACTIVE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Graceful no-op in private mode / restricted contexts
  }
}

export async function loadCustomGlbFromIndexedDb(): Promise<{ url: string; name: string } | null> {
  try {
    const db = await openDb();
    const rec = await new Promise<StoredGlbRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(ACTIVE_KEY);
      req.onsuccess = () => resolve(req.result as StoredGlbRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!rec || !rec.blob) return null;
    return {
      url: URL.createObjectURL(rec.blob),
      name: rec.name,
    };
  } catch {
    return null;
  }
}

export async function clearCustomGlbFromIndexedDb(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(ACTIVE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}
