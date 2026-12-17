import { requestJson } from '@/shared/api/http';

import type { AgentRole, CollectorStatus } from '@/features/collectors/api/collectors-api';

/** Agent tel que renvoyé par les routes stations / pointages. */
export interface StationAgent {
  id: string;
  name: string;
  reference: string;
  role: AgentRole;
  phoneNumber: string | null;
  status: CollectorStatus;
}

export type StationStatus = 'active' | 'inactive';

export interface Station {
  id: string;
  name: string;
  code: string | null;
  commune: string;
  address: string | null;
  lat: number;
  lng: number;
  /** Distance maximale (m) pour pointer. */
  radiusM: number;
  status: StationStatus;
  /** Commune ou position à confirmer sur place. */
  toVerify: boolean;
  agents: StationAgent[];
}

export interface StationPayload {
  name?: string;
  commune?: string;
  address?: string | null;
  code?: string | null;
  lat?: number;
  lng?: number;
  radiusM?: number;
  status?: StationStatus;
  toVerify?: boolean;
}

export interface StationRef {
  id: string;
  name: string;
  commune: string;
}

export type AttendanceStatus = 'working' | 'on_break' | 'ended';

export interface AttendanceRow {
  id: string;
  day: string;
  status: AttendanceStatus;
  arrivedAt: string | null;
  breakStartedAt: string | null;
  breakEndedAt: string | null;
  departedAt: string | null;
  /** En direct tant que la journée est ouverte. */
  workSeconds: number;
  breakSeconds: number;
  agent: StationAgent | null;
  station: StationRef | null;
  arrivalPhotoUrl: string | null;
  departurePhotoUrl: string | null;
  arrivalDistanceM: number | null;
  departureDistanceM: number | null;
}

export interface AbsentRow {
  agent: StationAgent;
  station: StationRef | null;
}

export interface AttendanceDay {
  day: string;
  items: AttendanceRow[];
  absent: AbsentRow[];
  summary: { present: number; working: number; onBreak: number; ended: number; absent: number };
}

export const listStations = () =>
  requestJson<{ items: Station[]; communes: string[] }>('tiersService', '/admin/stations');

export const createStation = (payload: StationPayload) =>
  requestJson<{ station: Station }>('tiersService', '/admin/stations', { method: 'POST', body: payload });

export const updateStation = (id: string, payload: StationPayload) =>
  requestJson<{ station: Station }>('tiersService', `/admin/stations/${id}`, { method: 'PATCH', body: payload });

/** `stationId: null` retire l'agent de sa station. */
export const assignAgentStation = (agentId: string, stationId: string | null) =>
  requestJson<{ agent: StationAgent; station: Station | null }>('tiersService', `/admin/agents/${agentId}/station`, {
    method: 'PUT',
    body: { stationId },
  });

export interface BulkAssignResult {
  assigned: StationAgent[];
  failed: { agentId: string; message: string }[];
}

/**
 * Affecte plusieurs agents à la même station, un appel par agent (le serveur
 * n'a qu'une route par agent). Les appels partent l'un après l'autre : un
 * échec n'arrête pas les suivants, il est rendu dans `failed`.
 */
export const assignAgentsToStation = async (agentIds: string[], stationId: string): Promise<BulkAssignResult> => {
  const result: BulkAssignResult = { assigned: [], failed: [] };
  for (const agentId of agentIds) {
    try {
      const { agent } = await assignAgentStation(agentId, stationId);
      result.assigned.push(agent);
    } catch (error) {
      result.failed.push({ agentId, message: error instanceof Error ? error.message : 'Affectation impossible.' });
    }
  }
  return result;
};

export const getAttendance = (params: { date: string; stationId?: string | null; agentId?: string | null }) =>
  requestJson<AttendanceDay>('tiersService', '/admin/attendance', {
    query: { date: params.date, stationId: params.stationId, agentId: params.agentId },
  });

export const STATIONS_QUERY_KEY = ['stations'] as const;
