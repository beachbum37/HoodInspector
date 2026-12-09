// Optional corrections to what the app estimated about the vehicle (engine, transmission,
// drivetrain). Nobody is asked to fill this in: estimates come from the schedule lookup, the
// VIN or the make and engine. "Not sure" leaves a part out of the plan.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text } from 'react-native';

import { Body, Button, Card, SelectField } from '@/components/ui';
import { vehicleName } from '@/lib/mileage';
import { DRIVETRAIN_CHOICES, effectiveProfile, ENGINE_CHOICES, NOT_SURE, TRANSMISSION_CHOICES } from '@/lib/priority/profile';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/lib/theme';

const labels = (o: { label: string }[]) => [...o.map((x) => x.label), NOT_SURE];

export default function VehicleDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getVehicle, upsertVehicle } = useStore();
  const v = getVehicle(id);
  const eff = v ? effectiveProfile(v) : undefined;
  const [engine, setEngine] = useState(v?.profile?.engine ?? eff?.engine);
  const [transmission, setTransmission] = useState(v?.profile?.transmission ?? eff?.transmission);
  const [drivetrain, setDrivetrain] = useState(v?.profile?.drivetrain ?? eff?.drivetrain);
  if (!v || !eff) return <Body muted style={{ padding: space(4) }}>This vehicle was removed.</Body>;

  const save = async () => {
    await upsertVehicle({ ...v, profile: { ...v.profile, engine, transmission, drivetrain } });
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Vehicle details' }} />
      <Text style={{ fontFamily: fonts.serif, fontSize: 24, fontWeight: '700', color: colors.ink, marginBottom: space(2) }}>{vehicleName(v)}</Text>
      <Body muted style={{ marginBottom: space(5) }}>We estimated these from the year, make and model. Change one only if it’s wrong.</Body>
      <Card>
        <SelectField label="Engine" options={labels(ENGINE_CHOICES)} value={engine} onChange={setEngine} placeholder="Not sure" />
        <SelectField label="Transmission" options={labels(TRANSMISSION_CHOICES)} value={transmission} onChange={setTransmission} placeholder="Not sure" />
        <SelectField label="Drivetrain" options={labels(DRIVETRAIN_CHOICES)} value={drivetrain} onChange={setDrivetrain} placeholder="Not sure" />
      </Card>
      <Button title="Save" onPress={save} />
    </ScrollView>
  );
}
