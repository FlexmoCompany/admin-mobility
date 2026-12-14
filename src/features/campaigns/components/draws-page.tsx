import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Stack, Table, Text } from '@mantine/core';

import { formatDateTime } from '@/shared/lib/format';
import { StatusBadge } from '@/shared/ui/badges';
import { PageHeader } from '@/shared/ui/page-header';
import { TableCard } from '@/shared/ui/table-card';

import type { Campaign } from '../types';
import { getCampaign, listCampaigns } from '../api';

export function DrawsPage() {
  const [rows, setRows] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const items = await listCampaigns();
        const drawn = items.filter((c) => c.status === 'drawn' || c.winnersPublished);
        const detailed = await Promise.all(drawn.map((c) => getCampaign(c.id)));
        setRows(detailed);
      } catch {
        setRows([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <Stack gap="lg">
      <PageHeader title="Résultats" superadmin back={{ to: '/campaigns', label: 'Campagnes' }} />

      <TableCard
        title="Campagnes avec podium déjà désigné"
        loading={loading}
        empty={rows.length === 0}
        emptyMessage="Aucun tirage pour le moment."
      >
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Campagne</Table.Th>
              <Table.Th>Tirage</Table.Th>
              <Table.Th>Gagnants</Table.Th>
              <Table.Th>Publication</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((c) => {
              const winners = c.participants?.filter((p) => p.isWinner) ?? [];
              return (
                <Table.Tr key={c.id}>
                  <Table.Td>
                    <Text component={Link} to={`/campaigns/${c.id}`} size="sm" c="var(--fm-brand-text)" fw={600}>
                      {c.title}
                    </Text>
                  </Table.Td>
                  <Table.Td className="tabular">{formatDateTime(c.drawnAt)}</Table.Td>
                  <Table.Td>{winners.length ? winners.map((w) => w.driverName).join(', ') : '—'}</Table.Td>
                  <Table.Td>
                    <StatusBadge tone={c.winnersPublished ? 'success' : 'warning'}>
                      {c.winnersPublished ? 'Publiés' : 'Non publiés'}
                    </StatusBadge>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </TableCard>
    </Stack>
  );
}
