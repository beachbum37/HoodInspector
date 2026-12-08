import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Body } from '@/components/ui';
import { openQuestions } from '@/lib/priority/profile';
import { colors, fonts, radius, space } from '@/lib/theme';
import type { Vehicle } from '@/lib/types';

const NAMES: Record<string, string> = { usage: 'how it’s driven', salt: 'winter road salt', engine: 'the engine', transmission: 'the transmission', drivetrain: 'the drivetrain' };

function list(items: string[]): string {
  const n = items.map((i) => NAMES[i]);
  return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
}

/** Asks the owner to fill in or confirm what the failure-prevention services depend on. */
export function ProfileCard({ v }: { v: Vehicle }) {
  const { unanswered, unconfirmed } = openQuestions(v);
  if (!unanswered.length && !unconfirmed.length) return null;
  const parts = [...unanswered, ...unconfirmed];
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/vehicle/${v.id}/profile`)}
      style={{ backgroundColor: colors.warnSoft, borderRadius: radius.lg, padding: space(4), gap: space(2), marginBottom: space(4) }}>
      <Text style={{ color: colors.warn, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 }}>{parts.length} QUICK QUESTION{parts.length === 1 ? '' : 'S'}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Text style={{ flex: 1, fontFamily: fonts.serif, fontSize: 19, fontWeight: '700', color: colors.ink }}>
          {unanswered.length ? `Tell us ${unanswered.length === 1 && unanswered[0] === 'usage' ? '' : 'about '}${list(unanswered)}` : `Confirm ${list(unconfirmed)}`}
        </Text>
        <Text style={{ color: colors.warn, fontSize: 22 }}>›</Text>
      </View>
      <Body muted style={{ fontSize: 13 }}>
        {unanswered.length && unconfirmed.length ? `We guessed ${list(unconfirmed)}; please check. ` : ''}
        Which services prevent costly failures, and how often, depends on these.
      </Body>
    </Pressable>
  );
}
