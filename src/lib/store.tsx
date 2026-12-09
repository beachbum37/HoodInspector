import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { syncReminders } from './reminders';
import { deleteAllData, deleteFile, loadSettings, loadVehicles, saveSettings, saveVehicles, DEFAULT_SETTINGS, type Settings } from './storage';
import type { Reading, Vehicle } from './types';

export const newId = () => Crypto.randomUUID();

export function emptyVehicle(): Vehicle {
  const now = new Date().toISOString();
  return { id: newId(), nickname: '', vin: '', year: '', make: '', model: '', readings: [], createdAt: now, updatedAt: now };
}

type Store = {
  ready: boolean;
  vehicles: Vehicle[];
  settings: Settings;
  getVehicle: (id: string) => Vehicle | undefined;
  upsertVehicle: (v: Vehicle) => Promise<void>;
  removeVehicle: (id: string) => Promise<void>;
  addReading: (vehicleId: string, r: Reading) => Promise<void>;
  removeReading: (vehicleId: string, readingId: string) => Promise<void>;
  updateSettings: (s: Partial<Settings>) => Promise<void>;
  /** Saves the salted-roads answer once for the app and on every vehicle. */
  setSaltedRoads: (salt: boolean, edited?: Vehicle) => Promise<void>;
  wipeEverything: () => Promise<void>;
  resyncReminders: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  useEffect(() => {
    (async () => {
      const [v, s] = await Promise.all([loadVehicles(), loadSettings()]);
      setVehicles(v);
      setSettings(s);
      setReady(true);
      // The OS can drop scheduled notifications (reinstall, restore); re-arm on launch.
      syncReminders(v, s).catch(() => {});
    })();
  }, []);

  const commit = useCallback(async (next: Vehicle[], s: Settings) => {
    setVehicles(next);
    saveVehicles(next);
    await syncReminders(next, s).catch(() => {});
  }, []);

  const value = useMemo<Store>(() => {
    const replace = (v: Vehicle) => {
      // A new vehicle takes the app-wide salted-roads answer.
      const salted = v.profile?.salt === undefined && settings.saltedRoads !== undefined ? { ...v, profile: { ...v.profile, salt: settings.saltedRoads } } : v;
      const stamped = { ...salted, updatedAt: new Date().toISOString() };
      return vehicles.some((x) => x.id === v.id) ? vehicles.map((x) => (x.id === v.id ? stamped : x)) : [...vehicles, stamped];
    };
    const find = (id: string) => vehicles.find((v) => v.id === id);
    return {
      ready,
      vehicles,
      settings,
      getVehicle: find,
      upsertVehicle: (v) => commit(replace(v), settings),
      removeVehicle: async (id) => {
        find(id)?.readings.forEach((r) => r.photoUri && deleteFile(r.photoUri));
        await commit(vehicles.filter((v) => v.id !== id), settings);
      },
      addReading: async (vehicleId, r) => {
        const v = find(vehicleId);
        if (v) await commit(replace({ ...v, readings: [...v.readings, r] }), settings);
      },
      removeReading: async (vehicleId, readingId) => {
        const v = find(vehicleId);
        if (!v) return;
        const r = v.readings.find((x) => x.id === readingId);
        if (r?.photoUri) deleteFile(r.photoUri);
        await commit(replace({ ...v, readings: v.readings.filter((x) => x.id !== readingId) }), settings);
      },
      updateSettings: async (patch) => {
        const s = { ...settings, ...patch };
        setSettings(s);
        saveSettings(s);
        if (patch.reminderHour !== undefined || patch.reminderMonths !== undefined || patch.maintenanceReminders !== undefined) await syncReminders(vehicles, s).catch(() => {});
      },
      setSaltedRoads: async (salt, edited) => {
        const s = { ...settings, saltedRoads: salt };
        setSettings(s);
        saveSettings(s);
        // `edited`: a vehicle saved in the same step, so its other changes aren't lost.
        const list = edited ? replace(edited) : vehicles;
        await commit(list.map((v) => ({ ...v, profile: { ...v.profile, salt } })), s);
      },
      wipeEverything: async () => {
        deleteAllData();
        setSettings(DEFAULT_SETTINGS);
        await commit([], DEFAULT_SETTINGS);
      },
      resyncReminders: () => syncReminders(vehicles, settings),
    };
  }, [ready, vehicles, settings, commit]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
