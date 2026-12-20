import { Link } from 'react-router-dom';
import { Alert, Anchor, Group, Text } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';

import { ApiError } from '@/shared/api/http';

import { getTeTreasury } from '../api';
import { treasuryBanner } from '../te-treasury';

export const TE_TREASURY_QUERY_KEY = ['te-treasury'] as const;

const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404;

/**
 * État du fonds TotalEnergies, relu toutes les 60 s.
 * Une 404 (backend pas encore déployé) arrête la relecture.
 */
export function useTeTreasuryQuery() {
  return useQuery({
    queryKey: TE_TREASURY_QUERY_KEY,
    queryFn: getTeTreasury,
    refetchInterval: (query) => (isNotFound(query.state.error) ? false : 60_000),
    retry: (count, error) => !isNotFound(error) && count < 1,
  });
}

/**
 * Bandeau global : visible seulement quand le fonds est bas ou illisible.
 * Aucun bandeau d'erreur si la requête échoue.
 */
export function TeTreasuryBanner({ showSettingsLink = false }: { showSettingsLink?: boolean }) {
  const query = useTeTreasuryQuery();
  const banner = query.isError ? null : treasuryBanner(query.data?.treasury);
  if (!banner) return null;

  return (
    <Alert
      role="alert"
      color={banner.tone === 'error' ? 'red' : 'orange'}
      variant="light"
      icon={<IconAlertTriangle size={18} />}
      mb="lg"
    >
      <Group justify="space-between" align="flex-start" gap="xs">
        <Text size="sm" fw={500} style={{ flex: 1, minWidth: 0 }}>
          {banner.message}
        </Text>
        <Group gap="md" wrap="nowrap">
          {banner.readLabel ? (
            <Text size="xs" c="dimmed" className="tabular">
              {banner.readLabel}
            </Text>
          ) : null}
          {showSettingsLink ? (
            <Anchor component={Link} to="/settings/mobility?tab=treasury" size="xs" fw={600}>
              Voir le fonds
            </Anchor>
          ) : null}
        </Group>
      </Group>
    </Alert>
  );
}
