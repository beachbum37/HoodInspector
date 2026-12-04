import { Badge } from '@/components/ui';
import { readingStatus } from '@/lib/reminders';
import type { Vehicle } from '@/lib/types';

export function StatusBadge({ vehicle, reminderMonths }: { vehicle: Vehicle; reminderMonths: number }) {
  const { status, days = 0 } = readingStatus(vehicle, reminderMonths);
  switch (status) {
    case 'none': return <Badge tone="muted" text="Add a reading" />;
    case 'second': return <Badge tone="muted" text={`2nd reading in ${days} day${days === 1 ? '' : 's'}`} />;
    case 'due': return <Badge tone="warn" text="Reading due" />;
    case 'ok': return <Badge tone="ok" text={`Next reading in ${days} days`} />;
  }
}
