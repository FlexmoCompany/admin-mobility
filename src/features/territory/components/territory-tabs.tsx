import { useQuery } from '@tanstack/react-query';
import { Tabs } from '@mantine/core';
import { useNavigate } from 'react-router-dom';

import { flattenCommunes, flattenStands, flattenVilles, flattenZones, getTerritory } from '../api';

/** Compteurs des quatre niveaux du référentiel. */
export function useTerritoryCounts() {
  const { data } = useQuery({ queryKey: ['territory'], queryFn: getTerritory });

  return data
    ? {
        villes: flattenVilles(data).length,
        communes: flattenCommunes(data).length,
        zones: flattenZones(data).length,
        stands: flattenStands(data).length,
      }
    : null;
}

const LEVELS = [
  { key: 'villes', label: 'Villes' },
  { key: 'communes', label: 'Communes' },
  { key: 'zones', label: 'Zones' },
  { key: 'stands', label: 'Stands' },
] as const;

export function TerritoryTabs({ current }: { current: string }) {
  const navigate = useNavigate();
  const counts = useTerritoryCounts();

  return (
    <Tabs value={current.toLowerCase()} onChange={(value) => value && navigate(`/settings/territory/${value}`)}>
      <Tabs.List px="md" pt="xs">
        {LEVELS.map((level) => (
          <Tabs.Tab key={level.key} value={level.key}>
            {level.label}
            {counts ? ` (${counts[level.key]})` : ''}
          </Tabs.Tab>
        ))}
      </Tabs.List>
    </Tabs>
  );
}
