import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActionIcon,
  Anchor,
  Badge,
  Button,
  Group,
  Menu,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconDots, IconEye, IconPower, IconSearch } from '@tabler/icons-react';

import { formatDateTime, formatNumber, formatXof } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { TableCard } from '@/shared/ui/table-card';

import { AllocationModal } from './allocation-modal';
import { allocateFuelCard, getFuelCardsStats, listFuelCards, updateFuelCardStatus } from '../api/fuel-cards-api';
import type { AllocateFuelCardPayload, FuelCardRecord, ListFuelCardsParams } from '../types';

const SYNC: Record<string, { label: string; tone: Tone }> = {
  success: { label: 'Synchro OK', tone: 'success' },
  failed: { label: 'Synchro échouée', tone: 'error' },
  stale: { label: 'Synchro ancienne', tone: 'warning' },
  pending: { label: 'Synchro en attente', tone: 'neutral' },
};

export function FuelCardsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [status, setStatus] = useState<'' | 'active' | 'inactive'>('');
  const [env, setEnv] = useState<'' | 'sandbox' | 'production'>('');
  const [companyRef, setCompanyRef] = useState('');
  const [selectedCard, setSelectedCard] = useState<FuelCardRecord | null>(null);

  const queryParams: ListFuelCardsParams = useMemo(
    () => ({
      page,
      limit: 10,
      searchTerm,
      status,
      env,
      companyRef,
    }),
    [companyRef, env, page, searchTerm, status]
  );

  const cardsQuery = useQuery({
    queryKey: ['fuel-cards', queryParams],
    queryFn: async () => {
      const response = await listFuelCards(queryParams);
      if (!response.success) {
        throw new Error('Chargement des cartes carburant impossible.');
      }
      return response.data;
    },
  });

  const statsQuery = useQuery({
    queryKey: ['fuel-cards', 'stats', {searchTerm, status, env, companyRef}],
    queryFn: async () => {
      const response = await getFuelCardsStats({searchTerm, status, env, companyRef});
      if (!response.success) {
        throw new Error('Chargement des statistiques cartes impossible.');
      }
      return response.data;
    },
  });

  const refreshCards = () => {
    void Promise.all([
      queryClient.invalidateQueries({queryKey: ['fuel-cards']}),
      queryClient.invalidateQueries({queryKey: ['drivers']}),
    ]);
  };

  const allocationMutation = useMutation({
    mutationFn: async (payload: {accountId: string; values: AllocateFuelCardPayload}) => {
      const response = await allocateFuelCard(payload.accountId, payload.values);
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
        message:
          response.message ||
          "L'allocation a été créée avec succès.",
      });
      setSelectedCard(null);
      refreshCards();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Allocation impossible',
        message: error instanceof Error ? error.message : "L'allocation a échoué.",
      });
    },
  });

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
      refreshCards();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Statut impossible',
        message: error instanceof Error ? error.message : 'La mise à jour a échoué.',
      });
    },
  });

  const stats = statsQuery.data;
  const cards = cardsQuery.data?.fuelCards ?? [];
  const pagination = cardsQuery.data?.pagination;

  return (
    <Stack gap="lg">
      <PageHeader title="Cartes et soldes TotalEnergies" context="Instruments de paiement" />

      <KpiGrid>
        <KpiCard label="Cartes suivies" value={formatNumber(stats?.totalCards)} />
        <KpiCard label="Cartes actives" value={formatNumber(stats?.activeCards)} tone="success" />
        <KpiCard label="Encours total FlexMo" value={formatXof(stats?.totalBalance)} tone="info" hint="Solde cumulé disponible" />
        <KpiCard
          label="Synchros en échec ou anciennes"
          value={formatNumber(stats?.syncIssues)}
          tone={(stats?.syncIssues ?? 0) > 0 ? 'error' : 'neutral'}
        />
      </KpiGrid>

      <TableCard
        minWidth={860}
        loading={cardsQuery.isLoading}
        empty={cards.length === 0}
        emptyMessage="Aucune carte carburant trouvée."
        error={cardsQuery.isError ? 'Chargement des cartes carburant impossible.' : null}
        pagination={
          pagination
            ? {
                page: pagination.page,
                limit: 10,
                total: pagination.total,
                totalPages: pagination.totalPages,
                noun: 'cartes',
                onChange: setPage,
              }
            : undefined
        }
        toolbar={
          <>
            <TextInput
              aria-label="Rechercher une carte"
              placeholder="Conducteur ou partenaire..."
              leftSection={<IconSearch size={16} />}
              w={260}
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.currentTarget.value);
                setPage(1);
              }}
            />
            <Select
              aria-label="Filtrer par état de carte"
              placeholder="Toutes les cartes"
              data={[
                { value: 'active', label: 'Actives' },
                { value: 'inactive', label: 'Désactivées' },
              ]}
              value={status || null}
              clearable
              w={180}
              onChange={(value) => {
                setStatus((value as 'active' | 'inactive' | null) ?? '');
                setPage(1);
              }}
            />
            <Select
              aria-label="Filtrer par environnement"
              placeholder="Tous les environnements"
              data={[
                { value: 'production', label: 'Production' },
                { value: 'sandbox', label: 'Sandbox' },
              ]}
              value={env || null}
              clearable
              w={210}
              onChange={(value) => {
                setEnv((value as 'sandbox' | 'production' | null) ?? '');
                setPage(1);
              }}
            />
            <TextInput
              aria-label="Filtrer par référence partenaire"
              placeholder="Référence partenaire"
              w={200}
              value={companyRef}
              onChange={(event) => {
                setCompanyRef(event.currentTarget.value);
                setPage(1);
              }}
            />
          </>
        }
      >
        <Table horizontalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>N° de carte</Table.Th>
              <Table.Th>Titulaire</Table.Th>
              <Table.Th ta="right">Solde FlexMo</Table.Th>
              <Table.Th ta="right">Solde Total</Table.Th>
              <Table.Th>Dernier achat</Table.Th>
              <Table.Th>Statut</Table.Th>
              <Table.Th ta="right">Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {cards.map((card) => {
              const driverLabel =
                [card.driver?.firstName, card.driver?.lastName].filter(Boolean).join(' ') ||
                card.driver?.reference ||
                '—';
              const sync = SYNC[card.partnerSyncStatus || 'pending'] ?? SYNC.pending;

              return (
                <Table.Tr key={card._id}>
                  <Table.Td>
                    <Text fw={600} size="md">
                      {card.driver?.phoneNumber || '—'}
                    </Text>
                    {card.env === 'sandbox' ? (
                      <Badge color="gray" size="xs">
                        Sandbox
                      </Badge>
                    ) : null}
                  </Table.Td>
                  <Table.Td>
                    {card.driver?._id ? (
                      <Anchor component={Link} to={`/drivers/${card.driver._id}`} fw={500}>
                        {driverLabel}
                      </Anchor>
                    ) : (
                      <Text fw={500} size="md">
                        {driverLabel}
                      </Text>
                    )}
                    <Text size="sm" c="dimmed">
                      {card.company?.companyInfos?.name || card.company?.reference || '—'}
                    </Text>
                  </Table.Td>
                  <Table.Td ta="right" fw={600}>
                    {formatXof(card.balance)}
                  </Table.Td>
                  <Table.Td ta="right">
                    <Text size="sm">{formatXof(card.partnerBalance)}</Text>
                    {card.partnerBalanceDiff ? (
                      <Text size="xs" c="var(--fm-warning-text)">
                        Écart {formatXof(card.partnerBalanceDiff)}
                      </Text>
                    ) : null}
                  </Table.Td>
                  <Table.Td>
                    {card.lastPurchase?.date ? (
                      <>
                        <Text size="sm">{formatDateTime(card.lastPurchase.date)}</Text>
                        <Text size="xs" c="dimmed">
                          {formatXof(card.lastPurchase.amount)}
                        </Text>
                      </>
                    ) : (
                      '—'
                    )}
                  </Table.Td>
                  <Table.Td>
                    <Stack gap={4} align="flex-start">
                      <StatusBadge tone={card.isActive ? 'success' : 'neutral'}>
                        {card.isActive ? 'Active' : 'Désactivée'}
                      </StatusBadge>
                      <Text
                        size="xs"
                        c={sync.tone === 'error' ? 'var(--fm-error-text)' : sync.tone === 'warning' ? 'var(--fm-warning-text)' : 'dimmed'}
                        title={card.partnerSyncError ?? undefined}
                      >
                        {sync.label}
                      </Text>
                    </Stack>
                  </Table.Td>
                  <Table.Td>
                    <Group gap="xs" wrap="nowrap" justify="flex-end">
                      <Button size="xs" variant="default" onClick={() => setSelectedCard(card)}>
                        Allouer
                      </Button>
                      <Menu position="bottom-end" width={200}>
                        <Menu.Target>
                          <ActionIcon variant="subtle" color="gray" aria-label="Autres actions">
                            <IconDots size={16} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item component={Link} to={`/cards-balances/${card._id}`} leftSection={<IconEye size={15} />}>
                            Voir la carte
                          </Menu.Item>
                          <Menu.Item
                            color={card.isActive ? 'red' : 'green'}
                            leftSection={<IconPower size={15} />}
                            disabled={statusMutation.isPending}
                            onClick={() => statusMutation.mutate(card)}
                          >
                            {card.isActive ? 'Désactiver la carte' : 'Réactiver la carte'}
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </TableCard>

      <AllocationModal
        opened={Boolean(selectedCard)}
        onClose={() => setSelectedCard(null)}
        loading={allocationMutation.isPending}
        env={selectedCard?.env}
        driverLabel={
          selectedCard
            ? [selectedCard.driver?.firstName, selectedCard.driver?.lastName].filter(Boolean).join(' ')
            : undefined
        }
        onSubmit={async (values) => {
          if (!selectedCard) {
            return;
          }
          await allocationMutation.mutateAsync({accountId: selectedCard._id, values});
        }}
      />
    </Stack>
  );
}
