// Web fallback (Metro picks this file on web) so the UI can be previewed in a browser.
// The shipping iOS/Android apps use storage.ts (private app sandbox).

import type { Vehicle } from './types';
import type { Settings } from './storage';

export type { Settings } from './storage';
export const DEFAULT_SETTINGS: Settings = { biometricLock: false, reminderHour: 9, reminderMonths: 3, maintenanceReminders: true };

const KEY = 'hoodinspector';
const read = <T,>(k: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(`${KEY}:${k}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(`${KEY}:${k}`, JSON.stringify(v));
  } catch {
    // storage unavailable (private mode); keep in-memory state only
  }
};

export const loadVehicles = async () => read<Vehicle[]>('vehicles', []);
export const saveVehicles = (v: Vehicle[]) => write('vehicles', v);
export const loadSettings = async () => ({ ...DEFAULT_SETTINGS, ...read<Partial<Settings>>('settings', {}) });
export const saveSettings = (s: Settings) => write('settings', s);
export const storePhoto = (sourceUri: string) => sourceUri;
export const deleteFile = (_uri?: string) => {};
export const deleteAllData = () => {
  try {
    localStorage.removeItem(`${KEY}:vehicles`);
    localStorage.removeItem(`${KEY}:settings`);
  } catch {
    // ignore
  }
};
