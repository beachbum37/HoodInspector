// Hood Inspector palette: dark-first with one signal-lime accent. Layout, type and
// components follow InsureProof. Status colors (now / soon / optional / ok) are never
// the accent, and status is always shown with text too, not color alone.
export const colors = {
  bg: '#0E0F11', // page background
  bgDeep: '#23262B', // placeholders, tracks, quiet panels
  surface: '#17191C', // cards
  input: '#0E0F11',
  border: '#2A2E34',
  ink: '#F2F2EF',
  inkMuted: '#9AA0A6',
  primary: '#D4FF3A', // signal lime: title, logo, primary actions
  onPrimary: '#111214', // text on lime
  primaryText: '#D4FF3A', // lime used as text/links
  primarySoft: '#3B4614',
  accentBox: '#1C2110', // lime-tinted panel: yearly mileage call-out
  alert: '#FF5A4E', // "now": overdue, destructive actions
  alertSoft: '#3A1714',
  warn: '#FFB547', // "soon"
  warnSoft: '#3A2A0E',
  info: '#7FA7FF', // "optional" / later
  infoSoft: '#172440',
  ok: '#4BD18A', // done / healthy
  okSoft: '#10301F',
};

export const radius = { sm: 8, md: 12, lg: 18 };
export const space = (n: number) => n * 4;

export const fonts = {
  // Serif headings give the app a classic, document-like feel; both platforms ship one.
  serif: 'Georgia' as const,
};
