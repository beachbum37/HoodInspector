// All data stays on the device, in the app's private sandbox (iOS Data Protection /
// Android app-internal storage). Nothing is uploaded.

import { Directory, File, Paths } from 'expo-file-system';

import type { Vehicle } from './types';

export type Settings = {
  biometricLock: boolean;
  reminderHour: number; // local hour reminders fire
  reminderMonths: number; // ask for a new reading this long after the last one
  maintenanceReminders: boolean; // remind before each required service's projected date
  /** Roads salted in winter where the owner drives. Asked once, applies to every vehicle. */
  saltedRoads?: boolean;
  /** How the owner drives: "Normal", "Severe (...)" or "Rideshare / delivery". Asked once, applies to every vehicle. */
  usage?: string;
};

export const DEFAULT_SETTINGS: Settings = { biometricLock: false, reminderHour: 9, reminderMonths: 3, maintenanceReminders: true };

const root = new Directory(Paths.document, 'hoodinspector');
const photosDir = new Directory(root, 'photos');
const vehiclesFile = new File(root, 'vehicles.json');
const settingsFile = new File(root, 'settings.json');

function ensureDirs() {
  root.create({ idempotent: true, intermediates: true });
  photosDir.create({ idempotent: true, intermediates: true });
}

async function readJson<T>(file: File, fallback: T): Promise<T> {
  if (!file.exists) return fallback;
  try {
    return JSON.parse(await file.text()) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: File, value: unknown) {
  ensureDirs();
  if (!file.exists) file.create();
  file.write(JSON.stringify(value));
}

export const loadVehicles = () => readJson<Vehicle[]>(vehiclesFile, []);
export const saveVehicles = (vehicles: Vehicle[]) => writeJson(vehiclesFile, vehicles);
export const loadSettings = async () => ({ ...DEFAULT_SETTINGS, ...(await readJson<Partial<Settings>>(settingsFile, {})) });
export const saveSettings = (s: Settings) => writeJson(settingsFile, s);

/** Copies a picked/captured image into private storage; picker URIs can live in purgeable caches. */
export function storePhoto(sourceUri: string, id: string): string {
  ensureDirs();
  const ext = sourceUri.split('?')[0].split('.').pop()?.toLowerCase() || 'jpg';
  const dest = new File(photosDir, `${id}.${ext}`);
  if (dest.exists) dest.delete();
  new File(sourceUri).copy(dest);
  return dest.uri;
}

export function deleteFile(uri: string) {
  const f = new File(uri);
  if (f.exists) f.delete();
}

export function deleteAllData() {
  if (root.exists) root.delete();
}
