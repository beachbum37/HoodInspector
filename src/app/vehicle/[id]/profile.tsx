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
const USAGE = USAGE_CHOICES.map((u) => ({ value: u, label: u.replace(/ \(.*\)$/, '') }));

export default function ProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getVehicle, upsertVehicle } = useStore();
  const v = getVehicle(id);
  const eff = v ? effectiveProfile(v) : undefined;
  const [usage, setUsage] = useState(v?.profile?.usage);
  const [salt, setSalt] = useState<'yes' | 'no' | undefined>(v?.profile?.salt === undefined ? undefined : v.profile.salt ? 'yes' : 'no');
  const [engine, setEngine] = useState(v?.profile?.engine ?? eff?.engine);
  const [transmission, setTransmission] = useState(v?.profile?.transmission ?? eff?.transmission);
  const [drivetrain, setDrivetrain] = useState(v?.profile?.drivetrain ?? eff?.drivetrain);
  if (!v || !eff) return <Body muted style={{ padding: space(4) }}>This vehicle was removed.</Body>;

  const guessHint = (f: 'engine' | 'transmission' | 'drivetrain') =>
    !v.profile?.[f] && eff.guessed.includes(f) ? 'Our best guess from your vehicle details. Change it if it’s wrong.' : undefined;

  const save = async () => {
    await upsertVehicle({ ...v, profile: { ...v.profile, usage, salt: salt === undefined ? undefined : salt === 'yes', engine, transmission, drivetrain } });
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'About your vehicle' }} />
      <Text style={{ fontFamily: fonts.serif, fontSize: 24, fontWeight: '700', color: colors.ink, marginBottom: space(2) }}>{vehicleName(v)}</Text>
      <Body muted style={{ marginBottom: space(5) }}>These answers decide which services protect your engine, transmission and brakes, and how often.</Body>

      <Segmented label="How it’s driven" options={USAGE} value={usage} onChange={setUsage} />
      <Body muted style={{ fontSize: 13, marginTop: -space(1), marginBottom: space(4) }}>
        Severe means mostly short trips, towing, extreme heat or stop-and-go traffic. Most drivers count as severe; the manufacturer’s “normal” schedule assumes long, easy drives.
      </Body>
      <Segmented label="Are roads salted where you drive in winter?" options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} value={salt} onChange={setSalt} />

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
