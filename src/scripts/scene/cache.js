import { draw } from "./math.js";

const DB_NAME = "landscape-cache";
const STORE = "prints";
const VERSION = "v2|";
const MAX_ENTRIES = 12;

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function canvasToBlob(canvas) {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), "image/png");
    } catch {
      resolve(null);
    }
  });
}

async function blobToCanvas(blob, width, height) {
  const ctx = draw(width, height);
  if (typeof createImageBitmap === "function") {
    const bmp = await createImageBitmap(blob);
    ctx.drawImage(bmp, 0, 0, width, height);
    bmp.close?.();
    return ctx.canvas;
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    ctx.drawImage(img, 0, 0, width, height);
    return ctx.canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function readCachedLand(cacheKey) {
  try {
    const db = await openDB();
    if (!db) return null;
    const key = VERSION + cacheKey;
    const record = await new Promise((resolve) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
    if (!record || !record.printBlob || !record.skyData) return null;
    const print = await blobToCanvas(record.printBlob, record.printW, record.printH);
    const sky = new ImageData(new Uint8ClampedArray(record.skyData), record.skyW, record.skyH);
    return {
      ink: {
        print,
        edge: new Float32Array(record.edge),
        feet: new Float32Array(record.feet),
      },
      sky,
    };
  } catch {
    return null;
  }
}

async function writeCachedLand(cacheKey, entry) {
  try {
    const db = await openDB();
    if (!db) return;
    const { ink, sky } = entry;
    const printBlob = await canvasToBlob(ink.print);
    if (!printBlob) return;
    const record = {
      key: VERSION + cacheKey,
      at: Date.now(),
      printW: ink.print.width,
      printH: ink.print.height,
      printBlob,
      edge: ink.edge,
      feet: ink.feet,
      skyW: sky.width,
      skyH: sky.height,
      skyData: sky.data,
    };
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    store.put(record);
    const allReq = store.getAllKeys();
    allReq.onsuccess = () => {
      const keys = allReq.result;
      if (keys.length <= MAX_ENTRIES) return;
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const sorted = getAllReq.result.sort((a, b) => (a.at || 0) - (b.at || 0));
        for (let i = 0; i < sorted.length - MAX_ENTRIES; i++) {
          store.delete(sorted[i].key);
        }
      };
    };
  } catch {
    /* Optional persistence */
  }
}

export { readCachedLand, writeCachedLand };
