import { emptyMemory, sourcesOf, type MemoryExamples } from './memory'

/** Where the memory lives: this browser's IndexedDB. Nothing is uploaded. */
const DB = 'lineart-colorizer'
const STORE = 'memory'
const KEY = 'examples'

const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

const run = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = f(db.transaction(STORE, mode).objectStore(STORE))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  } finally {
    db.close()
  }
}

export async function loadMemory(): Promise<MemoryExamples> {
  const v = (await run('readonly', (s) => s.get(KEY))) as MemoryExamples | undefined
  // Memory saved by older versions has no sources (all manual); fill them in.
  return v && v.vecs && v.colors ? { ...v, sources: sourcesOf(v) } : emptyMemory()
}

export const saveMemory = (mem: MemoryExamples) => run('readwrite', (s) => s.put(mem, KEY)).then(() => undefined)
export const clearMemory = () => run('readwrite', (s) => s.delete(KEY)).then(() => undefined)
