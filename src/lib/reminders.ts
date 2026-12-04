// Mileage reminders are scheduled locally on the device, so they work offline and need
// no server or push token. Rescheduling everything on each change keeps them in sync.

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { addDays, addMonths, daysUntil, fromISODate } from './dates';
import { latestReading, MIN_DAYS_FOR_ESTIMATE, sortedReadings, vehicleName } from './mileage';
import type { Settings } from './storage';
import type { Vehicle } from './types';

const CHANNEL = 'mileage';

export type ReminderData = { vehicleId: string };

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    // Android 13+ shows the permission prompt only after a channel exists.
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Mileage reminders',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const req = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return req.granted || req.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

/** When the next reading is due: 30 days after the first one, then every N months. */
export function nextReadingDue(v: Vehicle, reminderMonths: number): string | undefined {
  const r = sortedReadings(v);
  if (!r.length) return undefined;
  if (r.length === 1) return addDays(r[0].date, MIN_DAYS_FOR_ESTIMATE);
  return addMonths(latestReading(v)!.date, reminderMonths);
}

export async function syncReminders(vehicles: Vehicle[], settings: Settings) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!(await Notifications.getPermissionsAsync()).granted) return;

  const now = Date.now();
  for (const v of vehicles) {
    const due = nextReadingDue(v, settings.reminderMonths);
    if (!due) continue;
    const at = fromISODate(due, settings.reminderHour);
    if (at.getTime() <= now) continue;
    const second = v.readings.length === 1;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: second ? 'Time for a second mileage reading' : 'Time to log your mileage',
        body: second
          ? `Snap the odometer of your ${vehicleName(v)}. Two readings let us estimate your yearly miles.`
          : `Snap the odometer of your ${vehicleName(v)} to keep your mileage record current.`,
        data: { vehicleId: v.id } satisfies ReminderData,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: at,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL } : {}),
      },
    });
  }
}

export type ReadingStatus = 'none' | 'second' | 'due' | 'ok';

export function readingStatus(v: Vehicle, reminderMonths: number): { status: ReadingStatus; days?: number } {
  const due = nextReadingDue(v, reminderMonths);
  if (!due) return { status: 'none' };
  const days = daysUntil(due);
  if (days <= 0) return { status: 'due', days };
  if (v.readings.length === 1) return { status: 'second', days };
  return { status: 'ok', days };
}
