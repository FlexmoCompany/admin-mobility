/** Abidjan est à UTC+0 : toutes les heures de pointage s'affichent dans ce fuseau. */
const TIME = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Abidjan' });
const DAY = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'Africa/Abidjan' });

export const formatTime = (value?: string | null) => (value ? TIME.format(new Date(value)) : '—');

/** « 2026-12-17 » → « jeudi 17 décembre 2026 ». */
export const formatDay = (day: string) => DAY.format(new Date(`${day}T12:00:00Z`));

/** Jour courant à Abidjan, AAAA-MM-JJ. */
export const todayAbidjan = () => new Date().toISOString().slice(0, 10);

/** 27900 → « 7 h 45 », 2700 → « 45 min ». */
export function formatDuration(seconds?: number | null) {
  if (seconds == null || Number.isNaN(seconds)) return '—';
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return `${h} h ${String(m).padStart(2, '0')}`;
}

export const formatDistance = (m?: number | null) =>
  m == null ? null : m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${m} m`;

export const mapsUrl = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;

export const roleLabels: Record<string, string> = {
  recruiter: 'Recruteur',
  collector: 'Collecteur',
  mixte: 'Mixte',
};

export const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Action impossible.');
