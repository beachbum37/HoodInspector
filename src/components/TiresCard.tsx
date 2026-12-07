import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Badge, Body, Button, Card, SectionTitle } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { formatMiles } from '@/lib/mileage';
import { colors, space } from '@/lib/theme';
import { formatAge, TIRE_AGE_MONTHS, tireHistory, WHICH_LABEL, type TireStatus } from '@/lib/tires';
import type { Vehicle } from '@/lib/types';

const about = (estimated: boolean) => (estimated ? 'about ' : '');

function when(t: TireStatus): string {
  const date = t.date ? `${about(t.estimated === 'date')}${formatDate(t.date)}` : undefined;
  const miles = t.miles !== undefined ? `${about(t.estimated === 'miles')}${formatMiles(t.miles, t.set.unit)}` : undefined;
  return [date, miles].filter(Boolean).join(' at ');
}

/** The newest tires, with age, miles on them and tread warranty left; earlier sets below. Tap to edit. */
export function TiresCard({ v }: { v: Vehicle }) {
  const sets = tireHistory(v);
  const add = () => router.push(`/vehicle/${v.id}/tires`);
  const edit = (t: TireStatus) => router.push({ pathname: '/vehicle/[id]/tires', params: { id: v.id, tireId: t.set.id } });
  const [current, ...earlier] = sets;

  return (
    <Card style={{ gap: space(2) }}>
      <SectionTitle right={current?.old ? <Badge tone="warn" text="Over 6 years old" /> : undefined}>Tires</SectionTitle>
      {!current ? (
        <Body muted style={{ fontSize: 13 }}>Add your last tire purchase to track their age and tread-warranty miles. A date or an odometer reading is enough.</Body>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => edit(current)} style={{ gap: space(1) }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>{WHICH_LABEL[current.set.which]}{current.set.brand ? ` · ${current.set.brand}` : ''}</Text>
          <Body muted style={{ fontSize: 13 }}>Put on {when(current) || 'date unknown'}</Body>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(4), marginTop: space(1) }}>
            {current.ageMonths !== undefined ? <Stat label="Age" value={formatAge(current.ageMonths)} /> : null}
            {current.milesOn !== undefined ? <Stat label="Driven on them" value={formatMiles(current.milesOn, current.set.unit)} /> : null}
            {current.warrantyLeft !== undefined ? (
              <Stat label="Tread warranty left" value={current.warrantyLeft > 0 ? formatMiles(current.warrantyLeft, current.set.unit) : 'Used up'} tone={current.warrantyLeft <= 5_000 ? colors.warn : undefined} />
            ) : null}
          </View>
          {current.old ? (
            <Body style={{ fontSize: 13, color: colors.warn }}>Many carmakers recommend replacing tires after {TIRE_AGE_MONTHS / 12} years, even with tread left. Have them checked.</Body>
          ) : null}
        </Pressable>
      )}
      {earlier.length > 0 && (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space(2), gap: space(1) }}>
          <Body muted style={{ fontSize: 12, fontWeight: '700' }}>EARLIER</Body>
          {earlier.map((t) => (
            <Pressable key={t.set.id} accessibilityRole="button" onPress={() => edit(t)}>
              <Body muted style={{ fontSize: 13 }}>{WHICH_LABEL[t.set.which]}{t.set.brand ? ` · ${t.set.brand}` : ''} · {when(t) || 'date unknown'}</Body>
            </Pressable>
          ))}
        </View>
      )}
      <Button title="Add tires" variant="secondary" onPress={add} />
    </Card>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <View>
      <Text style={{ color: colors.inkMuted, fontSize: 11, fontWeight: '700', letterSpacing: 0.6 }}>{label.toUpperCase()}</Text>
      <Text style={{ color: tone ?? colors.ink, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  );
}
