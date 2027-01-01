import type { GameState } from '../core/types';
import { isValidRunState } from '../store/gameStore';
import { createDefaultMeta, isValidMetaProgression, migrateMetaV1ToV2, normalizeMetaProgression, type MetaProgression, type MetaProgressionV1 } from '../meta/metaProgression';

const DB_NAME = 'ashen-veil-save';
const STORE_NAME = 'saves';
const SAVE_KEY = 'active-run';
const META_KEY = 'meta-profile';
const FALLBACK_KEY = 'ashen-veil.run.v2';
const META_FALLBACK_KEY = 'ashen-veil.meta.v2';
const LEGACY_META_FALLBACK_KEY = 'ashen-veil.meta.v1';
const SAVE_VERSION = 2;
interface SaveEnvelope { version: number; savedAt: number; state: GameState; meta?: MetaProgression }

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

async function readKey<T>(key: string): Promise<T | undefined> {
  const database = await openDatabase();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readonly');
      const request = transaction.objectStore(STORE_NAME).get(key);
      request.onsuccess = () => resolve(request.result as T | undefined);
      request.onerror = () => reject(request.error ?? new Error(`Could not read ${key}.`));
    });
  } finally { database.close(); }
}

async function writeKey<T>(key: string, value: T): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put(value, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error(`Could not write ${key}.`));
      transaction.onabort = () => reject(transaction.error ?? new Error(`Write ${key} aborted.`));
    });
  } finally { database.close(); }
}

export interface ImportedSave { state: GameState; meta?: MetaProgression }

