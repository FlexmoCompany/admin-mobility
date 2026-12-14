import { formatDateTime, formatXof } from '@/shared/lib/format';

export const money = (value?: number | null) => formatXof(value ?? 0);

export const dateTime = formatDateTime;

/** Plafond par défaut côté API (COLLECTOR_CASH_CEILING_XOF). */
export const DEFAULT_CEILING = 300000;

export const tillColor = (cash: number, ceiling: number) => {
  const ratio = ceiling > 0 ? cash / ceiling : 0;
  return ratio >= 1 ? 'red' : ratio >= 0.8 ? 'orange' : 'blue';
};
