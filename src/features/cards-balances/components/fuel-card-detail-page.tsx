import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActionIcon,
  Anchor,
  Button,
  Card,
  Grid,
  Group,
  Stack,
  Table,
  Text,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconBolt, IconRefresh, IconPower } from '@tabler/icons-react';

import { formatDateTime, formatNumber, formatSignedXof, formatXof } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { InfoList, SectionCard } from '@/shared/ui/section-card';
import { TableCard } from '@/shared/ui/table-card';

import { AllocationModal } from './allocation-modal';
import {
  allocateFuelCard,
  getFuelCardById,
  listFuelCardAllocations,
  retryFuelCardAllocation,
  updateFuelCardStatus,
} from '../api/fuel-cards-api';
import type { AllocateFuelCardPayload, FuelCardAllocationRecord, FuelCardRecord } from '../types';

const SYNC: Record<string, { label: string; tone: Tone }> = {
  success: { label: 'Synchro OK', tone: 'success' },
  failed: { label: 'Synchro échouée', tone: 'error' },
  stale: { label: 'Synchro ancienne', tone: 'warning' },
  pending: { label: 'Synchro en attente', tone: 'neutral' },
};

const PURCHASE_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'En attente', tone: 'warning' },
  processing: { label: 'En cours', tone: 'info' },
  completed: { label: 'Validé', tone: 'success' },
  failed: { label: 'Échec', tone: 'error' },
  cancelled: { label: 'Annulé', tone: 'neutral' },
};

const ALLOCATION_STATUS: Record<FuelCardAllocationRecord['status'], { label: string; tone: Tone }> = {
  queued: { label: 'Programmée', tone: 'warning' },
  processing: { label: 'En cours', tone: 'info' },
  success: { label: 'Allouée', tone: 'success' },
  failed: { label: 'Échouée', tone: 'error' },
};

const BACK = { to: '/cards-balances', label: 'Cartes et soldes' };

