/**
 * Fonds prépayé FlexMo chez TotalEnergies : règles d'affichage partagées par le
 * bandeau global et la section « Fonds TotalEnergies » des réglages Mobility.
 * Montants en francs CFA entiers.
 */
import { formatXof } from '@/shared/lib/format';

import type { TeTreasury, TeTreasurySettings } from './api';

export const TREASURY_DEFAULTS: TeTreasurySettings = {
  floorAmount: 2_000_000,
  referenceAmount: 0,
  lowPct: 40,
  delayMinutes: 30,
  alertPhones: [],
};

/** Seuil d'alerte : max(plancher, référence × % / 100). Référence 0 = désactivée. */
export function computeThreshold(floorAmount: number, referenceAmount: number, lowPct: number) {
  const floor = Number(floorAmount) || 0;
  const ref = Number(referenceAmount) || 0;
  const pct = Number(lowPct) || 0;
  return Math.max(floor, ref > 0 ? Math.round((ref * pct) / 100) : 0);
}

const TIME = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Africa/Abidjan',
});

/** « 2026-12-20T14:05:00Z » → « 14h05 » (heure d'Abidjan). */
export function formatHourMinute(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return TIME.format(date).replace(':', 'h');
}

export interface TreasuryBanner {
  tone: 'error' | 'warning';
  message: string;
  /** « Dernière lecture à 14h05 », si connue. */
  readLabel: string | null;
}

/** Contenu du bandeau global, ou null quand tout va bien. */
export function treasuryBanner(treasury?: TeTreasury | null): TreasuryBanner | null {
  if (!treasury) return null;
  const delay = treasury.delayMinutes;
  const at = formatHourMinute(treasury.readAt);
  const readLabel = at ? `Dernière lecture à ${at}` : null;

  if (treasury.low && treasury.balance != null) {
    return {
      tone: 'error',
      message:
        `Fonds TotalEnergies bas : ${formatXof(treasury.balance)} (seuil ${formatXof(treasury.threshold)}). ` +
        `Les recharges sont retardées de ${delay} min. Rechargez le compte TotalEnergies.`,
      readLabel,
    };
  }
  if (treasury.unreadable) {
    return {
      tone: 'warning',
      message: `Solde TotalEnergies illisible${at ? ` depuis ${at}` : ''} : les recharges sont retardées de ${delay} min par prudence.`,
      readLabel: null,
    };
  }
  if (treasury.low) {
    return {
      tone: 'error',
      message:
        `Fonds TotalEnergies bas (seuil ${formatXof(treasury.threshold)}). ` +
        `Les recharges sont retardées de ${delay} min. Rechargez le compte TotalEnergies.`,
      readLabel,
    };
  }
  return null;
}

/**
 * Ramène un numéro saisi au format +225XXXXXXXXXX.
 * Accepte espaces, points, tirets, le préfixe 00225 ou un numéro local à 10 chiffres.
 */
export function normalizeCiPhone(raw: string) {
  const compact = raw.replace(/[\s.\-()]/g, '');
  if (/^00225\d+$/.test(compact)) return `+${compact.slice(2)}`;
  if (/^225\d{10}$/.test(compact)) return `+${compact}`;
  if (/^\d{10}$/.test(compact)) return `+225${compact}`;
  return compact;
}

export const isValidCiPhone = (phone: string) => /^\+225\d{10}$/.test(phone);

export function parseAlertPhones(values: string[]) {
  const phones = [...new Set(values.map(normalizeCiPhone).filter(Boolean))];
  return { phones, invalid: phones.filter((p) => !isValidCiPhone(p)) };
}
