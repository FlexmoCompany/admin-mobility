export type CampaignKind = 'CONTEST' | 'REFERRAL';
export type CampaignMechanic = 'lottery' | 'ranking' | 'incentive';
export type ScoreMetric = 'fuel_liters' | 'recharge_amount';
export type PayoutMode = 'once_threshold' | 'per_event';

export type CampaignStatus =
  | 'draft'
  | 'scheduled'
  | 'active'
  | 'closed'
  | 'drawn'
  | 'archived';

export type PrizeKind = 'cash' | 'voucher' | 'physical';
export type PrizeRole = 'sponsor' | 'referred';
export type GrantStatus = 'pending' | 'delivered';

export type CriterionKey =
  | 'city'
  | 'accountActive'
  | 'minTenureDays'
  | 'minWaveRecharges'
  | 'minFuelPurchases'
  | 'minReferrals'
  | 'maxEntries';

export type CampaignCriterion = {
  key: CriterionKey;
  label: string;
  enabled: boolean;
  value?: string | number;
};

export type CampaignPrize = {
  id: string;
  kind: PrizeKind;
  role: PrizeRole;
  label: string;
  amountXof?: number;
  imageUrl?: string;
};

export type CampaignIncentive = {
  metric: ScoreMetric;
  payoutMode: PayoutMode;
  threshold?: number | null;
  rewardKind: PrizeKind;
  rewardLabel: string;
  rewardAmountXof?: number | null;
  rewardImageUrl?: string | null;
};

export type CampaignParticipant = {
  id: string;
  driverName: string;
  phone: string;
  enrolledAt: string;
  score?: number;
  position?: number;
  rank?: number;
  isWinner?: boolean;
  prizeLabel?: string;
};

export type LeaderboardRow = {
  enrollmentId: string;
  driverId: string;
  driverName: string;
  phone: string;
  score: number;
  position: number;
  rank?: number | null;
  isWinner?: boolean;
  prizeLabel?: string;
  enrolledAt?: string | null;
};

export type CampaignGrant = {
  id: string;
  campaignId: string;
  campaignTitle: string;
  driverName: string;
  prizeLabel: string;
  kind: PrizeKind;
  status: GrantStatus;
  grantedAt: string;
  imageUrl?: string;
  rank?: number;
};

export type Campaign = {
  id: string;
  title: string;
  kind: CampaignKind;
  mechanic: CampaignMechanic;
  scoreMetric?: ScoreMetric | null;
  incentive?: CampaignIncentive | null;
  status: CampaignStatus;
  summary: string;
  rules: string;
  coverage: string;
  coverImageUrl?: string | null;
  startsAt: string;
  endsAt: string;
  entriesCount: number;
  maxEntries?: number;
  criteria: CampaignCriterion[];
  prizes: CampaignPrize[];
  participants: CampaignParticipant[];
  leaderboard?: LeaderboardRow[];
  winnersPublished: boolean;
  drawnAt?: string;
};

export type CampaignFormPrize = {
  id?: string;
  label: string;
  kind: PrizeKind;
  role: PrizeRole;
  amount: string;
  imageUrl: string;
};

export type CampaignFormValues = {
  title: string;
  kind: CampaignKind;
  mechanic: CampaignMechanic;
  scoreMetric: ScoreMetric;
  incentivePayoutMode: PayoutMode;
  incentiveMetric: ScoreMetric;
  incentiveThreshold: string;
  incentiveRewardLabel: string;
  incentiveRewardKind: PrizeKind;
  incentiveRewardAmount: string;
  summary: string;
  rules: string;
  coverage: string;
  coverImageUrl: string;
  startsAt: string;
  endsAt: string;
  maxEntries: string;
  accountActive: boolean;
  minTenureDaysEnabled: boolean;
  minTenureDays: string;
  minWaveRechargesEnabled: boolean;
  minWaveRecharges: string;
  minFuelPurchasesEnabled: boolean;
  minFuelPurchases: string;
  minReferralsEnabled: boolean;
  minReferrals: string;
  prizes: CampaignFormPrize[];
};
