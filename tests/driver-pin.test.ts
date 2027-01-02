import { afterEach, describe, expect, test, vi } from 'vitest';

import { setDriverPin } from '@/features/drivers/api/drivers-api';

import { stubFetch } from './helpers/fetch-mock';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('code PIN du conducteur (tiers-service)', () => {
  test('PUT avec le PIN en texte, zéro en tête conservé', async () => {
    const stub = stubFetch({ '/admin/driver/d1/pin': { json: { success: true, data: { emailSent: false } } } });
    await setDriverPin('d1', '0123');
    expect(stub.calls[0].url).toContain('/v1/tiers-service/admin/driver/d1/pin');
    expect(stub.calls[0].method).toBe('PUT');
    expect(stub.calls[0].body).toEqual({ pin: '0123' });
  });

  test('refus : le message du serveur remonte', async () => {
    stubFetch({ '/admin/driver/d1/pin': { status: 403, json: { success: false, message: 'superadmin requis' } } });
    await expect(setDriverPin('d1', '1234')).rejects.toThrow('superadmin requis');
  });
});
