import { requestJson } from '@/shared/api/http';
import { runtimeConfig, serviceConfig } from '@/shared/api/config';
import { readToken } from '@/shared/api/session';

import type { Campaign, CampaignGrant, CampaignFormValues } from './types';

const BASE = '/admin/games';

type ListRes = { success: boolean; items: Campaign[] };
type OneRes = { success: boolean; campaign: Campaign };
type GrantsRes = { success: boolean; items: CampaignGrant[] };
type GrantRes = { success: boolean; grant: CampaignGrant };

export function listCampaigns() {
  return requestJson<ListRes>('tiersService', BASE).then((r) => r.items);
}

export function getCampaign(id: string) {
  return requestJson<OneRes>('tiersService', `${BASE}/${id}`).then((r) => r.campaign);
}

export function createCampaign(body: Record<string, unknown>) {
  return requestJson<OneRes>('tiersService', BASE, { method: 'POST', body }).then(
    (r) => r.campaign
  );
}

export function updateCampaign(id: string, body: Partial<Campaign>) {
  return requestJson<OneRes>('tiersService', `${BASE}/${id}`, {
    method: 'PUT',
    body,
  }).then((r) => r.campaign);
}

export function drawCampaign(id: string) {
  return requestJson<OneRes>('tiersService', `${BASE}/${id}/draw`, {
    method: 'POST',
  }).then((r) => r.campaign);
}

export function finalizeRanking(id: string) {
  return requestJson<OneRes>('tiersService', `${BASE}/${id}/finalize-ranking`, {
    method: 'POST',
  }).then((r) => r.campaign);
}

export function publishWinners(id: string) {
  return requestJson<OneRes>('tiersService', `${BASE}/${id}/publish-winners`, {
    method: 'POST',
  }).then((r) => r.campaign);
}

export function listGrants() {
  return requestJson<GrantsRes>('tiersService', `${BASE}/grants`).then((r) => r.items);
}

export function patchGrant(id: string, status: 'pending' | 'delivered') {
  return requestJson<GrantRes>('tiersService', `${BASE}/grants/${id}`, {
    method: 'PATCH',
    body: { status },
  }).then((r) => r.grant);
}

/** Upload image lot → files-service Backblaze. Retourne fileUrl. */
/** Cover défi — même endpoint files-service que les lots. */
export async function uploadCampaignCover(file: File): Promise<string> {
  return uploadPrizeImage(file);
}

