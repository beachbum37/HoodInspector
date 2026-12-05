import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { Body } from '@/components/ui';
import { vehicleName } from '@/lib/mileage';
import { useStore } from '@/lib/store';
import { colors, fonts, radius, space } from '@/lib/theme';
import type { Vehicle } from '@/lib/types';

const ABOUT_ENGINE = /engine|gas|diesel|fuel|hybrid|electric|liter|cylinder/i;

/**
 * Shown when the schedule lookup needs one more fact (e.g. gas or diesel). Answering saves
 * the fact on the vehicle, which triggers a fresh lookup; "Not sure" keeps the current plan.
 */
export function ClarifyCard({ v, looking }: { v: Vehicle; looking: boolean }) {
  const { upsertVehicle } = useStore();
  const q = v.schedule?.clarify;
  if (!q) return null;

  const answer = (option: string) => {
    const details = [...(v.details ?? []), `${q.question} ${option}`].slice(-5);
    const engine = !v.engine?.trim() && ABOUT_ENGINE.test(q.question) ? option : v.engine;
    upsertVehicle({ ...v, details, engine });
  };
  const notSure = () => v.schedule && upsertVehicle({ ...v, schedule: { ...v.schedule, clarify: undefined } });

  return (
    <View style={{ backgroundColor: colors.warnSoft, borderRadius: radius.lg, padding: space(4), gap: space(3), marginBottom: space(4) }}>
      <Text style={{ color: colors.warn, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 }}>ONE QUESTION ABOUT {vehicleName(v).toUpperCase()}</Text>
      <Text style={{ fontFamily: fonts.serif, fontSize: 20, fontWeight: '700', color: colors.ink }}>{q.question}</Text>
      {looking ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <ActivityIndicator color={colors.primary} />
          <Body muted>Updating your plan…</Body>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
          {q.options.map((o) => (
            <Pressable key={o} accessibilityRole="button" onPress={() => answer(o)} style={{ backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: space(4), paddingVertical: space(2.5) }}>
              <Text style={{ color: colors.onPrimary, fontWeight: '700', fontSize: 15 }}>{o}</Text>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" onPress={notSure} style={{ borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: space(4), paddingVertical: space(2.5) }}>
            <Text style={{ color: colors.ink, fontSize: 15 }}>Not sure</Text>
          </Pressable>
        </View>
      )}
      <Body muted style={{ fontSize: 12 }}>Required services depend on this. Until you answer, the plan below is for the most common version.</Body>
    </View>
  );
}
