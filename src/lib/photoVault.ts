/**
 * Device vault: images that must outlive the school roster kept in app storage.
 * Passport photos and SPIP receipts live here, keyed by record id, and are never sent anywhere.
 */
const DB_NAME = "edureport-vault";
const STORE = "files";

export const photoKey = (studentId: string) => `photo:${studentId}`;
export const receiptKey = (entryId: string) => `receipt:${entryId}`;

let dbPromise: Promise<IDBDatabase | null> | null = null;
function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  dbPromise ??= new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbPromise;
}

function run(mode: IDBTransactionMode, work: (s: IDBObjectStore) => void): Promise<boolean> {
  return openDb().then((db) => new Promise<boolean>((resolve) => {
    if (!db) return resolve(false);
    try {
      const tx = db.transaction(STORE, mode);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
      work(tx.objectStore(STORE));
    } catch { resolve(false); }
  }));
}

/** Save images; resolves false when this browser has no usable device storage. */
export function vaultPutMany(items: [key: string, image: string][]): Promise<boolean> {
  if (!items.length) return Promise.resolve(true);
  return run("readwrite", (s) => { for (const [k, v] of items) s.put(v, k); });
}
export const vaultPut = (key: string, image: string) => vaultPutMany([[key, image]]);
export const vaultDelete = (key: string) => run("readwrite", (s) => { s.delete(key); });

/** Images found for the given keys (missing keys are simply absent). */
export async function vaultGetMany(keys: string[]): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  if (!keys.length) return found;
  await run("readonly", (s) => {
    for (const k of keys) {
      const req = s.get(k);
      req.onsuccess = () => { if (typeof req.result === "string" && req.result) found.set(k, req.result); };
    }
  });
  return found;
}

type WithPhoto = { id: string; photo?: string | undefined };

/** Photos that are new or changed since the previous roster — the ones worth saving to the vault. */
export function changedPhotos(prev: WithPhoto[], next: WithPhoto[]): [key: string, image: string][] {
  const before = new Map(prev.map((s) => [s.id, s.photo ?? ""]));
  return next.filter((s) => s.photo && before.get(s.id) !== s.photo).map((s) => [photoKey(s.id), s.photo!]);
}

/** Put vault photos back on learners that have none; learners that already carry a photo are left alone. */
export function attachPhotos<T extends WithPhoto>(students: T[], found: Map<string, string>): T[] {
  let changed = false;
  const out = students.map((s) => {
    const photo = s.photo ? "" : found.get(photoKey(s.id));
    if (!photo) return s;
    changed = true;
    return { ...s, photo };
  });
  return changed ? out : students;
}

/** One-tap copy of a picture into the phone's downloads / gallery. */
export async function saveImageToDevice(image: string, name: string) {
  const blob = await (await fetch(image)).blob();
  const ext = blob.type === "image/png" ? "png" : "jpg";
  const safe = name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim().slice(0, 60) || "photo";
  const { downloadBlob } = await import("./download");
  downloadBlob(blob, `${safe}.${ext}`);
}
