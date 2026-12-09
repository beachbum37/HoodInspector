// How the vehicle is driven and what's under the hood. These answers pick which
// failure-prevention services apply and at what interval. Guesses from the lookup or the
// VIN are prefilled for the owner to confirm; "Not sure" leaves a part out.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text } from 'react-native';

import { Body, Button, Card, Segmented, SelectField } from '@/components/ui';
import { vehicleName } from '@/lib/mileage';
import { DRIVETRAIN_CHOICES, effectiveProfile, ENGINE_CHOICES, NOT_SURE, TRANSMISSION_CHOICES, USAGE_CHOICES } from '@/lib/priority/profile';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/lib/theme';

const labels = (o: { label: string }[]) => [...o.map((x) => x.label), NOT_SURE];
const USAGE_INFO: Record<string, string> = {
  Normal: 'Mostly longer drives at steady speeds in mild weather. This is what the manufacturer’s standard schedule assumes.',
  Severe: 'Mostly short trips (under about 10 miles), stop-and-go traffic, towing, dusty roads, or very hot or cold weather. Most drivers fit here.',
  'Rideshare / delivery': 'Driving for work: long hours, lots of idling and stops. Uses the same shorter intervals as severe.',
};
const USAGE = USAGE_CHOICES.map((u) => {
  const label = u.replace(/ \(.*\)$/, '');
  return { value: u, label, info: USAGE_INFO[label] };
});

export default function ProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getVehicle, upsertVehicle, settings, setSaltedRoads } = useStore();
  const v = getVehicle(id);
  const eff = v ? effectiveProfile(v) : undefined;
  const [usage, setUsage] = useState(v?.profile?.usage);
  // Asked once for the whole app; afterwards it's changed in Settings.
  const askSalt = settings.saltedRoads === undefined;
  const [salt, setSalt] = useState<'yes' | 'no' | undefined>(v?.profile?.salt === undefined ? undefined : v.profile.salt ? 'yes' : 'no');
  const [engine, setEngine] = useState(v?.profile?.engine ?? eff?.engine);
  const [transmission, setTransmission] = useState(v?.profile?.transmission ?? eff?.transmission);
  const [drivetrain, setDrivetrain] = useState(v?.profile?.drivetrain ?? eff?.drivetrain);
  if (!v || !eff) return <Body muted style={{ padding: space(4) }}>This vehicle was removed.</Body>;

  const guessHint = (f: 'engine' | 'transmission' | 'drivetrain') =>
    !v.profile?.[f] && eff.guessed.includes(f) ? 'Our best guess from your vehicle details. Change it if it’s wrong.' : undefined;

  const save = async () => {
    const edited = { ...v, profile: { ...v.profile, usage, engine, transmission, drivetrain } };
    if (askSalt && salt) await setSaltedRoads(salt === 'yes', edited);
    else await upsertVehicle(edited);
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'About your vehicle' }} />
      <Text style={{ fontFamily: fonts.serif, fontSize: 24, fontWeight: '700', color: colors.ink, marginBottom: space(2) }}>{vehicleName(v)}</Text>
      <Body muted style={{ marginBottom: space(5) }}>These answers decide which services protect your engine, transmission and brakes, and how often.</Body>

      <Segmented label="How it’s driven" options={USAGE} value={usage} onChange={setUsage} />
      {askSalt ? (
        <Segmented label="Are roads salted where you drive in winter?" options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} value={salt} onChange={setSalt} />
      ) : null}

      <Card style={{ marginTop: space(2) }}>
        <SelectField label="Engine" options={labels(ENGINE_CHOICES)} value={engine} onChange={setEngine} hint={guessHint('engine')} />
        <SelectField label="Transmission" options={labels(TRANSMISSION_CHOICES)} value={transmission} onChange={setTransmission} hint={guessHint('transmission')} />
        <SelectField label="Drivetrain" options={labels(DRIVETRAIN_CHOICES)} value={drivetrain} onChange={setDrivetrain} hint={guessHint('drivetrain')} />
        <Body muted style={{ fontSize: 12 }}>Your owner’s manual or the window sticker lists these. Pick the closest match, or “Not sure” to leave that part out of the plan.</Body>
      </Card>

      <Button title="Save" onPress={save} />
    </ScrollView>
  );
}
