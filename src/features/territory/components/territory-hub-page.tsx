import { SimpleGrid, Stack, Text } from '@mantine/core';
import { Building2, Landmark, MapPin, Store } from 'lucide-react';

import { SettingsCard } from '@/features/settings/components/settings-card';
import { PageHeader } from '@/shared/ui/page-header';

import { useTerritoryCounts } from './territory-tabs';

const CARDS = [
  {
    key: 'villes',
    title: 'Villes',
    description: 'Créer et renommer les villes du réseau.',
    icon: Landmark,
  },
  {
    key: 'communes',
    title: 'Communes',
    description: 'Rattacher chaque commune à une ville.',
    icon: Building2,
  },
  {
    key: 'zones',
    title: 'Zones',
    description: 'Zones d’affectation des agents, dans une commune.',
    icon: MapPin,
  },
  {
    key: 'stands',
    title: 'Stands',
    description: 'Points de caisse collecteur ou mixte, dans une zone.',
    icon: Store,
  },
] as const;

export function TerritoryHubPage() {
  const counts = useTerritoryCounts();

  return (
    <Stack gap="lg">
      <PageHeader title="Territoire" back={{ to: '/settings', label: 'Paramètres' }} />
      <Text c="dimmed" maw={640}>
        Hiérarchie ville, commune, zone, stand. Les agents sont rattachés à une zone ; les collecteurs
        et mixtes ont en plus un stand.
      </Text>

      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        {CARDS.map(({ key, ...card }) => (
          <SettingsCard
            key={key}
            to={`/settings/territory/${key}`}
            meta={counts ? `${counts[key]} au total` : undefined}
            {...card}
          />
        ))}
      </SimpleGrid>
    </Stack>
  );
}
