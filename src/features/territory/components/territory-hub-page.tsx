import { SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { Building2, Landmark, MapPin, Store } from 'lucide-react';

import { SettingsCard } from '@/features/settings/components/settings-card';

import { TerritoryBreadcrumbs } from './territory-breadcrumbs';

const CARDS = [
  {
    to: '/settings/territory/villes',
    title: 'Villes',
    description: 'Créer et renommer les villes du réseau.',
    icon: Landmark,
    color: 'indigo',
  },
  {
    to: '/settings/territory/communes',
    title: 'Communes',
    description: 'Rattacher chaque commune à une ville.',
    icon: Building2,
    color: 'cyan',
  },
  {
    to: '/settings/territory/zones',
    title: 'Zones',
    description: 'Zones d’affectation des agents, dans une commune.',
    icon: MapPin,
    color: 'teal',
  },
  {
    to: '/settings/territory/stands',
    title: 'Stands',
    description: 'Points de caisse collecteur / mixte, dans une zone.',
    icon: Store,
    color: 'orange',
  },
] as const;

export function TerritoryHubPage() {
  return (
    <Stack gap="xl">
      <div>
        <TerritoryBreadcrumbs />
        <Title order={2}>Territoire</Title>
        <Text c="dimmed" size="sm" maw={560}>
          Un écran par modèle. Les agents sont rattachés à une zone ; les collecteurs et mixtes ont en
          plus un stand.
        </Text>
      </div>

      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        {CARDS.map((card) => (
          <SettingsCard key={card.to} {...card} />
        ))}
      </SimpleGrid>
    </Stack>
  );
}