export function FuelCardDetailPage() {
  const queryClient = useQueryClient();
  const {accountId = ''} = useParams();
  const [purchasesPage, setPurchasesPage] = useState(1);
  const [allocationsPage, setAllocationsPage] = useState(1);
  const [allocationOpen, setAllocationOpen] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['fuel-cards', accountId, 'detail', purchasesPage],
    queryFn: async () => {
      const response = await getFuelCardById(accountId, {page: purchasesPage, limit: 10});
      if (!response.success || !response.data) {
        throw new Error('Chargement du détail de la carte impossible.');
      }
      return response.data;
    },
    enabled: Boolean(accountId),
    retry: false,
  });

  const allocationsQuery = useQuery({
    queryKey: ['fuel-cards', accountId, 'allocations', allocationsPage],
    queryFn: async () => {
      const response = await listFuelCardAllocations(accountId, {page: allocationsPage, limit: 10});
      if (!response.success) {
        throw new Error('Chargement des allocations impossible.');
      }
      return response.data;
    },
    enabled: Boolean(accountId),
    retry: false,
  });

  const refreshAll = () => {
    void Promise.all([
      queryClient.invalidateQueries({queryKey: ['fuel-cards']}),
      queryClient.invalidateQueries({queryKey: ['drivers']}),
    ]);
  };

  const statusMutation = useMutation({
    mutationFn: async (card: FuelCardRecord) => {
      const response = await updateFuelCardStatus(card._id, {isActive: !card.isActive});
      if (!response.success) {
        throw new Error(response.message || 'Mise à jour du statut impossible.');
      }
      return response;
    },
    onSuccess: () => {
      notifications.show({
        color: 'green',
        title: 'Statut mis à jour',
        message: 'Le statut de la carte a été modifié.',
      });
      refreshAll();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Statut impossible',
        message: error instanceof Error ? error.message : 'La mise à jour a échoué.',
      });
    },
  });

  const allocationMutation = useMutation({
    mutationFn: async (payload: AllocateFuelCardPayload) => {
      const response = await allocateFuelCard(accountId, payload);
      if (!response.success) {
        throw new Error(response.message || "Allocation de solde impossible.");
      }
      return response;
    },
    onSuccess: (response) => {
      notifications.show({
        color: response.data?.allocation?.status === 'failed' ? 'yellow' : 'green',
        title:
          response.data?.allocation?.status === 'failed'
            ? 'Allocation à relancer'
            : 'Solde alloué',
        message: response.message || "L'allocation a été créée.",
      });
      setAllocationOpen(false);
      refreshAll();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Allocation impossible',
        message: error instanceof Error ? error.message : "L'allocation a échoué.",
      });
    },
  });

  const retryMutation = useMutation({
    mutationFn: async (allocation: FuelCardAllocationRecord) => {
      const response = await retryFuelCardAllocation(allocation._id);
      if (!response.success) {
        throw new Error(response.message || "Relance de l'allocation impossible.");
      }
      return response;
    },
    onSuccess: () => {
      notifications.show({
        color: 'green',
        title: 'Relance envoyée',
        message: "L'allocation externe a été relancée sans re-débit interne.",
      });
      refreshAll();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Relance impossible',
        message: error instanceof Error ? error.message : 'La relance a échoué.',
      });
    },
  });

  if (detailQuery.isLoading) {
    return (
      <Stack gap="lg">
        <PageHeader title="Carte carburant" back={BACK} />
        <Text c="dimmed">Chargement de la carte...</Text>
      </Stack>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <Stack gap="lg">
        <PageHeader title="Carte carburant" back={BACK} />
        <Card>
          <Text c="red">Impossible de charger le détail de cette carte.</Text>
          <Anchor component={Link} to="/cards-balances" size="sm" mt="sm">
            Retour à la liste
          </Anchor>
        </Card>
      </Stack>
    );
  }

  const card = detailQuery.data.fuelCard;
  const statistics = detailQuery.data.statistics;
  const purchases = detailQuery.data.purchases ?? [];
  const purchasesPagination = detailQuery.data.pagination;
  const allocations = allocationsQuery.data?.allocations ?? [];
  const allocationsPagination = allocationsQuery.data?.pagination;
  const driverLabel = [card.driver?.firstName, card.driver?.lastName].filter(Boolean).join(' ');

  const sync = SYNC[card.partnerSyncStatus || 'pending'] ?? SYNC.pending;

  return (
    <Stack gap="lg">
      <PageHeader
        title={card.driver?.phoneNumber ? `Carte carburant - ${card.driver.phoneNumber}` : 'Carte carburant'}
        back={BACK}
        status={
          <Group gap="xs" wrap="nowrap">
            <StatusBadge tone={card.isActive ? 'success' : 'neutral'}>{card.isActive ? 'Active' : 'Inactive'}</StatusBadge>
            <StatusBadge tone={sync.tone} visibleFrom="md">{sync.label}</StatusBadge>
          </Group>
        }
        actions={
          <>
            <Tooltip label={card.isActive ? 'Désactiver la carte' : 'Activer la carte'}>
              <Button
                variant="default"
                leftSection={<IconPower size={16} />}
                loading={statusMutation.isPending}
                onClick={() => statusMutation.mutate(card)}
              >
                {card.isActive ? 'Désactiver' : 'Activer'}
              </Button>
            </Tooltip>
            <Tooltip label="Allouer du solde sur cette carte">
              <Button leftSection={<IconBolt size={16} />} onClick={() => setAllocationOpen(true)}>
                Allocation
              </Button>
            </Tooltip>
          </>
        }
      />

      <KpiGrid cols={3}>
        <KpiCard label="Total dépensé" value={formatXof(statistics.totalSpent)} />
        <KpiCard label="Litres consommés" value={`${formatNumber(statistics.totalLiters, 2)} L`} />
        <KpiCard label="Achats ce mois" value={formatXof(statistics.currentMonthSpent)} />
      </KpiGrid>

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Stack gap="lg">
            <TableCard
              title="Achats carburant"
              minWidth={640}
              empty={purchases.length === 0}
              emptyMessage="Aucun achat lié à cette carte."
              pagination={
                purchasesPagination
                  ? {
                      page: purchasesPage,
                      limit: purchasesPagination.limit ?? 10,
                      total: purchasesPagination.total ?? 0,
                      totalPages: purchasesPagination.totalPages || 1,
                      noun: 'achats',
                      onChange: setPurchasesPage,
                    }
                  : undefined
              }
            >
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Date</Table.Th>
                    <Table.Th>Station</Table.Th>
                    <Table.Th>Produit</Table.Th>
                    <Table.Th ta="right">Litres</Table.Th>
                    <Table.Th ta="right">Montant</Table.Th>
                    <Table.Th>Statut</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {purchases.map((purchase) => {
                    const status = purchase.status ? PURCHASE_STATUS[purchase.status] : undefined;
                    return (
                      <Table.Tr key={purchase._id}>
                        <Table.Td>{formatDateTime(purchase.createdAt)}</Table.Td>
                        <Table.Td>{purchase.station || '—'}</Table.Td>
                        <Table.Td>{purchase.product || '—'}</Table.Td>
                        <Table.Td ta="right">{formatNumber(purchase.liters ?? 0, 2)}</Table.Td>
                        <Table.Td ta="right">{formatXof(purchase.totalAmount)}</Table.Td>
                        <Table.Td>
                          {purchase.status ? (
                            <StatusBadge tone={status?.tone ?? 'neutral'}>{status?.label ?? purchase.status}</StatusBadge>
                          ) : (
                            '—'
                          )}
                        </Table.Td>
                      </Table.Tr>
                    );
                  })}
                </Table.Tbody>
              </Table>
            </TableCard>

            <TableCard
              title="Allocations"
              minWidth={860}
              loading={allocationsQuery.isLoading}
              error={allocationsQuery.isError ? 'Chargement des allocations impossible.' : null}
              empty={allocations.length === 0}
              emptyMessage="Aucune allocation trouvée pour cette carte."
              pagination={
                allocationsPagination
                  ? {
                      page: allocationsPage,
                      limit: allocationsPagination.limit ?? 10,
                      total: allocationsPagination.total ?? 0,
                      totalPages: allocationsPagination.totalPages || 1,
                      noun: 'allocations',
                      onChange: setAllocationsPage,
                    }
                  : undefined
              }
            >
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Date</Table.Th>
                    <Table.Th ta="right">Montant</Table.Th>
                    <Table.Th>Statut</Table.Th>
                    <Table.Th ta="right">Tentatives</Table.Th>
                    <Table.Th>Dernière erreur</Table.Th>
                    <Table.Th>Identifiant de transfert</Table.Th>
                    <Table.Th>Actions</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {allocations.map((allocation) => (
                    <Table.Tr key={allocation._id}>
                      <Table.Td>{formatDateTime(allocation.createdAt)}</Table.Td>
                      <Table.Td ta="right">{formatXof(allocation.amount)}</Table.Td>
                      <Table.Td>
                        <StatusBadge tone={ALLOCATION_STATUS[allocation.status]?.tone ?? 'neutral'}>
                          {ALLOCATION_STATUS[allocation.status]?.label ?? allocation.status}
                        </StatusBadge>
                      </Table.Td>
                      <Table.Td ta="right">{formatNumber(allocation.attempts)}</Table.Td>
                      <Table.Td>{allocation.lastError || '—'}</Table.Td>
                      <Table.Td>{allocation.transferId}</Table.Td>
                      <Table.Td>
                        {allocation.status === 'failed' ? (
                          <Tooltip label="Relance uniquement l’allocation externe TotalEnergies, sans re-débit interne">
                            <ActionIcon
                              variant="subtle"
                              aria-label="Relancer l’allocation"
                              loading={retryMutation.isPending}
                              onClick={() => retryMutation.mutate(allocation)}
                            >
                              <IconRefresh size={16} />
                            </ActionIcon>
                          </Tooltip>
                        ) : (
                          '—'
                        )}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </TableCard>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack gap="lg">
            <SectionCard title="Résumé carte">
              <InfoList
                rows={[
                  {
                    label: 'Numéro de carte',
                    value: (
                      <Text span inherit fw={700} ff="monospace">
                        {card.driver?.phoneNumber || '—'}
                      </Text>
                    ),
                  },
                  { label: 'Compte', value: card._id },
                  { label: 'Environnement', value: card.env === 'production' ? 'Production' : 'Sandbox' },
                  { label: 'Solde FlexMo', value: formatXof(card.balance) },
                  { label: 'Solde partenaire', value: formatXof(card.partnerBalance) },
                  { label: 'Écart', value: formatSignedXof(card.partnerBalanceDiff) },
                  { label: 'Dernière synchro', value: formatDateTime(card.partnerBalanceUpdatedAt) },
                  { label: 'État de synchro', value: sync.label },
                ]}
              />
            </SectionCard>

            <SectionCard title="Conducteur et partenaire">
              <InfoList
                rows={[
                  {
                    label: 'Conducteur',
                    value: card.driver?._id ? (
                      <Anchor component={Link} to={`/drivers/${card.driver._id}`} inherit>
                        {driverLabel || card.driver.reference || '—'}
                      </Anchor>
                    ) : (
                      driverLabel || card.driver?.reference || '—'
                    ),
                  },
                  { label: 'Référence', value: card.driver?.reference || '—' },
                  { label: 'Téléphone', value: card.driver?.phoneNumber || '—' },
                  { label: 'Email', value: card.driver?.email || '—' },
                  { label: 'Partenaire', value: card.company?.companyInfos?.name || card.company?.reference || '—' },
                ]}
              />
            </SectionCard>
          </Stack>
        </Grid.Col>
      </Grid>

      <AllocationModal
        opened={allocationOpen}
        onClose={() => setAllocationOpen(false)}
        loading={allocationMutation.isPending}
        env={card.env}
        driverLabel={driverLabel}
        onSubmit={async (payload) => {
          await allocationMutation.mutateAsync(payload);
        }}
      />
    </Stack>
  );
}
