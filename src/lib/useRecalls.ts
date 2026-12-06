import { useCallback, useEffect, useRef, useState } from 'react';

import { vehicleKey } from './maintenance';
import { fetchRecalls, needsRecallCheck } from './recalls';
import { useStore } from './store';

/** Checks NHTSA for recalls when the vehicle has none on file, its details changed, or a week passed. */
export function useRecalls(vehicleId: string) {
  const { getVehicle, upsertVehicle } = useStore();
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState(false);
  const tried = useRef<string | undefined>(undefined);

  const run = useCallback(async () => {
    const v = getVehicle(vehicleId);
    if (!v) return;
    setChecking(true);
    const list = await fetchRecalls(v);
    setFailed(!list);
    const fresh = getVehicle(vehicleId);
    if (list && fresh) await upsertVehicle({ ...fresh, recalls: list });
    setChecking(false);
  }, [vehicleId, getVehicle, upsertVehicle]);

  const v = getVehicle(vehicleId);
  useEffect(() => {
    if (!v || !needsRecallCheck(v) || tried.current === vehicleKey(v)) return;
    tried.current = vehicleKey(v);
    run();
  }, [v, run]);

  return { checking, failed, refresh: run };
}
