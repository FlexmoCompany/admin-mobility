import { requestJson } from '@/shared/api/http';

export interface MobilityProduct {
  key: 'gasoil' | 'essence';
  refPricePerLiter: number;
}

export interface MobilityTier {
  fromLiters: number;
  toLiters: number | null;
  ratePct: number;
}

export interface MobilityConfig {
  cashback: {
    driverBonusPerLiter: number;
    minPayout: number;
    products: MobilityProduct[];
    tiers: MobilityTier[];
  };
  referral: { reward: number; cap: number };
  welcome: { amount: number; cap: number };
  agent: { dailyBase: number; dailyQuota: number; extraPerDriver: number };
  /** Absent tant que le backend du fonds TotalEnergies n'est pas déployé. */
  treasury?: TeTreasurySettings;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** Réglages de surveillance du fonds prépayé TotalEnergies (F CFA entiers). */
export interface TeTreasurySettings {
  floorAmount: number;
  /** 0 = désactivé. */
  referenceAmount: number;
  lowPct: number;
  delayMinutes: number;
  alertPhones: string[];
}

export interface TeTreasury {
  balance: number | null;
  readAt: string | null;
  readError: string | null;
  threshold: number;
  low: boolean;
  unreadable: boolean;
  mode: 'instant' | 'delayed';
  delayMinutes: number;
  settings: TeTreasurySettings;
}

export interface TeTreasuryResponse {
  success: boolean;
  treasury: TeTreasury;
}

export interface TierTransitionRow {
  _id: string;
  fromTierIndex: number;
  toTierIndex: number;
  crossedAtLiters: number;
  purchaseId: string;
  occurredAt: string;
  ratePctFrom: number;
  ratePctTo: number;
}

export interface CockpitCashbackTotals {
  success: boolean;
  totalReceivedFromPartner: number;
  flexmoSubsidy: number;
  driverBonusPaid: number;
  liters: number;
  mock: boolean;
}

export interface RuleVersionMeta {
  version: number;
  validFrom: string;
  validTo: string | null;
}

export type RuleVersionsMap = Partial<
  Record<
    'cashback_liter' | 'cashback_tier' | 'bonus_threshold' | 'referral' | 'welcome',
    RuleVersionMeta | null
  >
>;

export interface RuleVersionRow {
  _id: string;
  type: string;
  version: number;
  validFrom: string;
  validTo: string | null;
  body: Record<string, unknown>;
}

export function getMobilityConfig() {
  return requestJson<{
    success: boolean;
    config: MobilityConfig;
    ruleVersions?: RuleVersionsMap;
  }>('tiersService', '/admin/mobility-config');
}

export function listRuleVersions(type?: string) {
  return requestJson<{ success: boolean; items: RuleVersionRow[] }>(
    'tiersService',
    '/admin/rules',
    { query: type ? { type } : undefined }
  );
}

export function putCashbackConfig(body: MobilityConfig['cashback']) {
  return requestJson<{
    success: boolean;
    config: MobilityConfig;
    published?: unknown;
  }>('tiersService', '/admin/mobility-config/cashback', { method: 'PUT', body });
}

export function putReferralConfig(body: MobilityConfig['referral']) {
  return requestJson<{ success: boolean; config: MobilityConfig }>(
    'tiersService',
    '/admin/mobility-config/referral',
    { method: 'PUT', body }
  );
}

export function putWelcomeConfig(body: MobilityConfig['welcome']) {
  return requestJson<{ success: boolean; config: MobilityConfig }>(
    'tiersService',
    '/admin/mobility-config/welcome',
    { method: 'PUT', body }
  );
}

export function putAgentConfig(body: MobilityConfig['agent']) {
  return requestJson<{ success: boolean; config: MobilityConfig }>(
    'tiersService',
    '/admin/mobility-config/agent',
    { method: 'PUT', body }
  );
}

export function putTreasuryConfig(body: TeTreasurySettings) {
  return requestJson<{ success: boolean; config: MobilityConfig }>(
    'tiersService',
    '/admin/mobility-config/treasury',
    { method: 'PUT', body }
  );
}

/** État du fonds TotalEnergies (solde, seuil, mode des recharges). */
export function getTeTreasury() {
  return requestJson<TeTreasuryResponse>('tiersService', '/admin/te-treasury');
}

/**
 * Relit le solde chez TotalEnergies. 429 si relu il y a moins de 60 s ;
 * 502 si TotalEnergies est illisible (la réponse porte quand même `treasury`).
 */
export function refreshTeTreasury() {
  return requestJson<TeTreasuryResponse>('tiersService', '/admin/te-treasury/refresh', {
    method: 'POST',
  });
}

export function listTierTransitions(params: { limit?: number; skip?: number } = {}) {
  const q = new URLSearchParams();
  if (params.limit) q.set('limit', String(params.limit));
  if (params.skip) q.set('skip', String(params.skip));
  const qs = q.toString();
  return requestJson<{ success: boolean; items: TierTransitionRow[]; total: number }>(
    'tiersService',
    `/admin/mobility-config/tier-transitions${qs ? `?${qs}` : ''}`
  );
}

export function getCockpitCashbackTotals() {
  return requestJson<CockpitCashbackTotals>(
    'tiersService',
    '/admin/mobility-config/cockpit-totals'
  );
}
