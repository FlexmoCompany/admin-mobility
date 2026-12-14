/** Formats communs : montants en F CFA (« 45 250 F »), dates et compteurs fr-FR. */
const EMPTY = '—';

const spaced = (value: string) => value.replace(/ /g, ' ');

export const formatNumber = (value?: number | null, digits = 0) =>
  value == null || Number.isNaN(value)
    ? EMPTY
    : spaced(new Intl.NumberFormat('fr-FR', { maximumFractionDigits: digits }).format(value));

export const formatXof = (value?: number | null) =>
  value == null || Number.isNaN(value) ? EMPTY : `${formatNumber(value)} F`;

export const formatSignedXof = (value?: number | null) =>
  value != null && value > 0 ? `+${formatXof(value)}` : formatXof(value);

export const formatDate = (value?: string | Date | null) =>
  value ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(value)) : EMPTY;

export const formatDateTime = (value?: string | Date | null) =>
  value
    ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : EMPTY;
