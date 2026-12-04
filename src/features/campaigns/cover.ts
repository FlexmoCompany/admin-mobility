import type { Campaign } from './types';

/** Fallback local (public/) si aucun upload files-service. */
export const DEFAULT_CAMPAIGN_COVER = '/campaign-cover.jpg';

export function campaignCoverSrc(campaign: Pick<Campaign, 'coverImageUrl'> | null | undefined) {
  const url = campaign?.coverImageUrl?.trim();
  return url || DEFAULT_CAMPAIGN_COVER;
}
