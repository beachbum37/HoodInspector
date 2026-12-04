export const colors = {
  ivory: '#FFFDF3', // ivory background
  ivoryDeep: '#F1ECD9', // placeholders, tracks, quiet panels
  surface: '#FFFFFF',
  border: '#E3DDC8',
  ink: '#262B33',
  inkMuted: '#667080',
  primary: '#3B6FB6', // medium blue accent: title, logo, primary actions
  primaryDark: '#2A5491',
  primarySoft: '#DCE7F6',
  accentBox: '#EEF4FC', // very light blue: renewal call-to-action box
  alert: '#B4473C', // destructive actions and lapsed/expired states
  alertSoft: '#F6DCD7',
  warn: '#B7791F',
  warnSoft: '#F8E7C7',
  ok: '#4F8A57',
  okSoft: '#DDEBDC',
  white: '#FFFFFF',
};

export const radius = { sm: 8, md: 12, lg: 18 };
export const space = (n: number) => n * 4;

export const fonts = {
  // Serif headings give the app a classic, document-like feel; both platforms ship one.
  serif: 'Georgia' as const,
};
