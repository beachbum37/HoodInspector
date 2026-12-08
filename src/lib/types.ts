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
  engine?: string; // e.g. "Gas 2.0L 4-cyl" or "Diesel"; typed, from the VIN, or from answering a question
  /** Answers to questions the schedule lookup asked, e.g. "Gas or diesel engine? Gas". */
  details?: string[];
  readings: Reading[];
  /** What decides which failure-prevention services apply (priority engine). Owner answers. */
  profile?: VehicleProfile;
  /** Engine/transmission/drivetrain guessed from the VIN decode; the owner confirms them. */
  vinGuess?: ProfileGuess;
  schedule?: Schedule; // maintenance schedule looked up for this year/make/model
  serviced?: Record<string, ServiceDone>; // last time each schedule item was done, by item key
  tires?: TireSet[]; // tire purchases the owner entered, newest last
  recalls?: RecallList; // NHTSA safety recalls for this year/make/model
  recallsFixed?: Record<string, ISODate>; // owner-confirmed repairs, by NHTSA campaign number
  recallsCleared?: Record<string, ISODate>; // not open for this VIN per the owner's nhtsa.gov check, by campaign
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
  forVehicle: string; // "2019 Honda Civic", for display
  forKey?: string; // vehicle + engine + answers it was looked up with: refetch when this changes
  /** The lookup needs one more fact to be exact (e.g. gas or diesel). Items meanwhile fit the most common version. */
  clarify?: { question: string; options: string[] };
  confidence?: 'high' | 'medium' | 'low';
  /** The lookup's guess at the engine/transmission/drivetrain options (priority engine lists). */
  profile?: ProfileGuess;
  notes?: string;
  model?: string;
  fetchedAt: string;
};

export type ServiceDone = {
  miles: number;
  date: ISODate;
  /** Which value was worked out from the mileage log when the owner gave only the other. */
  estimated?: 'miles' | 'date';
};

/** Option labels from the priority engine's lists; NOT_SURE when the owner doesn't know. */
export type ProfileGuess = { engine?: string; transmission?: string; drivetrain?: string };
export type VehicleProfile = ProfileGuess & {
  usage?: string; // "Normal", "Severe (...)" or "Rideshare / delivery"
  salt?: boolean; // roads salted in winter
};

/** One NHTSA safety recall campaign. Listed by year/make/model, so it may not apply to every VIN. */
export type Recall = {
  campaign: string; // NHTSA campaign number, e.g. "21V513000"
  component: string;
  summary: string;
  consequence: string;
  remedy: string;
  reported: ISODate | '';
  parkIt: boolean; // NHTSA says don't drive it
  parkOutside: boolean; // fire risk: park outside
};

export type RecallList = {
  forVehicle: string;
  items: Recall[];
  fetchedAt: string;
  /**
   * Set when nothing was found. NHTSA answers "no recalls" and "no such model name" the same way,
   * so the model name is checked against NHTSA's model list: unknown names get a suggestion.
   */
  nameCheck?: { known: boolean | null; suggestion?: string };
};

/** New tires the owner entered. Either the date or the odometer reading may be approximate or missing (not both). */
export type TireSet = {
  id: string;
  date?: ISODate;
  miles?: number;
  unit: Unit;
  which: 'all' | 'front' | 'rear' | 'one';
  brand?: string; // e.g. "Michelin Defender2"
  treadWarrantyMiles?: number; // manufacturer's tread-life warranty
  createdAt: string;
};
