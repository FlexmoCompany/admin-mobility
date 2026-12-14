import { useEffect, useState } from 'react';
import { Button, Image, Stack, Table, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';

import { formatNumber } from '@/shared/lib/format';
import { StatusBadge } from '@/shared/ui/badges';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { TableCard } from '@/shared/ui/table-card';

import type { CampaignGrant } from '../types';
import { GRANT_STATUS_LABEL } from '../labels';
import { listGrants, patchGrant } from '../api';

export function FulfillmentPage() {
  const [grants, setGrants] = useState<CampaignGrant[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = async () => {
    try {
      setGrants(await listGrants());
    } catch {
      setGrants([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const markDelivered = async (grant: CampaignGrant) => {
    try {
      const next = await patchGrant(grant.id, 'delivered');
      setGrants((prev) => prev.map((g) => (g.id === next.id ? next : g)));
      notifications.show({
        color: 'green',
        title: 'Livré',
        message: `${grant.driverName} — ${grant.prizeLabel}`,
      });
    } catch (e) {
      notifications.show({
        color: 'red',
        title: 'Erreur',
        message: e instanceof Error ? e.message : 'Échec',
      });
    }
  };

  const kpi = (value: number) => (loading ? '—' : formatNumber(value));
  const pendingCount = grants.filter((g) => g.status === 'pending').length;
  const deliveredCount = grants.filter((g) => g.status === 'delivered').length;

  return (
    <Stack gap="lg">
      <PageHeader title="Livraison des lots" superadmin back={{ to: '/campaigns', label: 'Campagnes' }} />

      <KpiGrid cols={3}>
        <KpiCard label="À livrer" value={kpi(pendingCount)} tone={pendingCount > 0 ? 'warning' : 'neutral'} />
        <KpiCard label="Livrés" value={kpi(deliveredCount)} tone="success" />
        <KpiCard label="Lots attribués" value={kpi(grants.length)} />
      </KpiGrid>

      <TableCard
        title="Lots à remettre après publication des gagnants"
        loading={loading}
        empty={grants.length === 0}
        emptyMessage="Aucun lot à livrer."
      >
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Image</Table.Th>
              <Table.Th>Campagne</Table.Th>
              <Table.Th>Chauffeur</Table.Th>
              <Table.Th>Lot</Table.Th>
              <Table.Th>Statut</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {grants.map((g) => (
              <Table.Tr key={g.id}>
                <Table.Td>
                  {g.imageUrl ? (
                    <Image src={g.imageUrl} alt={g.prizeLabel} w={48} h={48} radius="sm" fit="cover" />
                  ) : (
                    <Text size="xs" c="dimmed">
                      —
                    </Text>
                  )}
                </Table.Td>
                <Table.Td>{g.campaignTitle}</Table.Td>
                <Table.Td>{g.driverName}</Table.Td>
                <Table.Td>{g.prizeLabel}</Table.Td>
                <Table.Td>
                  <StatusBadge tone={g.status === 'delivered' ? 'success' : 'warning'}>
                    {GRANT_STATUS_LABEL[g.status]}
                  </StatusBadge>
                </Table.Td>
                <Table.Td ta="right">
                  {g.status === 'pending' ? (
                    <Button size="xs" onClick={() => void markDelivered(g)}>
                      Marquer livré
                    </Button>
                  ) : null}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </TableCard>
    </Stack>
  );
}
