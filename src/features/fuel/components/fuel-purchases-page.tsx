import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Anchor, Button, Grid, Select, Stack, Table, Text, TextInput, UnstyledButton } from '@mantine/core';
import { DateInput } from '@mantine/dates';

import { parseFrDate, toIsoDay } from '@/shared/lib/date-input';
import { IconSearch } from '@tabler/icons-react';

import { formatDateTime, formatNumber, formatSignedXof, formatXof } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { InfoList, SectionCard } from '@/shared/ui/section-card';
import { TableCard } from '@/shared/ui/table-card';

import { getFuelPurchaseStatistics, listFuelPurchases } from '../api/fuel-api';
import type { FuelPurchaseRecord, FuelPurchaseStatus, ListFuelPurchasesParams } from '../types';
import { FuelLedgerCard } from './fuel-ledger-card';

const STATUS: Record<FuelPurchaseStatus, { label: string; tone: Tone }> = {
  pending: { label: 'En attente', tone: 'warning' },
  processing: { label: 'En cours', tone: 'info' },
  completed: { label: 'Validé', tone: 'success' },
  failed: { label: 'Échec', tone: 'error' },
  cancelled: { label: 'Annulé', tone: 'neutral' },
};

const STATUS_OPTIONS = Object.entries(STATUS).map(([value, { label }]) => ({ value, label }));

const gapColor = (value?: number | null) =>
  value == null || value === 0 ? undefined : value > 0 ? 'var(--fm-success-text)' : 'var(--fm-warning-text)';

