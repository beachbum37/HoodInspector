import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import type { ReminderData } from './reminders';

/** Opens the reading screen when the user taps a mileage reminder. */
export function useNotificationRouting() {
  const last = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const data = last?.notification.request.content.data as ReminderData | undefined;
    if (!data?.vehicleId) return;
    router.push(`/vehicle/${data.vehicleId}/reading`);
    Notifications.clearLastNotificationResponse();
  }, [last]);
}
