import { requestJson } from '@/shared/api/http';

export type CollectorStatus = 'active' | 'inactive' | 'suspended';

export interface TillSummary {
  cashOnHand: number;
  ceiling: number;
  remaining: number;
  totalCollected: number;
  totalHandedOver: number;
  today: { count: number; amount: number };
  lastHandover: { amount: number; at: string; receivedBy: string | null } | null;
  lastClosure: { declared: number; expected: number; gap: number; at: string } | null;
}

export type AgentRole = 'recruiter' | 'collector' | 'mixte';

export interface Collector {
  id: string;
  firstName: string;
  lastName: string;
  reference: string;
  phoneNumber: string;
  email: string | null;
  status: CollectorStatus;
  role: AgentRole;
  zoneId: string | null;
  zoneName: string | null;
  standId: string | null;
  station: string | null;
  cashCeilingXof: number | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface CollectorWithTill extends Collector {
  /** Null pour les recruteurs purs (pas de caisse stand). */
  till: TillSummary | null;
}

export const isStandAgentRole = (role: AgentRole) => role === 'collector' || role === 'mixte';

export interface CashRechargeRow {
  id: string;
  reference: string;
  driver: string;
  driverName: string | null;
  driverPhone: string | null;
  amount: number;
  bonusAmount: number;
  status: 'recorded' | 'cancelled';
  availableAt: string | null;
  allocation: string | null;
  receiptSms: 'sent' | 'skipped' | 'failed';
  createdAt: string;
}

export interface HandoverRow {
  _id: string;
  reference: string;
  amount: number;
  receivedBy?: { id?: string; name?: string | null };
  note?: string | null;
  cashBefore: number;
  cashAfter: number;
  createdAt: string;
}

export interface ClosureRow {
  _id: string;
  declared: number;
  expected: number;
  gap: number;
  note?: string | null;
  createdAt: string;
}

export interface AgentActivity {
  recruited: number;
  viaStand: number;
  effectifs: number;
  effectifRate: number;
  today: { enrolled: number; effectifs: number };
  month: { enrolled: number; effectifs: number };
  /** Null pour un collecteur pur (non rémunéré à l'effectif). */
  gains: { today: number; month: number } | null;
}

export interface CollectorDetail {
  collector: Collector;
  till: TillSummary | null;
  registeredDrivers: number;
  activity: AgentActivity;
}

export type RecordType = 'drivers' | 'recharges' | 'handovers' | 'closures';

export interface RecordFilters {
  q?: string;
  status?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface AgentDriverRow {
  id: string;
  name: string | null;
  phoneNumber: string;
  reference: string;
  status: string;
  createdAt: string;
  effectifAt: string | null;
  origin: 'stand' | 'code';
}

export interface RecordRowByType {
  drivers: AgentDriverRow;
  recharges: CashRechargeRow;
  handovers: HandoverRow;
  closures: ClosureRow;
}

export interface RecordsPage<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface CollectorsSummary {
  collectors: number;
  cashOnHand: number;
  collected: number;
  handedOver: number;
  last24h: { count: number; amount: number };
}

export interface CreateCollectorPayload {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  password: string;
  role: AgentRole;
  zoneId: string;
  standId?: string;
  cashCeilingXof?: number | null;
}

export interface UpdateCollectorPayload {
  role?: AgentRole;
  zoneId?: string;
  standId?: string | null;
  cashCeilingXof?: number | null;
  status?: CollectorStatus;
  password?: string;
}

export const getCollectorsSummary = async () =>
  (await requestJson<{ summary: CollectorsSummary }>('tiersService', '/admin/collectors/summary')).summary;

export const listCollectors = async () =>
  (await requestJson<{ collectors: CollectorWithTill[] }>('tiersService', '/admin/collectors')).collectors;

export const getCollector = (id: string) =>
  requestJson<CollectorDetail & { success: boolean }>('tiersService', `/admin/collectors/${id}`);

export const getCollectorRecords = <T extends RecordType>(id: string, type: T, filters: RecordFilters) => {
  const params = new URLSearchParams({ type });
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value));
  });
  return requestJson<RecordsPage<RecordRowByType[T]>>('tiersService', `/admin/collectors/${id}/records?${params}`);
};

export const createCollector = (payload: CreateCollectorPayload) =>
  requestJson<{ collector: Collector }>('tiersService', '/admin/collectors', { method: 'POST', body: payload });

export const updateCollector = (id: string, payload: UpdateCollectorPayload) =>
  requestJson<{ collector: Collector }>('tiersService', `/admin/collectors/${id}`, { method: 'PATCH', body: payload });

export const recordHandover = (id: string, amount: number, note?: string) =>
  requestJson<{ handover: HandoverRow; till: TillSummary }>('tiersService', `/admin/collectors/${id}/handovers`, {
    method: 'POST',
    body: { amount, note },
  });
