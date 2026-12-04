import { Pressable, Text, View } from 'react-native';

import { Badge, Body, type Tone } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { roughTime, type DueStatus, type Upcoming } from '@/lib/maintenance';
import { formatMiles } from '@/lib/mileage';
import { colors, space } from '@/lib/theme';
import type { Unit } from '@/lib/types';

const TONE: Record<DueStatus, [Tone, string]> = {
  now: ['alert', 'Now'],
  soon: ['warn', 'Soon'],
  later: ['info', 'Later'],
  unknown: ['muted', 'Track it'],
};

export function dueLine(u: Upcoming, unit: Unit): string {
  if (u.status === 'unknown') {
    const years = u.item.intervalMonths ? u.item.intervalMonths / 12 : undefined;
    return `${years ? `Every ${years % 1 ? u.item.intervalMonths + ' months' : years + ' year' + (years === 1 ? '' : 's')}` : 'Periodic'} · mark done to track`;
  }
  const parts: string[] = [];
  if (u.milesToGo !== undefined && u.dueAtMiles !== undefined) {
    parts.push(u.milesToGo <= 0 ? `Overdue by ${formatMiles(-u.milesToGo, unit)}` : `At ${formatMiles(u.dueAtMiles, unit)} · ${formatMiles(u.milesToGo, unit)} to go`);
  }
  if (u.daysToGo !== undefined && u.dueDate) {
    parts.push(u.daysToGo <= 0 ? `due ${formatDate(u.dueDate)}` : `${roughTime(u.daysToGo)} (${formatDate(u.dueDate)})`);
  }
  return parts.join(' · ');
}

export function MaintenanceRow({ u, unit, onPress, last }: { u: Upcoming; unit: Unit; onPress?: () => void; last?: boolean }) {
  const [tone, label] = TONE[u.status];
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={{ paddingVertical: space(3), borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <View style={{ flex: 1, gap: space(0.5) }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>{u.item.name}</Text>
          <Body muted style={{ fontSize: 13 }}>{dueLine(u, unit)}</Body>
        </View>
        <Badge tone={tone} text={label} />
      </View>
    </Pressable>
  );
}
