export const money = (value?: number | null) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XOF', maximumFractionDigits: 0 })
    .format(value ?? 0)
    .replace(/\u202f/g, '\u00a0');

export const dateTime = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : '—';

/** Plafond par défaut côté API (COLLECTOR_CASH_CEILING_XOF). */
export const DEFAULT_CEILING = 300000;

export const tillColor = (cash: number, ceiling: number) => {
  const ratio = ceiling > 0 ? cash / ceiling : 0;
  return ratio >= 1 ? 'red' : ratio >= 0.8 ? 'orange' : 'blue';
};
