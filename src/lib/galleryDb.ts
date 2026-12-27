const DB_NAME = 'line-art-studio-db';
const DB_VERSION = 1;
const STORE_NAME = 'pages';

export interface StoredPageBlob {
  id: string;
  ownerId: string;
  blob: Blob;
  mimeType: string;
  prompt: string;
  styleId: string;
  pageFormat: string;
  resolution: string;
  complexity: string;
  hasReferenceImage: boolean;
  createdAt: string;
}

interface PersistedPageRecord extends Omit<StoredPageBlob, 'blob'> {
  data?: ArrayBuffer | ArrayBufferView;
  blob?: Blob;
}

function toError(err: unknown, fallback: string): Error {
  if (err instanceof Error && err.message) return err;
  if (
    typeof err === 'object' &&
    err !== null &&
    'message' in err &&
    typeof (err as { message: unknown }).message === 'string' &&
    (err as { message: string }).message
  ) {
    return new Error((err as { message: string }).message);
  }
  return new Error(fallback);
}

function hydrateRecord(raw: unknown): StoredPageBlob | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const rec = raw as Partial<PersistedPageRecord>;
  if (typeof rec.id !== 'string' || typeof rec.ownerId !== 'string') return null;

  const mimeType = typeof rec.mimeType === 'string' && rec.mimeType ? rec.mimeType : 'image/png';
  let blob: Blob | null = null;

  if (rec.data instanceof ArrayBuffer) {
    blob = new Blob([rec.data], { type: mimeType });
  } else if (ArrayBuffer.isView(rec.data)) {
    const copy = new Uint8Array(rec.data.byteLength);
    copy.set(new Uint8Array(rec.data.buffer, rec.data.byteOffset, rec.data.byteLength));
    blob = new Blob([copy.buffer], { type: mimeType });
  } else if (rec.blob instanceof Blob) {
    blob = rec.blob;
  }

  if (!blob) return null;

  return {
    id: rec.id,
    ownerId: rec.ownerId,
    blob,
    mimeType,
    prompt: typeof rec.prompt === 'string' ? rec.prompt : '',
    styleId: typeof rec.styleId === 'string' ? rec.styleId : 'classic-book',
    pageFormat: typeof rec.pageFormat === 'string' ? rec.pageFormat : 'letter-portrait',
    resolution: typeof rec.resolution === 'string' ? rec.resolution : '1K',
    complexity: typeof rec.complexity === 'string' ? rec.complexity : 'medium',
    hasReferenceImage: Boolean(rec.hasReferenceImage),
    createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : '',
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('ownerId', 'ownerId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(toError(req.error, 'Could not open local gallery database.'));
  });
}

export async function saveLocalPage(entry: StoredPageBlob): Promise<void> {
  // Read bytes before opening the transaction so WebKit never auto-commits across a microtask yield.
  const data = await entry.blob.arrayBuffer();
  const db = await openDatabase();
  const record: PersistedPageRecord = {
    id: entry.id,
    ownerId: entry.ownerId,
    data,
    mimeType: entry.mimeType,
    prompt: entry.prompt,
    styleId: entry.styleId,
    pageFormat: entry.pageFormat,
    resolution: entry.resolution,
    complexity: entry.complexity,
    hasReferenceImage: entry.hasReferenceImage,
    createdAt: entry.createdAt,
  };

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err?: unknown) => {
      if (settled) return;
      settled = true;
      db.close();
      if (err !== undefined) {
        reject(toError(err, 'Could not save page to local storage.'));
      } else {
        resolve();
      }
    };

    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const putReq = tx.objectStore(STORE_NAME).put(record);
      putReq.onerror = () => finish(putReq.error || tx.error);
      tx.oncomplete = () => finish();
      tx.onerror = () => finish(tx.error || putReq.error);
      tx.onabort = () => finish(tx.error || putReq.error);
    } catch (err) {
      finish(err);
    }
  });
}

export async function getLocalPage(id: string): Promise<StoredPageBlob | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let settled = false;
    const finishOk = (value: StoredPageBlob | null) => {
      if (settled) return;
      settled = true;
      db.close();
      resolve(value);
    };
    const finishErr = (err: unknown) => {
      if (settled) return;
      settled = true;
      db.close();
      reject(toError(err, 'Could not read saved page from local storage.'));
    };

    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => finishOk(hydrateRecord(req.result));
      req.onerror = () => finishErr(req.error || tx.error);
      tx.onabort = () => finishErr(tx.error || req.error);
    } catch (err) {
      finishErr(err);
    }
  });
}

export async function listLocalPagesByOwner(ownerId: string): Promise<StoredPageBlob[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let settled = false;
    const finishOk = (value: StoredPageBlob[]) => {
      if (settled) return;
      settled = true;
      db.close();
      resolve(value);
    };
    const finishErr = (err: unknown) => {
      if (settled) return;
      settled = true;
      db.close();
      reject(toError(err, 'Could not read saved pages from local storage.'));
    };

    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const index = tx.objectStore(STORE_NAME).index('ownerId');
      const req = index.getAll(IDBKeyRange.only(ownerId));
      req.onsuccess = () => {
        const rawRows = Array.isArray(req.result) ? req.result : [];
        const rows = rawRows
          .map((item) => hydrateRecord(item))
          .filter((item): item is StoredPageBlob => item !== null);
        rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        finishOk(rows);
      };
      req.onerror = () => finishErr(req.error || tx.error);
      tx.onabort = () => finishErr(tx.error || req.error);
    } catch (err) {
      finishErr(err);
    }
  });
}

export async function deleteLocalPage(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err?: unknown) => {
      if (settled) return;
      settled = true;
      db.close();
      if (err !== undefined) {
        reject(toError(err, 'Could not delete saved page from local storage.'));
      } else {
        resolve();
      }
    };

    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const delReq = tx.objectStore(STORE_NAME).delete(id);
      delReq.onerror = () => finish(delReq.error || tx.error);
      tx.oncomplete = () => finish();
      tx.onerror = () => finish(tx.error || delReq.error);
      tx.onabort = () => finish(tx.error || delReq.error);
    } catch (err) {
      finish(err);
    }
  });
}
