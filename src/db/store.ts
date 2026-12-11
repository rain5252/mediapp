import { useSyncExternalStore } from 'react';
import { createSeed, DB_VERSION } from './seed';
import type { DbState, TableName } from './types';

const STORAGE_KEY = 'mediapp.db';

function load(): DbState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DbState;
      if (parsed.version === DB_VERSION) return parsed;
    }
  } catch {
    /* corrupted or unavailable storage: fall back to seed */
  }
  return createSeed();
}

let state: DbState = load();
const listeners = new Set<() => void>();

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Không thể lưu dữ liệu', e);
  }
}

export function getDb(): DbState {
  return state;
}

/** Apply a mutation to a copy of the state, persist it and notify subscribers. */
export function updateDb<T>(fn: (draft: DbState) => T): T {
  const draft = structuredClone(state);
  const result = fn(draft);
  state = draft;
  save();
  listeners.forEach((l) => l());
  return result;
}

export function nextId(draft: DbState, table: TableName): number {
  const id = (draft.seq[table] ?? 0) + 1;
  draft.seq[table] = id;
  return id;
}

export function resetDb() {
  updateDb((d) => Object.assign(d, createSeed()));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Keep tabs in sync.
window.addEventListener('storage', (e) => {
  if (e.key === STORAGE_KEY) {
    state = load();
    listeners.forEach((l) => l());
  }
});

export function useDb(): DbState {
  return useSyncExternalStore(subscribe, getDb);
}
