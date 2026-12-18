/** The autosaved project: one project file (text) in this browser's IndexedDB, in its own database. Nothing is uploaded. */
const DB = 'lineart-autosave'
const STORE = 'project'
const KEY = 'latest'

/** `inFile`: the same text was also written to the user's linked project file, so nothing is lost on reload. */
export interface Autosave { text: string; savedAt: number; inFile?: boolean }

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

export const loadAutosave = async (): Promise<Autosave | null> =>
  ((await run('readonly', (s) => s.get(KEY))) as Autosave | undefined) ?? null
export const saveAutosave = (text: string, inFile = false) => run('readwrite', (s) => s.put({ text, savedAt: Date.now(), inFile } satisfies Autosave, KEY)).then(() => undefined)
export const clearAutosave = () => run('readwrite', (s) => s.delete(KEY)).then(() => undefined)