export async function uploadPrizeImage(file: File): Promise<string> {
  const token = readToken();
  const url = new URL(
    `${serviceConfig.filesService}/file/upload/prizes`,
    serviceConfig.apiGateway
  );
  const form = new FormData();
  form.append('file', file);

  const res = await fetch(url.toString(), {
    method: 'POST',
    cache: 'no-store',
    headers: {
      Env: runtimeConfig.env,
      product: runtimeConfig.product,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: form,
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      (payload && typeof payload === 'object' && 'error' in payload
        ? String((payload as { error: string }).error)
        : null) || 'Upload image échoué'
    );
  }
  const fileUrl = payload?.filesData?.[0]?.fileUrl;
  if (!fileUrl) throw new Error('Upload OK mais fileUrl manquant');
  return String(fileUrl);
}

function formCriteria(values: CampaignFormValues) {
  return [
    {
      key: 'accountActive' as const,
      label: 'Compte actif',
      enabled: values.accountActive,
    },
    {
      key: 'minTenureDays' as const,
      label: 'Ancienneté',
      enabled: values.minTenureDaysEnabled,
      value: Number(values.minTenureDays) || 0,
    },
    {
      key: 'minWaveRecharges' as const,
      label: 'Recharges Wave',
      enabled: values.minWaveRechargesEnabled,
      value: Number(values.minWaveRecharges) || 0,
    },
    {
      key: 'minFuelPurchases' as const,
      label: 'Achats carburant',
      enabled: values.minFuelPurchasesEnabled,
      value: Number(values.minFuelPurchases) || 0,
    },
    {
      key: 'minReferrals' as const,
      label: 'Filleuls',
      enabled: values.minReferralsEnabled,
      value: Number(values.minReferrals) || 0,
    },
  ];
}

function formPrizes(values: CampaignFormValues) {
  if (values.mechanic === 'incentive') return [];
  const stamp = Date.now();
  return values.prizes.map((p, i) => ({
    id: p.id || `prize-${stamp}-${i}`,
    kind: p.kind,
    role: p.role,
    label: p.label.trim(),
    amountXof:
      p.kind === 'physical' ? undefined : Number(p.amount) || undefined,
    imageUrl: p.imageUrl.trim() || undefined,
  }));
}

function formSharedFields(values: CampaignFormValues) {
  return {
    title: values.title.trim(),
    summary: values.summary.trim(),
    rules: values.rules.trim(),
    coverage: values.coverage.trim() || 'Tous les chauffeurs',
    coverImageUrl: values.coverImageUrl.trim() || null,
    startsAt: new Date(values.startsAt).toISOString(),
    endsAt: new Date(values.endsAt).toISOString(),
    maxEntries: Number(values.maxEntries) || undefined,
    criteria: formCriteria(values),
    prizes: formPrizes(values),
  };
}

export function formToCreateBody(values: CampaignFormValues) {
  const base = {
    ...formSharedFields(values),
    kind: values.kind,
    mechanic: values.mechanic,
    status: 'draft' as const,
  };

  if (values.mechanic === 'ranking') {
    return { ...base, scoreMetric: values.scoreMetric, incentive: null };
  }
  if (values.mechanic === 'incentive') {
    return {
      ...base,
      scoreMetric: undefined,
      incentive: {
        metric: values.incentiveMetric,
        payoutMode: values.incentivePayoutMode,
        threshold:
          values.incentivePayoutMode === 'once_threshold'
            ? Number(values.incentiveThreshold) || 0
            : null,
        rewardKind: values.incentiveRewardKind,
        rewardLabel: values.incentiveRewardLabel.trim(),
        rewardAmountXof: Number(values.incentiveRewardAmount) || null,
        rewardImageUrl: null,
      },
    };
  }
  return { ...base, scoreMetric: undefined, incentive: null };
}

/** Update: lots, libellés, règlement, critères, cover/dates — pas mechanic/status. */
export function formToUpdateBody(values: CampaignFormValues) {
  return formSharedFields(values);
}

export function campaignToFormValues(c: Campaign): CampaignFormValues {
  const crit = (key: string) => c.criteria.find((x) => x.key === key);
  const toDate = (iso: string) => (iso ? iso.slice(0, 10) : '');
  const inc = c.incentive;

  const prizeDefaults = [
    { label: '1er lot', kind: 'physical' as const, role: 'sponsor' as const, amount: '', imageUrl: '' },
    { label: '2e lot', kind: 'voucher' as const, role: 'sponsor' as const, amount: '50000', imageUrl: '' },
    { label: '3e lot', kind: 'cash' as const, role: 'sponsor' as const, amount: '25000', imageUrl: '' },
  ];
  const mapped = (c.prizes || []).map((p) => ({
    id: p.id,
    label: p.label,
    kind: p.kind,
    role: p.role,
    amount: p.amountXof != null ? String(p.amountXof) : '',
    imageUrl: p.imageUrl || '',
  }));
  const prizes = [0, 1, 2].map((i) => ({
    ...prizeDefaults[i],
    ...mapped[i],
    role: mapped[i]?.role || ('sponsor' as const),
  }));

  return {
    title: c.title,
    kind: c.kind,
    mechanic: c.mechanic || 'lottery',
    scoreMetric: c.scoreMetric || 'fuel_liters',
    incentivePayoutMode: inc?.payoutMode || 'once_threshold',
    incentiveMetric: inc?.metric || 'recharge_amount',
    incentiveThreshold: String(inc?.threshold ?? '10000'),
    incentiveRewardLabel: inc?.rewardLabel || '',
    incentiveRewardKind: inc?.rewardKind || 'cash',
    incentiveRewardAmount:
      inc?.rewardAmountXof != null ? String(inc.rewardAmountXof) : '',
    summary: c.summary || '',
    rules: c.rules || '',
    coverage: c.coverage || 'Tous les chauffeurs',
    coverImageUrl: c.coverImageUrl || '',
    startsAt: toDate(c.startsAt),
    endsAt: toDate(c.endsAt),
    maxEntries: c.maxEntries != null ? String(c.maxEntries) : '',
    accountActive: crit('accountActive')?.enabled ?? true,
    minTenureDaysEnabled: crit('minTenureDays')?.enabled ?? false,
    minTenureDays: String(crit('minTenureDays')?.value ?? '7'),
    minWaveRechargesEnabled: crit('minWaveRecharges')?.enabled ?? false,
    minWaveRecharges: String(crit('minWaveRecharges')?.value ?? '2'),
    minFuelPurchasesEnabled: crit('minFuelPurchases')?.enabled ?? false,
    minFuelPurchases: String(crit('minFuelPurchases')?.value ?? '1'),
    minReferralsEnabled: crit('minReferrals')?.enabled ?? false,
    minReferrals: String(crit('minReferrals')?.value ?? '3'),
    prizes,
  };
}