export class SaveManager {
  async save(state: Readonly<GameState>, meta?: Readonly<MetaProgression>): Promise<void> {
    const envelope: SaveEnvelope = { version: SAVE_VERSION, savedAt: Date.now(), state: structuredClone(state as GameState) };
    const metaSnapshot = meta ? structuredClone(meta as MetaProgression) : undefined;
    try {
      const database = await openDatabase();
      try {
        await new Promise<void>((resolve, reject) => {
          const transaction = database.transaction(STORE_NAME, 'readwrite');
          const store = transaction.objectStore(STORE_NAME);
          store.put(envelope, SAVE_KEY);
          if (metaSnapshot) store.put(metaSnapshot, META_KEY);
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error ?? new Error('Save transaction failed.'));
          transaction.onabort = () => reject(transaction.error ?? new Error('Save transaction aborted.'));
        });
      } finally { database.close(); }
    } catch {
      try {
        localStorage.setItem(FALLBACK_KEY, JSON.stringify(envelope));
        if (metaSnapshot) localStorage.setItem(META_FALLBACK_KEY, JSON.stringify(metaSnapshot));
      } catch { throw new Error('Both IndexedDB and localStorage are unavailable; this run could not be saved.'); }
    }
  }

  async load(): Promise<GameState | null> {
    try {
      const envelope = await readKey<SaveEnvelope>(SAVE_KEY);
      if (envelope && envelope.version === SAVE_VERSION && isValidRunState(envelope.state)) return envelope.state;
    } catch { /* Read localStorage fallback below. */ }
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (!raw) return null;
      const envelope = JSON.parse(raw) as SaveEnvelope;
      return envelope.version === SAVE_VERSION && isValidRunState(envelope.state) ? envelope.state : null;
    } catch { return null; }
  }

  async saveMeta(meta: Readonly<MetaProgression>): Promise<void> {
    const snapshot = structuredClone(meta as MetaProgression);
    try { await writeKey(META_KEY, snapshot); }
    catch {
      try { localStorage.setItem(META_FALLBACK_KEY, JSON.stringify(snapshot)); }
      catch { throw new Error('The Veil Sanctum profile could not be saved.'); }
    }
  }

  private async loadStoredRunForMigration(): Promise<GameState | undefined> {
    try {
      const envelope = await readKey<SaveEnvelope>(SAVE_KEY);
      if (envelope && envelope.version === SAVE_VERSION && isValidRunState(envelope.state)) return envelope.state;
    } catch { /* Try localStorage fallback. */ }
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (!raw) return undefined;
      const envelope = JSON.parse(raw) as SaveEnvelope;
      return envelope.version === SAVE_VERSION && isValidRunState(envelope.state) ? envelope.state : undefined;
    } catch { return undefined; }
  }

  async loadMeta(): Promise<MetaProgression> {
    const legacyRun = await this.loadStoredRunForMigration();
    try {
      const stored = await readKey<unknown>(META_KEY);
      if (isValidMetaProgression(stored)) return normalizeMetaProgression(stored);
      if (stored && typeof stored === 'object' && (stored as { version?: unknown }).version === 1) {
        const migrated = migrateMetaV1ToV2(stored as MetaProgressionV1, legacyRun);
        await this.saveMeta(migrated);
        return migrated;
      }
    } catch { /* Read localStorage fallback below. */ }
    try {
      const currentRaw = localStorage.getItem(META_FALLBACK_KEY);
      if (currentRaw) {
        const parsed: unknown = JSON.parse(currentRaw);
        if (isValidMetaProgression(parsed)) return normalizeMetaProgression(parsed);
      }
      const legacyRaw = localStorage.getItem(LEGACY_META_FALLBACK_KEY);
      if (legacyRaw) {
        const parsed: unknown = JSON.parse(legacyRaw);
        if (parsed && typeof parsed === 'object' && (parsed as { version?: unknown }).version === 1) {
          const migrated = migrateMetaV1ToV2(parsed as MetaProgressionV1, legacyRun);
          await this.saveMeta(migrated);
          return migrated;
        }
      }
    } catch { /* Fresh profile is used if browser storage is unavailable. */ }
    const fresh = migrateMetaV1ToV2({ version: 1, shards: 0, upgrades: { vitality: 0, force: 0, ward: 0, secure: 0, pack: 0 }, stash: [], preparedItems: [], totalRuns: 0, totalRoomsCleared: 0, totalBossesDefeated: 0, totalDeaths: 0 }, legacyRun);
    return fresh;
  }

  /** Removes only the active expedition. The persistent meta-profile is deliberately retained. */
  async clearActiveRun(): Promise<void> {
    try {
      const database = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readwrite');
        transaction.objectStore(STORE_NAME).delete(SAVE_KEY);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error('Could not clear save.'));
      });
      database.close();
    } catch { /* Local fallback is still cleared below. */ }
    try { localStorage.removeItem(FALLBACK_KEY); } catch { /* Storage may be blocked. */ }
  }

  async exportJson(state: Readonly<GameState>, meta: Readonly<MetaProgression> = createDefaultMeta()): Promise<Blob> {
    const envelope: SaveEnvelope = { version: SAVE_VERSION, savedAt: Date.now(), state: structuredClone(state as GameState), meta: structuredClone(meta as MetaProgression) };
    return new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
  }

  async importJson(file: File): Promise<ImportedSave> {
    const parsed: unknown = JSON.parse(await file.text());
    if (!parsed || typeof parsed !== 'object' || !('state' in parsed)) throw new Error('This file is not an Ashen Veil save.');
    const envelope = parsed as SaveEnvelope;
    if (envelope.version !== SAVE_VERSION || !isValidRunState(envelope.state)) throw new Error('Save version or data structure is not supported.');
    const importedMeta = isValidMetaProgression(envelope.meta) ? normalizeMetaProgression(envelope.meta)
      : envelope.meta && typeof envelope.meta === 'object' && (envelope.meta as { version?: unknown }).version === 1
        ? migrateMetaV1ToV2(envelope.meta as MetaProgressionV1, envelope.state)
        : migrateMetaV1ToV2({ version: 1, shards: 0, upgrades: { vitality: 0, force: 0, ward: 0, secure: 0, pack: 0 }, stash: [], preparedItems: [], totalRuns: 0, totalRoomsCleared: 0, totalBossesDefeated: 0, totalDeaths: 0 }, envelope.state);
    return { state: envelope.state, meta: importedMeta };
  }
}
