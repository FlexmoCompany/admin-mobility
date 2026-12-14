import { SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { MapPinned, Settings2 } from 'lucide-react';

import { useAuthStore } from '@/features/auth/auth-store';

import { SettingsCard } from './settings-card';

export function SettingsHubPage() {
  const role = useAuthStore((s) => s.operator?.role);
  const isSuperadmin = role === 'superadmin';

  return (
    <Stack gap="xl">
      <div>
        <Title order={2}>Paramètres</Title>
        <Text c="dimmed" size="sm" maw={560}>
          Référentiels et réglages qui font tourner le métier. Les opérations du quotidien restent dans
          Finance et Opérations.
        </Text>
      </div>

      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        <SettingsCard
          to="/settings/territory"
          title="Territoire"
          description="Villes, communes, zones et stands — structure géographique des agents."
          icon={MapPinned}
          color="teal"
        />
        {isSuperadmin ? (
          <SettingsCard
            to="/settings/mobility"
            title="Config Mobility"
            description="Cashback au litre, paliers, parrainage et bonus de bienvenue."
            icon={Settings2}
            color="violet"
          />
        ) : null}
      </SimpleGrid>
    </Stack>
  );
}
