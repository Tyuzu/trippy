type StoreName = 'kv' | 'responses' | 'queue';

interface KeyValueRecord {
  key: string;
  value: unknown;
}

interface ResponseRecord {
  key: string;
  value: unknown;
  updatedAt: number;
}

export interface QueueRecord {
  id?: number;
  path: string;
  method: string;
  body?: unknown;
  headers?: Record<string, string>;
  createdAt: number;
}

const DB_NAME = 'marketplace-pwa';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('responses')) {
          db.createObjectStore('responses', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('queue')) {
          db.createObjectStore('queue', { keyPath: 'id', autoIncrement: true });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return dbPromise;
}

async function tx<T>(storeName: StoreName, mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    const request = fn(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  const result = await tx<KeyValueRecord | undefined>('kv', 'readonly', (store) => store.get(key));
  return result?.value as T | undefined;
}

export async function kvSet<T>(key: string, value: T): Promise<void> {
  await tx('kv', 'readwrite', (store) => store.put({ key, value } satisfies KeyValueRecord));
}

export async function kvDelete(key: string): Promise<void> {
  await tx('kv', 'readwrite', (store) => store.delete(key));
}

export async function responseGet<T>(key: string): Promise<T | undefined> {
  const result = await tx<ResponseRecord | undefined>('responses', 'readonly', (store) => store.get(key));
  return result?.value as T | undefined;
}

export async function responseSet<T>(key: string, value: T): Promise<void> {
  await tx('responses', 'readwrite', (store) => store.put({ key, value, updatedAt: Date.now() } satisfies ResponseRecord));
}

export async function queueAdd(record: QueueRecord): Promise<number> {
  const key = await tx<IDBValidKey>('queue', 'readwrite', (store) => store.add(record));
  return Number(key);
}

export async function queueList(): Promise<QueueRecord[]> {
  const db = await openDb();
  return new Promise<QueueRecord[]>((resolve, reject) => {
    const transaction = db.transaction('queue', 'readonly');
    const store = transaction.objectStore('queue');
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result as QueueRecord[]);
    request.onerror = () => reject(request.error);
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function queueDelete(id: number): Promise<void> {
  await tx('queue', 'readwrite', (store) => store.delete(id));
}

export async function queueClear(): Promise<void> {
  await tx('queue', 'readwrite', (store) => store.clear());
}

export async function queueCount(): Promise<number> {
  const db = await openDb();
  return new Promise<number>((resolve, reject) => {
    const transaction = db.transaction('queue', 'readonly');
    const store = transaction.objectStore('queue');
    const request = store.count();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    transaction.onerror = () => reject(transaction.error);
  });
}
