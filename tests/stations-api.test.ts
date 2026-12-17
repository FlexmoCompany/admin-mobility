import { afterEach, describe, expect, test, vi } from 'vitest';

import { assignAgentStation, getAttendance, updateStation } from '@/features/stations/api';
import { formatDistance, formatDuration, formatTime } from '@/features/stations/format';

import { stubFetch } from './helpers/fetch-mock';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('stations et pointages (tiers-service)', () => {
  test('affectation : PUT /admin/agents/:id/station, null pour retirer', async () => {
    const stub = stubFetch({ '/admin/agents/a1/station': { json: { success: true, agent: {}, station: null } } });
    await assignAgentStation('a1', 's1');
    await assignAgentStation('a1', null);
    expect(stub.calls[0].url).toContain('/v1/tiers-service/admin/agents/a1/station');
    expect(stub.calls[0].method).toBe('PUT');
    expect(stub.calls[0].body).toEqual({ stationId: 's1' });
    expect(stub.calls[1].body).toEqual({ stationId: null });
  });

  test('modification de station en PATCH', async () => {
    const stub = stubFetch({ '/admin/stations/s1': { json: { success: true, station: {} } } });
    await updateStation('s1', { status: 'inactive', radiusM: 500 });
    expect(stub.calls[0].method).toBe('PATCH');
    expect(stub.calls[0].body).toEqual({ status: 'inactive', radiusM: 500 });
  });

  test('pointages : filtres vides non envoyés', async () => {
    const stub = stubFetch({ '/admin/attendance': { json: { day: '2026-12-17', items: [], absent: [], summary: {} } } });
    await getAttendance({ date: '2026-12-17', stationId: 's1', agentId: null });
    expect(stub.calls[0].url).toContain('date=2026-12-17');
    expect(stub.calls[0].url).toContain('stationId=s1');
    expect(stub.calls[0].url).not.toContain('agentId');
  });

  test('durées, distances et heures d’Abidjan', () => {
    expect(formatDuration(27900)).toBe('7 h 45');
    expect(formatDuration(2700)).toBe('45 min');
    expect(formatDuration(3600)).toBe('1 h 00');
    expect(formatDuration(null)).toBe('—');
    expect(formatDistance(42)).toBe('42 m');
    expect(formatDistance(2230)).toBe('2,2 km');
    expect(formatTime('2026-12-17T08:05:00Z')).toBe('08:05');
  });
});
