import { bus } from './events';
import { queueAdd, queueClear, queueCount, queueDelete, queueList, responseGet, responseSet, type QueueRecord } from './idb';
import { setQueueCount } from './store';

export async function cacheJson<T>(key: string, value: T): Promise<void> {
  await responseSet(key, value);
}

export async function getCachedJson<T>(key: string): Promise<T | undefined> {
  return responseGet<T>(key);
}

export async function enqueueMutation(record: Omit<QueueRecord, 'createdAt'>): Promise<number> {
  const id = await queueAdd({ ...record, createdAt: Date.now() });
  const count = await queueCount();
  setQueueCount(count);
  bus.emit('offline:queued', id);
  return id;
}

export async function syncOfflineQueue(executor: (record: QueueRecord) => Promise<void>): Promise<number> {
  if (!navigator.onLine) {
    return 0;
  }
  const items = await queueList();
  let synced = 0;
  for (const item of items) {
    if (item.id === undefined) {
      continue;
    }
    try {
      await executor(item);
      await queueDelete(item.id);
      synced += 1;
    } catch {
      break;
    }
  }
  const count = await queueCount();
  setQueueCount(count);
  if (synced > 0) {
    bus.emit('offline:synced', synced);
  }
  return synced;
}

export async function clearQueue(): Promise<void> {
  await queueClear();
  setQueueCount(0);
}

export async function getQueueLength(): Promise<number> {
  return queueCount();
}