export function FuelPurchasesPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [station, setStation] = useState('');
  const [status, setStatus] = useState<'' | FuelPurchaseStatus>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const queryParams: ListFuelPurchasesParams = useMemo(
    () => ({
      page,
      limit: 10,
      search,
      station,
      status,
      startDate,
      endDate,
    }),
    [endDate, page, search, startDate, station, status]
  );

  const purchasesQuery = useQuery({
    queryKey: ['fuel', 'purchases', queryParams],
    queryFn: async () => {
      const response = await listFuelPurchases(queryParams);
      if (!response.success) {
        throw new Error('Chargement des achats carburant impossible.');
      }
      return response;
    },
  });

  const statsQuery = useQuery({
    queryKey: ['fuel', 'statistics', { search, station, status, startDate, endDate }],
    queryFn: async () => {
      const response = await getFuelPurchaseStatistics({ search, station, status, startDate, endDate });
      if (!response.success) {
        throw new Error('Chargement des statistiques carburant impossible.');
      }
      return response.data;
    },
  });

  const purchases = purchasesQuery.data?.data ?? [];
  const pagination = purchasesQuery.data?.pagination;
  const stats = statsQuery.data;

  // Le panneau montre la ligne choisie, sinon la première de la page.
  const selected = purchases.find((purchase) => purchase.id === selectedId) ?? purchases[0];

  const resetPage = (apply: () => void) => {
    apply();
    setPage(1);
  };

  return (
    <Stack gap="lg">
      <PageHeader title="Carburant — Achats TotalEnergies" context="Suivi des pleins" />

      <KpiGrid>
        <KpiCard
          label="Reçu Total"
          value={formatXof(stats?.totalReceivedFromPartner)}
          hint={stats ? `${formatNumber(stats.totalLiters, 1)} L` : undefined}
        />
        <KpiCard label="Cashback conducteur" value={formatXof(stats?.totalCashback)} tone="info" />
        <KpiCard
          label="Écart FlexMo"
          value={formatSignedXof(stats?.flexmoSubsidy)}
          tone={(stats?.flexmoSubsidy ?? 0) < 0 ? 'warning' : 'success'}
          hint="Négatif = FlexMo finance"
        />
        <KpiCard
          label="Transactions"
          value={formatNumber(stats?.totalTransactions)}
          hint={stats ? `${formatNumber(stats.successRate, 1)} % de succès · ${formatNumber(stats.pendingCount)} en attente` : undefined}
        />
      </KpiGrid>

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <TableCard
            minWidth={600}
            loading={purchasesQuery.isLoading}
            empty={purchases.length === 0}
            emptyMessage="Aucun achat carburant trouvé."
            error={purchasesQuery.isError ? 'Chargement des achats carburant impossible.' : null}
            pagination={
              pagination
                ? {
                    page: pagination.page,
                    limit: pagination.limit,
                    total: pagination.total,
                    totalPages: pagination.totalPages,
                    noun: 'achats',
                    onChange: setPage,
                  }
                : undefined
            }
            toolbar={
              <>
                <TextInput
                  aria-label="Rechercher un achat"
                  placeholder="Station ou référence..."
                  leftSection={<IconSearch size={16} />}
                  w={220}
                  value={search}
                  onChange={(event) => {
                    const { value } = event.currentTarget;
                    resetPage(() => setSearch(value));
                  }}
                />
                <TextInput
                  aria-label="Filtrer par station"
                  placeholder="Station"
                  w={180}
                  value={station}
                  onChange={(event) => {
                    const { value } = event.currentTarget;
                    resetPage(() => setStation(value));
                  }}
                />
                <Select
                  aria-label="Filtrer par statut"
                  placeholder="Tous les statuts"
                  data={STATUS_OPTIONS}
                  value={status || null}
                  clearable
                  w={170}
                  onChange={(value) => resetPage(() => setStatus((value as FuelPurchaseStatus | null) ?? ''))}
                />
                <DateInput
                  valueFormat="DD/MM/YYYY"
                  dateParser={parseFrDate}
                  clearable
                  w={160}
                  aria-label="Date de début"
                  placeholder="Début"
                  value={startDate || null}
                  maxDate={endDate || undefined}
                  onChange={(value) => resetPage(() => setStartDate(toIsoDay(value)))}
                />
                <DateInput
                  valueFormat="DD/MM/YYYY"
                  dateParser={parseFrDate}
                  clearable
                  w={160}
                  aria-label="Date de fin"
                  placeholder="Fin"
                  value={endDate || null}
                  minDate={startDate || undefined}
                  onChange={(value) => resetPage(() => setEndDate(toIsoDay(value)))}
                />
              </>
            }
          >
            <Table horizontalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Ticket / Date</Table.Th>
                  <Table.Th>Station et conducteur</Table.Th>
                  <Table.Th ta="right">Montant</Table.Th>
                  <Table.Th ta="right" visibleFrom="xl">Reçu Total</Table.Th>
                  <Table.Th ta="right">Écart FlexMo</Table.Th>
                  <Table.Th>Statut</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {purchases.map((purchase) => {
                  const st = STATUS[purchase.status ?? 'pending'];
                  return (
                    <Table.Tr
                      key={purchase.id}
                      className={`fm-row-clickable${selected?.id === purchase.id ? ' fm-row-selected' : ''}`}
                      onClick={() => setSelectedId(purchase.id)}
                    >
                      <Table.Td>
                        <UnstyledButton
                          fz="sm"
                          fw={600}
                          aria-pressed={selected?.id === purchase.id}
                          onClick={() => setSelectedId(purchase.id)}
                        >
                          {purchase.reference || purchase.id.slice(-8)}
                        </UnstyledButton>
                        <Text size="xs" c="dimmed">
                          {formatDateTime(purchase.date)}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text fw={500} size="md">
                          {purchase.station || '—'}
                        </Text>
                        <Text size="sm" c="dimmed">
                          {purchase.driver?.name || '—'}
                        </Text>
                      </Table.Td>
                      <Table.Td ta="right">
                        <Text fw={600} size="md">
                          {formatXof(purchase.totalAmount)}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {formatNumber(purchase.volume ?? purchase.liters ?? 0, 1)} L
                        </Text>
                      </Table.Td>
                      <Table.Td ta="right" visibleFrom="xl">
                        {formatXof(purchase.totalReceivedAmount)}
                      </Table.Td>
                      <Table.Td ta="right" fw={500} c={gapColor(purchase.flexmoSubsidyAmount)}>
                        {formatSignedXof(purchase.flexmoSubsidyAmount)}
                      </Table.Td>
                      <Table.Td>
                        <StatusBadge tone={st.tone}>{st.label}</StatusBadge>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </TableCard>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          {selected ? <PurchasePanel purchase={selected} /> : null}
        </Grid.Col>
      </Grid>
    </Stack>
  );
}

function PurchasePanel({ purchase }: { purchase: FuelPurchaseRecord }) {
  const st = STATUS[purchase.status ?? 'pending'];
  const liters = purchase.volume ?? purchase.liters ?? 0;

  return (
    <Stack gap="md">
      <SectionCard
        title={`Achat ${purchase.reference || purchase.id.slice(-8)}`}
        description={[purchase.station, purchase.product, `${formatNumber(liters, 1)} L`].filter(Boolean).join(' · ')}
        action={<StatusBadge tone={st.tone}>{st.label}</StatusBadge>}
      >
        <div className="fm-well">
          <InfoList
            rows={[
              { label: 'Montant à la pompe', value: formatXof(purchase.totalAmount) },
              { label: 'Reçu Total', value: formatXof(purchase.totalReceivedAmount) },
              {
                label: 'Cashback chauffeur',
                value: formatXof(purchase.driverBonusAmount ?? purchase.driverCashback),
              },
              {
                label: 'Écart FlexMo',
                value: (
                  <Text span inherit fw={600} c={gapColor(purchase.flexmoSubsidyAmount)}>
                    {formatSignedXof(purchase.flexmoSubsidyAmount)}
                  </Text>
                ),
              },
              ...(purchase.source ? [{ label: 'Source', value: purchase.source }] : []),
              ...(purchase.driver?._id
                ? [
                    {
                      label: 'Conducteur',
                      value: (
                        <Anchor component={Link} to={`/drivers/${purchase.driver._id}`} size="sm">
                          {purchase.driver.name || '—'}
                        </Anchor>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        </div>
        <Button component={Link} to={`/fuel/${purchase.id}`} variant="default" fullWidth mt="md">
          Voir le détail complet
        </Button>
      </SectionCard>
      <FuelLedgerCard purchaseId={purchase.id} />
    </Stack>
  );
}
