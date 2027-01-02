import { afterEach, describe, expect, test, vi } from 'vitest';

import { assignDriverFleetCard, createDriver, searchAvailableFleetCards } from '@/features/drivers/api/drivers-api';

import { stubFetch } from './helpers/fetch-mock';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('association de carte Fleet (tiers-service)', () => {
  test('recherche : la saisie part dans q, rien sans saisie', async () => {
    const stub = stubFetch({ '/admin/fleet-cards/available': { json: { success: true, cards: [] } } });
    await searchAvailableFleetCards('KOFD-24');
    await searchAvailableFleetCards('');
    expect(stub.calls[0].url).toContain('/v1/tiers-service/admin/fleet-cards/available?q=KOFD-24');
    expect(stub.calls[1].url).not.toContain('q=');
  });

  test('association : POST avec la référence', async () => {
    const stub = stubFetch({ '/admin/driver/d1/fleet-card': { json: { success: true } } });
    await assignDriverFleetCard('d1', 'FlexMo-KOFD-2408');
    expect(stub.calls[0].method).toBe('POST');
    expect(stub.calls[0].body).toEqual({ holderName: 'FlexMo-KOFD-2408' });
  });

  test('refus : le message du serveur remonte', async () => {
    stubFetch({
      '/admin/driver/d1/fleet-card': { status: 409, json: { success: false, message: 'Cette carte est déjà associée.' } },
    });
    await expect(assignDriverFleetCard('d1', 'FlexMo-KOFD-2408')).rejects.toThrow('Cette carte est déjà associée.');
  });

  test('création : cardRef absent quand aucune carte n’est choisie', async () => {
    const stub = stubFetch({ '/admin/driver/create': { json: { success: true } } });
    const driver = { companyRef: 'C', firstName: 'A', lastName: 'B', phoneNumber: '+225', password: '1234' };
    await createDriver({ ...driver, cardRef: undefined });
    await createDriver({ ...driver, cardRef: 'FlexMo-KOFD-2408' });
    expect(stub.calls[0].body).not.toHaveProperty('cardRef');
    expect(stub.calls[1].body).toHaveProperty('cardRef', 'FlexMo-KOFD-2408');
  });
});
