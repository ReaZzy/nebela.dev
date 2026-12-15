import type { Sources, Layers } from "./types.ts";
import { draw } from "./math.ts";

const DB_NAME = "landscape-cache";
const STORE = "prints";
const VERSION = "ink-v7|";
const MAX_ENTRIES = 12;
const MAX_BYTES = 48 * 1024 * 1024;
let dbPromise: Promise<IDBDatabase | null> | undefined;
// A fast response can beat the first database open. The renderer can
// still save that print unless storage has explicitly failed.
export let canPersist = true;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    const unavailable = () => {
      canPersist = false;
      resolve(null);
    };
    try {
      const req = indexedDB.open(DB_NAME, 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        // Version one stored incompatible, generated PNGs. Only these
        // disposable images need replacing, never the reader's preferences.
        if (db.objectStoreNames.contains(STORE)) db.deleteObjectStore(STORE);
        const store = db.createObjectStore(STORE, { keyPath: "key" });
        store.createIndex("age", ["at", "bytes"]);
      };
      req.onsuccess = () => {
        const db = req.result;
        canPersist = true;
        // A tab with an earlier version may have blocked the upgrade.
        dbPromise = Promise.resolve(db);
        db.onversionchange = () => {
          db.close();
          canPersist = false;
          dbPromise = undefined;
        };
        resolve(db);
      };
      req.onerror = req.onblocked = unavailable;
    } catch {
      unavailable();
    }
  });
  return dbPromise;
}

async function restore(pixels: ImageData, layer: (image: ImageBitmap) => HTMLCanvasElement) {
  // Match putImageData on the fresh canvas. With the default alpha mode,
  // Firefox can composite transparent pixels from the cache as opaque colour.
  if (typeof createImageBitmap === "function")
    return layer(await createImageBitmap(pixels, { premultiplyAlpha: "premultiply" }));
  const ctx = draw(pixels.width, pixels.height);
  ctx.putImageData(pixels, 0, 0);
  return ctx.canvas as HTMLCanvasElement;
}

async function lookup(key: string) {
  const db = await openDB();
  if (!db) return;
  return new Promise<Layers<ImageData> | undefined>((resolve) => {
    const req = db
      .transaction(STORE)
      .objectStore(STORE)
      .get(VERSION + key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(undefined);
  });
}

export async function readCachedLand(
  key: string,
  layer: (image: ImageBitmap) => HTMLCanvasElement,
  sources: Sources,
  reloading: boolean,
  signal: AbortSignal
) {
  let timer: ReturnType<typeof setTimeout>;
  try {
    // On reload WebKit can take several hundred milliseconds to deserialize
    // a multi-megabyte print. A miss resolves immediately in either case.
    // Bound a stalled lookup once the original files have arrived.
    const record = await Promise.race([
      lookup(key),
      new Promise<undefined>((resolve) => {
        const skip = () => resolve(undefined);
        timer = setTimeout(
          () => {
            if (signal.aborted) return skip();
            sources().then(skip, skip);
          },
          reloading ? 300 : 40
        );
      }),
    ]).finally(() => clearTimeout(timer));
    if (!record || signal.aborted) return;
    const { edge, feet, size, taps } = record;
    const [print, sky] = await Promise.all([
      restore(record.print, layer),
      restore(record.sky, layer),
    ]);
    return { print, sky, edge, feet, size, taps };
  } catch {
    // Storage and decoded layers are optional. Rebuild from the originals.
  }
}

export function writeCachedLand(key: string, layers: Layers<ImageData>) {
  async function save() {
    try {
      const db = await openDB();
      if (!db) return;
      const { print, sky, edge, feet, taps } = layers;
      const bytes =
        print.data.byteLength +
        sky.data.byteLength +
        edge.byteLength +
        feet.byteLength +
        (taps?.byteLength || 0);
      if (bytes > MAX_BYTES) return;
      const store = db.transaction(STORE, "readwrite").objectStore(STORE);
      store.put({ key: VERSION + key, at: Date.now(), bytes, ...layers });
      // The compound index lets us cap both size and count without
      // reading the other full-resolution images back into memory.
      let total = 0,
        count = 0;
      const newest = store.index("age").openKeyCursor(null, "prev");
      newest.onsuccess = () => {
        const cursor = newest.result;
        if (!cursor) return;
        total += (cursor.key as number[])[1];
        if (++count > MAX_ENTRIES || total > MAX_BYTES) store.delete(cursor.primaryKey);
        cursor.continue();
      };
    } catch {
      // Private browsing or quota pressure can disable persistence.
    }
  }
  if (typeof window === "undefined") void save();
  else if ("requestIdleCallback" in window) requestIdleCallback(save, { timeout: 1000 });
  else setTimeout(save, 0);
}
