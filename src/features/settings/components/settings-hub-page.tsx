import { SimpleGrid, Stack, Text } from '@mantine/core';
import { BellRing, MapPinned, Settings2 } from 'lucide-react';

import { useAuthStore } from '@/features/auth/auth-store';
import { useTerritoryCounts } from '@/features/territory/components/territory-tabs';
import { SuperadminBadge } from '@/shared/ui/badges';
import { PageHeader } from '@/shared/ui/page-header';

import { SettingsCard } from './settings-card';

export function SettingsHubPage() {
  const role = useAuthStore((s) => s.operator?.role);
  const isSuperadmin = role === 'superadmin';
  const counts = useTerritoryCounts();

  return (
    <Stack gap="lg">
      <PageHeader title="Paramètres et référentiels" context="Système" />
      <Text c="dimmed" maw={640}>
        Référentiels et réglages qui font tourner le métier. Les opérations du quotidien restent dans
        Finance et Opérations.
      </Text>

      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        <SettingsCard
          to="/settings/territory"
          title="Référentiel Territoire"
          description="Hiérarchie ville, commune, zone, stand. Alimente le rattachement des agents."
          icon={MapPinned}
          meta={
            counts
              ? `${counts.villes} villes · ${counts.communes} communes · ${counts.zones} zones · ${counts.stands} stands`
              : undefined
          }
        />
        {isSuperadmin ? (
          <>
            <SettingsCard
              to="/settings/mobility"
              title="Config Mobility Pay"
              description="Cashback au litre, paliers, parrainage, bonus de bienvenue et commissions agents."
              icon={Settings2}
              badge={<SuperadminBadge label="Superadmin" />}
            />
            <SettingsCard
              to="/settings/reminders"
              title="Rappels chauffeurs"
              description="Rappel d’achat de carburant, messages d’ouverture et de fermeture : jours, heures et textes."
              icon={BellRing}
              badge={<SuperadminBadge label="Superadmin" />}
            />
          </>
        ) : null}
      </SimpleGrid>
    </Stack>
  );
}
