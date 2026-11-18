/** Russian formatting helpers. Times are shown in the viewer's local time zone (the board's PC). */
const time = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });
const timeSeconds = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const dateTime = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const fullDateTime = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
const decimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

export const fmtTime = (t: number | null): string => (t === null ? '—' : time.format(t));
export const fmtTimeSeconds = (t: number | null): string => (t === null ? '—' : timeSeconds.format(t));
export const fmtDateTime = (t: number | null): string => (t === null ? '—' : dateTime.format(t).replace(',', ''));
export const fmtFullDateTime = (t: number | null): string => (t === null ? '—' : fullDateTime.format(t).replace(',', ''));
export const fmtNumber = (n: number | null): string => (n === null ? '—' : decimal.format(n));
