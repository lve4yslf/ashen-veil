import type { GameState } from '../core/types';
import { isValidRunState } from '../store/gameStore';

const DB_NAME = 'ashen-veil-save';
const STORE_NAME = 'saves';
const SAVE_KEY = 'active-run';
const FALLBACK_KEY = 'ashen-veil.run.v2';
const SAVE_VERSION = 2;
interface SaveEnvelope { version: number; savedAt: number; state: GameState }

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB is unavailable.')); return; }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open save database.'));
  });
}

export class SaveManager {
  async save(state: Readonly<GameState>): Promise<void> {
    const envelope: SaveEnvelope = { version: SAVE_VERSION, savedAt: Date.now(), state: structuredClone(state as GameState) };
    try {
      const database = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readwrite');
        transaction.objectStore(STORE_NAME).put(envelope, SAVE_KEY);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error('Save transaction failed.'));
        transaction.onabort = () => reject(transaction.error ?? new Error('Save transaction aborted.'));
      });
      database.close();
    } catch {
      try { localStorage.setItem(FALLBACK_KEY, JSON.stringify(envelope)); }
      catch { throw new Error('Both IndexedDB and localStorage are unavailable; this run could not be saved.'); }
    }
  }

  async load(): Promise<GameState | null> {
    try {
      const database = await openDatabase();
      const envelope = await new Promise<SaveEnvelope | undefined>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readonly');
        const request = transaction.objectStore(STORE_NAME).get(SAVE_KEY);
        request.onsuccess = () => resolve(request.result as SaveEnvelope | undefined);
        request.onerror = () => reject(request.error ?? new Error('Could not read save.'));
      });
      database.close();
      if (envelope && envelope.version === SAVE_VERSION && isValidRunState(envelope.state)) return envelope.state;
    } catch {
      // Read the localStorage fallback below.
    }
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (!raw) return null;
      const envelope = JSON.parse(raw) as SaveEnvelope;
      return envelope.version === SAVE_VERSION && isValidRunState(envelope.state) ? envelope.state : null;
    } catch { return null; }
  }

  async clear(): Promise<void> {
    try {
      const database = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readwrite');
        transaction.objectStore(STORE_NAME).delete(SAVE_KEY);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error('Could not clear save.'));
      });
      database.close();
    } catch { /* local fallback is still cleared below */ }
    try { localStorage.removeItem(FALLBACK_KEY); } catch { /* storage may be blocked */ }
  }

  async exportJson(state: Readonly<GameState>): Promise<Blob> {
    const envelope: SaveEnvelope = { version: SAVE_VERSION, savedAt: Date.now(), state: structuredClone(state as GameState) };
    return new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
  }

  async importJson(file: File): Promise<GameState> {
    const parsed: unknown = JSON.parse(await file.text());
    if (!parsed || typeof parsed !== 'object' || !('state' in parsed)) throw new Error('This file is not an Ashen Veil save.');
    const envelope = parsed as SaveEnvelope;
    if (envelope.version !== SAVE_VERSION || !isValidRunState(envelope.state)) throw new Error('Save version or data structure is not supported.');
    return envelope.state;
  }
}
