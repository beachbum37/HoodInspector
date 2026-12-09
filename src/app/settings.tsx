import * as LocalAuthentication from 'expo-local-authentication';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Alert, Linking, Pressable, ScrollView, Switch, Text, View } from 'react-native';

import { Body, Button, Card, SectionTitle, Segmented } from '@/components/ui';
import { ensurePermission } from '@/lib/reminders';
import { vehicleName } from '@/lib/mileage';
import { effectiveProfile, USAGE_CHOICES } from '@/lib/priority/profile';
import { useStore } from '@/lib/store';
import { colors, space } from '@/lib/theme';

const HOURS = [8, 9, 12, 18].map((h) => ({ value: String(h), label: h === 12 ? 'Noon' : h < 12 ? `${h} AM` : `${h - 12} PM` }));
const EVERY = [1, 3, 6].map((m) => ({ value: String(m), label: m === 1 ? 'Monthly' : `Every ${m} months` }));

// Three chips on one line; only Severe needs explaining.
const USAGE = USAGE_CHOICES.map((value) => {
  const label = value.startsWith('Severe') ? 'Severe' : value.startsWith('Rideshare') ? 'Rideshare' : value;
  return { value, label, info: label === 'Severe' ? 'Mostly short trips (under about 10 miles), stop-and-go traffic, towing, dusty roads, or very hot or cold weather. Most drivers fit here, even though the manufacturer’s standard schedule assumes normal driving.' : undefined };
});

export default function Settings() {
  const { settings, updateSettings, setDriving, wipeEverything, resyncReminders, vehicles } = useStore();

  const toggleLock = async (on: boolean) => {
    if (on) {
      if (!(await LocalAuthentication.hasHardwareAsync()) || !(await LocalAuthentication.isEnrolledAsync())) {
        Alert.alert('Not available', 'Set up Face ID, Touch ID, fingerprint or a device passcode first.');
        return;
      }
    }
    // Turning the lock on shows the lock screen immediately, which doubles as confirmation.
    await updateSettings({ biometricLock: on });
  };

  const checkNotifications = async () => {
    if (!(await ensurePermission())) {
      Alert.alert('Notifications are off', 'Turn them on in Settings so we can remind you to log your mileage.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    await resyncReminders();
    const n = (await Notifications.getAllScheduledNotificationsAsync()).length;
    Alert.alert('Reminders are on', `${n} upcoming reminder${n === 1 ? '' : 's'} scheduled across ${vehicles.length} vehicle${vehicles.length === 1 ? '' : 's'}.`);
  };

  const wipe = () =>
    Alert.alert('Delete all data?', 'This erases every vehicle, reading, photo and reminder from this device. It cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete everything', style: 'destructive', onPress: async () => { await wipeEverything(); router.dismissAll(); } },
    ]);

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }}>
      <Card>
        <SectionTitle>Your driving</SectionTitle>
        <Segmented label="How you drive" value={settings.usage} onChange={(usage) => setDriving({ usage })} options={USAGE} />
        <Segmented label="Roads salted in winter" value={settings.saltedRoads === undefined ? undefined : settings.saltedRoads ? 'yes' : 'no'} onChange={(a) => setDriving({ salt: a === 'yes' })} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} />
        <Body muted style={{ fontSize: 13 }}>Applies to all your vehicles. Anything but Normal shortens some intervals; salt adds brake caliper care.</Body>
      </Card>
      <Card>
        <SectionTitle>Reminders</SectionTitle>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space(1) }}>
          <Body style={{ flex: 1 }}>Remind me before required services</Body>
          <Switch value={settings.maintenanceReminders} onValueChange={(maintenanceReminders) => updateSettings({ maintenanceReminders })} trackColor={{ true: colors.primary }} thumbColor={colors.ink} />
        </View>
        <Body muted style={{ marginBottom: space(4), fontSize: 13 }}>Timed for when your car is projected to be about 500 miles away, based on how much you drive.</Body>
        <Body muted style={{ marginBottom: space(3) }}>Mileage reminders: 30 days after your first reading, then on the schedule you pick.</Body>
        <Segmented label="Ask for mileage" value={String(settings.reminderMonths)} onChange={(m) => updateSettings({ reminderMonths: Number(m) })} options={EVERY} />
        <Segmented label="Reminder time" value={String(settings.reminderHour)} onChange={(h) => updateSettings({ reminderHour: Number(h) })} options={HOURS} />
        <Button title="Check reminders" variant="secondary" onPress={checkNotifications} />
      </Card>

      <Card>
        <SectionTitle>Security</SectionTitle>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Body style={{ flex: 1 }}>Lock app with Face ID / fingerprint</Body>
          <Switch value={settings.biometricLock} onValueChange={toggleLock} trackColor={{ true: colors.primary }} thumbColor={colors.ink} />
        </View>
      </Card>

      <Card style={{ gap: space(3) }}>
        <SectionTitle>Your data</SectionTitle>
        <Body muted>Your vehicles, readings and photos are stored only on this device.</Body>
        <Button title="Privacy policy" variant="secondary" onPress={() => router.push('/privacy')} />
        <Button title="Delete all data" variant="danger" onPress={wipe} />
      </Card>

      {vehicles.length > 0 && (
        <Card>
          <SectionTitle>Vehicle details</SectionTitle>
          <Body muted style={{ fontSize: 13, marginBottom: space(2) }}>Estimated from each vehicle’s year, make and model. Change them only if they’re wrong.</Body>
          {vehicles.map((v, i) => {
            const p = effectiveProfile(v);
            return (
              <Pressable key={v.id} accessibilityRole="button" onPress={() => router.push(`/vehicle/${v.id}/profile`)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(3), borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Body style={{ fontWeight: '700' }}>{vehicleName(v)}</Body>
                  <Body muted style={{ fontSize: 13 }}>{[p.engine, p.transmission, p.drivetrain].filter(Boolean).join(' · ') || 'Not enough details to estimate yet'}</Body>
                </View>
                <Text style={{ color: colors.inkMuted, fontSize: 20 }}>›</Text>
              </Pressable>
            );
          })}
        </Card>
      )}
    </ScrollView>
  );
}
