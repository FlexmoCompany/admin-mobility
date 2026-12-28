import { requestJson } from '@/shared/api/http';

export type PenaltyRow = {
  driverId: string;
  deductedCents: number;
  restoredCents: number;
  restorableCents: number;
};

export type PenaltyRuleInfo = {
  version: number;
  body: { perDayCents?: number; afterDays?: number };
  active: boolean;
  validFrom?: string | null;
  updatedBy?: string | null;
} | null;

export function listPenalties() {
  return requestJson<{
    success: boolean;
    items: PenaltyRow[];
    penaltyRule: PenaltyRuleInfo;
  }>('tiersService', '/admin/penalties');
}

export function restoreDriverPenalty(driverId: string) {
  return requestJson<{ success: boolean; result: PenaltyRow & { restoredAppliedCents: number } }>(
    'tiersService',
    `/admin/drivers/${driverId}/penalties/restore`,
    { method: 'POST' }
  );
}

export function restoreAllPenalties() {
  return requestJson<{
    success: boolean;
    count: number;
    restoredAppliedCents: number;
  }>('tiersService', '/admin/penalties/restore-all', { method: 'POST' });
}

export interface PenaltyRuleInput {
  enabled: boolean;
  perDayXof: number;
  afterDays: number;
}

export function putPenaltyRule(body: PenaltyRuleInput) {
  return requestJson<{ success: boolean; penaltyRule: PenaltyRuleInfo }>(
    'tiersService',
    '/admin/penalties/rule',
    { method: 'PUT', body }
  );
}

export function disableInactivityPenalty() {
  return requestJson<{
    success: boolean;
    alreadyOff?: boolean;
    version?: unknown;
  }>('tiersService', '/admin/penalties/disable', { method: 'POST' });
}
