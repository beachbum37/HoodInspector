// Types for the maintenance priority engine (rules imported from the workbook).

export type ServiceStatusRule = 'Active' | 'Manual lookup' | 'Condition-based' | 'Usually not needed';
export type Basis = 'manufacturer' | 'forum override of manufacturer' | 'forum only';

export type ServiceRule = {
  id: string; // "S22"
  name: string;
  group: string; // services in a group replace each other; a generic row drops when a specific one applies
  generic: boolean;
  appliesIf: string; // vehicle key, e.g. "JATCO"
  alsoRequires: string | null;
  component: string; // what fails if it's skipped
  normalMiles: number | null;
  normalMonths: number | null;
  severeMiles: number | null;
  severeMonths: number | null;
  oemSays: string | null;
  basis: Basis;
  status: ServiceStatusRule;
  signal: number | null; // Reddit failure signal 1–5
  benefit: string | null; // preventive benefit low/medium/high
  floor: string | null; // "Safety" or "Slow damage": minimum ranking score when due
  note: string | null;
};

export type Component = {
  id: string;
  name: string;
  type: string;
  costLow: number;
  costMid: number;
  costHigh: number;
  window: string | null;
  mbiScaled: boolean;
};

export type Assumptions = {
  signalBands: number[]; // P(failure if skipped) for signal 1..5
  riskReduction: Record<string, number>; // by preventive benefit
  defaultSignal: number;
  windowMiles: number;
  overdueCap: number;
  floorScore: number;
  referenceClass: number;
  alpha: number;
  multiplierFloor: number;
  multiplierCap: number;
};

export type ListOption = { label: string; keys: string[] };
