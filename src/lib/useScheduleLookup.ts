import { useCallback, useEffect, useRef, useState } from 'react';

import { lookupKey } from './maintenance';
import { lookupSchedule, needsLookup, type LookupResult } from './scheduleApi';
import { useStore } from './store';

/**
 * Looks up the vehicle's maintenance schedule when it's missing, outdated, or the vehicle's
 * details changed (year/make/model, engine, answered questions). Each set of details is tried
 * once per screen visit. `refresh` forces it.
 */
export function useScheduleLookup(vehicleId: string) {
  const { getVehicle, upsertVehicle } = useStore();
  const [looking, setLooking] = useState(false);
  const [failed, setFailed] = useState<LookupResult['failed']>();
  const triedKey = useRef<string | undefined>(undefined);

  const run = useCallback(async () => {
    const v = getVehicle(vehicleId);
    if (!v) return;
    setLooking(true);
    const { schedule, failed: why } = await lookupSchedule(v);
    setFailed(why);
    const fresh = getVehicle(vehicleId) ?? v;
    // A failed lookup (generic result) never replaces a looked-up schedule for the same
    // year/make/model; it's retried on a later visit instead.
    if (schedule.source === 'ai' || !fresh.schedule || fresh.schedule.source !== 'ai' || fresh.schedule.forVehicle !== schedule.forVehicle) {
      await upsertVehicle({ ...fresh, schedule });
    }
    setLooking(false);
  }, [vehicleId, getVehicle, upsertVehicle]);

  const v = getVehicle(vehicleId);
  useEffect(() => {
    if (!v || !needsLookup(v) || triedKey.current === lookupKey(v)) return;
    triedKey.current = lookupKey(v);
    run();
  }, [v, run]);

  return { looking, failed, refresh: run };
}
