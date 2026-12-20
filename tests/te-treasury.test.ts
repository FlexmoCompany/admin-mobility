import { afterEach, describe, expect, test, vi } from 'vitest';

import { getTeTreasury, putTreasuryConfig, refreshTeTreasury, type TeTreasury } from '@/features/mobility-config/api';
import {
  computeThreshold,
  formatHourMinute,
  normalizeCiPhone,
  parseAlertPhones,
  treasuryBanner,
} from '@/features/mobility-config/te-treasury';
import { ApiError } from '@/shared/api/http';

import { stubFetch } from './helpers/fetch-mock';

afterEach(() => {
  vi.unstubAllGlobals();
});

const settings = { floorAmount: 2_000_000, referenceAmount: 0, lowPct: 40, delayMinutes: 30, alertPhones: [] };

const base: TeTreasury = {
  balance: 5_200_000,
  readAt: '2026-12-20T14:05:00Z',
  readError: null,
  threshold: 2_000_000,
  low: false,
  unreadable: false,
  mode: 'instant',
  delayMinutes: 30,
  settings,
};

describe('fonds TotalEnergies : API (tiers-service)', () => {
  test('GET /admin/te-treasury', async () => {
    const stub = stubFetch({ '/admin/te-treasury': { json: { success: true, treasury: base } } });
    const res = await getTeTreasury();
    expect(stub.calls[0].url).toContain('/v1/tiers-service/admin/te-treasury');
    expect(stub.calls[0].method).toBe('GET');
    expect(res.treasury.balance).toBe(5_200_000);
  });

  test('relecture : POST refresh, 429 remonte le statut', async () => {
    const stub = stubFetch({
      '/admin/te-treasury/refresh': { status: 429, json: { success: false, message: 'Trop tôt' } },
    });
    const error = await refreshTeTreasury().catch((e: unknown) => e);
    expect(stub.calls[0].method).toBe('POST');
    expect(stub.calls[0].url).toContain('/admin/te-treasury/refresh');
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
  });

  test('relecture : 502 garde l’état du fonds dans la charge utile', async () => {
    const unreadable = { ...base, balance: null, unreadable: true, mode: 'delayed', readError: 'timeout' };
    stubFetch({ '/admin/te-treasury/refresh': { status: 502, json: { success: false, treasury: unreadable } } });
    const error = (await refreshTeTreasury().catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(502);
    expect((error.payload as { treasury: TeTreasury }).treasury.unreadable).toBe(true);
  });

  test('enregistrement : PUT /admin/mobility-config/treasury avec les 5 champs', async () => {
    const stub = stubFetch({ '/admin/mobility-config/treasury': { json: { success: true, config: {} } } });
    const body = { ...settings, referenceAmount: 10_000_000, alertPhones: ['+2250700000000'] };
    await putTreasuryConfig(body);
    expect(stub.calls[0].method).toBe('PUT');
    expect(stub.calls[0].body).toEqual(body);
  });
});

describe('fonds TotalEnergies : règles d’affichage', () => {
  test('seuil = max(plancher, référence × % / 100), référence 0 désactivée', () => {
    expect(computeThreshold(2_000_000, 0, 40)).toBe(2_000_000);
    expect(computeThreshold(2_000_000, 10_000_000, 40)).toBe(4_000_000);
    expect(computeThreshold(2_000_000, 3_000_000, 40)).toBe(2_000_000);
  });

  test('heure d’Abidjan au format 14h05', () => {
    expect(formatHourMinute('2026-12-20T14:05:00Z')).toBe('14h05');
    expect(formatHourMinute(null)).toBeNull();
  });

  test('aucun bandeau quand le fonds est sain', () => {
    expect(treasuryBanner(base)).toBeNull();
    expect(treasuryBanner(undefined)).toBeNull();
  });

  test('bandeau rouge quand le fonds est bas', () => {
    const banner = treasuryBanner({ ...base, balance: 1_450_000, low: true, mode: 'delayed' });
    expect(banner?.tone).toBe('error');
    expect(banner?.message.replace(/\s/g, ' ')).toBe(
      'Fonds TotalEnergies bas : 1 450 000 F (seuil 2 000 000 F). Rechargez vite le compte TotalEnergies : les recharges restent instantanées.'
    );
    expect(banner?.readLabel).toBe('Dernière lecture à 14h05');
  });

  test('bandeau orange quand le solde est illisible', () => {
    const banner = treasuryBanner({ ...base, balance: null, unreadable: true, mode: 'delayed' });
    expect(banner?.tone).toBe('warning');
    expect(banner?.message.replace(/\s/g, ' ')).toBe(
      'Solde TotalEnergies illisible depuis 14h05. Vérifiez le compte TotalEnergies : les recharges restent instantanées.'
    );
  });

  test('numéros SMS : normalisés en +225 et contrôlés', () => {
    expect(normalizeCiPhone('07 00 00 00 00')).toBe('+2250700000000');
    expect(normalizeCiPhone('002250700000000')).toBe('+2250700000000');
    expect(normalizeCiPhone('+225 07.00.00.00.00')).toBe('+2250700000000');
    const parsed = parseAlertPhones(['0700000000', '+2250700000000', '+33612345678']);
    expect(parsed.phones).toEqual(['+2250700000000', '+33612345678']);
    expect(parsed.invalid).toEqual(['+33612345678']);
  });
});
