export type ISODate = string; // 'YYYY-MM-DD'

export type Unit = 'mi' | 'km';

/** One odometer reading. Photo readings are stronger proof than typed ones. */
export type Reading = {
  id: string;
  value: number;
  unit: Unit;
  date: ISODate; // when the odometer showed this value (photo date when known)
  source: 'photo' | 'manual';
  photoUri?: string; // app-private file
  ocrText?: string; // raw text the reader saw, shown under "Text we read"
  ocrEngine?: 'mlkit' | 'vision' | 'none';
  createdAt: string; // ISO timestamp
};

export type Vehicle = {
  id: string;
  nickname: string;
  vin: string;
  year: string;
  make: string;
  model: string;
  readings: Reading[];
  schedule?: Schedule; // maintenance schedule looked up for this year/make/model
  serviced?: Record<string, ServiceDone>; // last time each schedule item was done, by item key
  createdAt: string;
  updatedAt: string;
};

/** One line of a maintenance schedule, at normal (not severe) service intervals. */
export type ScheduleItem = {
  key: string; // stable id, e.g. "oil_change"
  name: string;
  intervalMiles: number | null;
  intervalMonths: number | null;
  /** Manufacturer-required service (replace/change at a set interval), vs a suggested check. */
  required?: boolean;
  note?: string;
};

export type Schedule = {
  version?: number; // bump SCHEDULE_VERSION to refetch older lookups
  items: ScheduleItem[];
  source: 'ai' | 'generic';
  forVehicle: string; // "2019 Honda Civic": refetch when this changes
  confidence?: 'high' | 'medium' | 'low';
  notes?: string;
  model?: string;
  fetchedAt: string;
};

export type ServiceDone = { miles: number; date: ISODate };
