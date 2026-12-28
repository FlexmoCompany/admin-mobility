import { requestJson } from '@/shared/api/http';

export interface ReminderText {
  title: string;
  body: string;
}

export interface DailyMessage extends ReminderText {
  enabled: boolean;
  sendAt: string;
}

export type FuelSituation = 'firstRecharge' | 'refuel' | 'recharge';
export type DailyMessageKey = 'opening' | 'closing';

export interface ReminderSettings {
  /** Envois de masse : au plus tant de chauffeurs par minute. */
  pace: { perMinute: number };
  fuel: {
    enabled: boolean;
    steps: number[];
    sendAt: string;
    minBalance: number;
    staleAfterHours: number;
    messages: Record<FuelSituation, ReminderText>;
  };
  daily: Record<DailyMessageKey, DailyMessage>;
}

export interface SavedReminderSettings extends ReminderSettings {
  updatedAt: string | null;
  updatedBy: string | null;
}

interface Range {
  min: number;
  max: number;
}

export interface ReminderLimits {
  steps: { maxCount: number; minDay: number; maxDay: number };
  sendAt: { from: string; to: string };
  perMinute: Range;
  minBalance: Range;
  staleAfterHours: Range;
  title: number;
  body: number;
}

export interface ReminderSettingsResponse {
  success: boolean;
  settings: SavedReminderSettings;
  limits: ReminderLimits;
}

export interface FuelReminderPreview {
  enabled: boolean;
  /** Plus aucun plein reçu de TotalEnergies : les rappels sont suspendus. */
  suspended: boolean;
  latestPurchaseAt: string | null;
  /** Destinataires des messages quotidiens. */
  activeDrivers: number;
  /** Chauffeurs actifs avec une carte associée. */
  audience: number;
  total: number;
  counts: Record<FuelSituation, number>;
}

const BASE = '/admin/reminders';

export function getReminderSettings() {
  return requestJson<ReminderSettingsResponse>('supportService', `${BASE}/settings`);
}

export function putReminderSettings(body: ReminderSettings) {
  return requestJson<ReminderSettingsResponse>('supportService', `${BASE}/settings`, { method: 'PUT', body });
}

export function resetReminderSettings() {
  return requestJson<ReminderSettingsResponse>('supportService', `${BASE}/settings/reset`, { method: 'POST' });
}

export function getFuelReminderPreview() {
  return requestJson<{ success: boolean; preview: FuelReminderPreview }>(
    'supportService',
    `${BASE}/fuel/preview`
  );
}
