import { YaoValue } from './constants';

export interface SavedRecord {
  id: string;
  createdAt: number;
  matter: string;
  timestamp: number;
  yaos: [YaoValue, YaoValue, YaoValue, YaoValue, YaoValue, YaoValue];
  midnightChangeDay: boolean;
  customGanZhi?: {
    year: string;
    month: string;
    day: string;
    hour: string;
  };
  topic?: string;
  mainHexName: string;
  changedHexName: string;
  hasMoving: boolean;
}

const STORAGE_KEY = 'xuanji_liuyao_records_v1';

export function loadRecords(): SavedRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecord(record: SavedRecord): SavedRecord[] {
  const list = loadRecords();
  const next = [record, ...list.filter((item) => item.id !== record.id)].slice(0, 50);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function deleteRecord(id: string): SavedRecord[] {
  const next = loadRecords().filter((item) => item.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

const SETTINGS_KEY = 'xuanji_settings_v1';

export interface AppSettings {
  midnightChangeDay: boolean;
  autoSave: boolean;
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { midnightChangeDay: false, autoSave: true, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return { midnightChangeDay: false, autoSave: true };
}

export function saveSettings(s: AppSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
