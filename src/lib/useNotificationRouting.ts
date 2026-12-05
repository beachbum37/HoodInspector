import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import type { ReminderData } from './reminders';

/** Opens the planner for a maintenance reminder, or the reading screen for a mileage reminder. */
export function useNotificationRouting() {
  const last = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const data = last?.notification.request.content.data as ReminderData | undefined;
    if (!data?.vehicleId) return;
    router.push(data.kind === 'maintenance' ? `/vehicle/${data.vehicleId}/planner` : `/vehicle/${data.vehicleId}/reading`);
    Notifications.clearLastNotificationResponse();
  }, [last]);
}
