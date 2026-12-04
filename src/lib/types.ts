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
  createdAt: string;
  updatedAt: string;
};
