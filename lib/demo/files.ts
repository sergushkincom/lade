const DB_NAME = "lade-demo";
const STORE = "files";

const memory = new Map<string, Blob>();

function keyFor(token: string, fileId: string) {
  return `${token}/${fileId}`;
}

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open browser storage."));
  });
}

export async function putDemoFile(token: string, fileId: string, blob: Blob) {
  const key = keyFor(token, fileId);
  memory.set(key, blob);
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Could not keep that file in this browser."));
  });
}

export async function getDemoFile(token: string, fileId: string) {
  const key = keyFor(token, fileId);
  const cached = memory.get(key);
  if (cached) return cached;
  const db = await openDb();
  const blob = await new Promise<Blob | null>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(key);
    request.onsuccess = () => resolve((request.result as Blob | undefined) ?? null);
    request.onerror = () => reject(request.error ?? new Error("Could not read that file."));
  });
  if (blob) memory.set(key, blob);
  return blob;
}
