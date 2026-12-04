import { useCallback, useEffect, useRef, useState } from 'react';

import { lookupSchedule, needsLookup, type LookupResult } from './scheduleApi';
import { useStore } from './store';

/**
 * Looks up the vehicle's maintenance schedule once per screen visit when it's missing,
 * for a different year/make/model, or only the generic stand-in. A generic result never
 * replaces a looked-up one. `refresh` forces a new lookup.
 */
export function useScheduleLookup(vehicleId: string) {
  const { getVehicle, upsertVehicle } = useStore();
  const [looking, setLooking] = useState(false);
  const [failed, setFailed] = useState<LookupResult['failed']>();
  const tried = useRef(false);

  const run = useCallback(async () => {
    const v = getVehicle(vehicleId);
    if (!v) return;
    setLooking(true);
    const { schedule, failed: why } = await lookupSchedule(v);
    setFailed(why);
    const fresh = getVehicle(vehicleId);
    if (fresh && (schedule.source === 'ai' || !fresh.schedule || fresh.schedule.source !== 'ai' || fresh.schedule.forVehicle !== schedule.forVehicle)) {
      await upsertVehicle({ ...fresh, schedule });
    }
    setLooking(false);
  }, [vehicleId, getVehicle, upsertVehicle]);

  const v = getVehicle(vehicleId);
  useEffect(() => {
    if (!v || tried.current || !needsLookup(v)) return;
    tried.current = true;
    run();
  }, [v, run]);

  return { looking, failed, refresh: run };
}
