/**
 * 轻量 IndexedDB 封装（无第三方依赖）
 * - 真正的本地持久化：刷新 / 关闭浏览器 / 离线均可读回
 * - 统一 schema 版本迁移入口（src/db/schema.ts）
 */

export const DB_NAME = 'jobpilot';
export const DB_VERSION = 1;

export type StoreName =
  | 'profile'
  | 'resumes'
  | 'resumeFiles'
  | 'jobs'
  | 'analyses'
  | 'batches'
  | 'batchItems'
  | 'applications'
  | 'interviews'
  | 'interviewNotes'
  | 'interviewPreps'
  | 'aiJobs'
  | 'aiUsageLogs'
  | 'drafts'
  | 'meta';

interface StoreDef {
  name: StoreName;
  keyPath: string;
  indexes?: { name: string; keyPath: string; unique?: boolean }[];
}

export const STORES: StoreDef[] = [
  { name: 'profile', keyPath: 'id' },
  { name: 'resumes', keyPath: 'id', indexes: [{ name: 'updatedAt', keyPath: 'updatedAt' }] },
  { name: 'resumeFiles', keyPath: 'id', indexes: [{ name: 'resumeId', keyPath: 'resumeId' }] },
  { name: 'jobs', keyPath: 'id', indexes: [{ name: 'dedupeKey', keyPath: 'dedupeKey' }, { name: 'status', keyPath: 'status' }] },
  { name: 'analyses', keyPath: 'id', indexes: [{ name: 'jobId', keyPath: 'jobId' }] },
  { name: 'batches', keyPath: 'id' },
  { name: 'batchItems', keyPath: 'id', indexes: [{ name: 'batchId', keyPath: 'batchId' }] },
  { name: 'applications', keyPath: 'id', indexes: [{ name: 'status', keyPath: 'status' }] },
  { name: 'interviews', keyPath: 'id', indexes: [{ name: 'at', keyPath: 'at' }] },
  { name: 'interviewNotes', keyPath: 'id', indexes: [{ name: 'interviewId', keyPath: 'interviewId' }] },
  { name: 'interviewPreps', keyPath: 'id', indexes: [{ name: 'interviewId', keyPath: 'interviewId' }] },
  { name: 'aiJobs', keyPath: 'id' },
  { name: 'aiUsageLogs', keyPath: 'id' },
  { name: 'drafts', keyPath: 'key' },
  { name: 'meta', keyPath: 'k' },
];

let dbPromise: Promise<IDBDatabase> | null = null;
export let storageAvailable = true;

function upgrade(db: IDBDatabase, oldVersion: number) {
  // 每次 schema 变更：提升 DB_VERSION，并在此追加迁移分支
  if (oldVersion < 1) {
    for (const def of STORES) {
      if (db.objectStoreNames.contains(def.name)) continue;
      const store = db.createObjectStore(def.name, { keyPath: def.keyPath });
      for (const idx of def.indexes ?? []) {
        store.createIndex(idx.name, idx.keyPath, { unique: idx.unique ?? false });
      }
    }
  }
}

export function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      storageAvailable = false;
      reject(new Error('当前浏览器不支持 IndexedDB，无法保存数据'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => upgrade(req.result, (e as IDBVersionChangeEvent).oldVersion);
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => {
      storageAvailable = false;
      reject(req.error ?? new Error('IndexedDB 打开失败'));
    };
    req.onblocked = () => {
      // 另一个标签页持有旧版本连接：提示刷新
      console.warn('[jobpilot] IndexedDB upgrade blocked by another tab');
    };
  });
  return dbPromise;
}

function tx(db: IDBDatabase, store: StoreName, mode: IDBTransactionMode) {
  return db.transaction(store, mode).objectStore(store);
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDB();
  return wrap(tx(db, store, 'readonly').getAll() as IDBRequest<T[]>);
}

export async function getOne<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDB();
  return wrap(tx(db, store, 'readonly').get(key) as IDBRequest<T | undefined>);
}

export async function putOne<T>(store: StoreName, value: T): Promise<void> {
  const db = await openDB();
  await wrap(tx(db, store, 'readwrite').put(value as unknown as never));
}

export async function putMany<T>(store: StoreName, values: T[]): Promise<void> {
  if (!values.length) return;
  const db = await openDB();
  const t = db.transaction(store, 'readwrite');
  const os = t.objectStore(store);
  for (const v of values) os.put(v as unknown as never);
  await new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export async function deleteOne(store: StoreName, key: IDBValidKey): Promise<void> {
  const db = await openDB();
  await wrap(tx(db, store, 'readwrite').delete(key));
}

export async function clearStore(store: StoreName): Promise<void> {
  const db = await openDB();
  await wrap(tx(db, store, 'readwrite').clear());
}

export async function countAll(store: StoreName): Promise<number> {
  const db = await openDB();
  return wrap(tx(db, store, 'readonly').count());
}

/** 估算本地占用（用于「我的 - 存储」展示） */
export async function estimateUsage(): Promise<{ usage: number; quota: number } | null> {
  if (!navigator.storage?.estimate) return null;
  const { usage = 0, quota = 0 } = await navigator.storage.estimate();
  return { usage, quota };
}
