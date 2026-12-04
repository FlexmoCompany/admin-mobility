import type {
  CampaignKind,
  CampaignMechanic,
  CampaignStatus,
  GrantStatus,
  PayoutMode,
  PrizeKind,
  PrizeRole,
  ScoreMetric,
} from './types';

export const STATUS_LABEL: Record<CampaignStatus, string> = {
  draft: 'Brouillon',
  scheduled: 'Planifiée',
  active: 'Ouverte',
  closed: 'Clôturée',
  drawn: 'Tirée',
  archived: 'Archivée',
};

export const KIND_LABEL: Record<CampaignKind, string> = {
  CONTEST: 'Défi',
  REFERRAL: 'Parrainage',
};

export const MECHANIC_LABEL: Record<CampaignMechanic, string> = {
  lottery: 'Tirage au sort',
  ranking: 'Course au classement',
  incentive: 'Bonus challenge',
};

export const METRIC_LABEL: Record<ScoreMetric, string> = {
  fuel_liters: 'Litres consommés',
  recharge_amount: 'Montant rechargé',
};

export const PAYOUT_LABEL: Record<PayoutMode, string> = {
  once_threshold: 'Récompense unique',
  per_event: 'À chaque recharge / plein',
};

export const PRIZE_KIND_LABEL: Record<PrizeKind, string> = {
  cash: 'Espèces',
  voucher: 'Bonus carburant',
  physical: 'Cadeau physique',
};

export const PRIZE_ROLE_LABEL: Record<PrizeRole, string> = {
  sponsor: 'Gagnant',
  referred: 'Filleul',
};

export const GRANT_STATUS_LABEL: Record<GrantStatus, string> = {
  pending: 'À livrer',
  delivered: 'Livré',
};
