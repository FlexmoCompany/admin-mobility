import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Badge,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';

import { parseFrDate, toIsoDay } from '@/shared/lib/date-input';
import { IconAlertTriangle, IconSearch } from '@tabler/icons-react';

import { formatDateTime, formatNumber, formatXof } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { InfoList, SectionCard } from '@/shared/ui/section-card';
import { TableCard } from '@/shared/ui/table-card';

import { getFuelFinanceOverview, listFuelFinanceFlows } from '../api/fuel-finance-api';
import type {
  FuelFinanceFlowKind,
  FuelFinanceFlowRecord,
  FuelFinanceFlowStatus,
  ListFuelFinanceFlowsParams,
} from '../types';

const toneByStatus: Record<FuelFinanceFlowStatus, Tone> = {
  pending: 'warning',
  processing: 'info',
  completed: 'success',
  failed: 'error',
  cancelled: 'neutral',
};

const badgeColorByKind: Record<FuelFinanceFlowKind, string> = {
  'card-purchase': 'blue',
  discount: 'gray',
  cashback: 'teal',
};

const labelByKind: Record<FuelFinanceFlowKind, string> = {
  'card-purchase': 'Débit carte',
  discount: 'Remise partenaire',
  cashback: 'Cashback conducteur',
};

const kindOptions = (Object.keys(labelByKind) as FuelFinanceFlowKind[]).map((value) => ({
  value,
  label: labelByKind[value],
}));

const statusOptions: Array<{ value: FuelFinanceFlowStatus; label: string }> = [
  { value: 'pending', label: 'En attente' },
  { value: 'processing', label: 'En cours' },
  { value: 'completed', label: 'Terminé' },
  { value: 'failed', label: 'Échec' },
  { value: 'cancelled', label: 'Annulé' },
];

const labelByStatus = Object.fromEntries(
  statusOptions.map((option) => [option.value, option.label])
) as Record<FuelFinanceFlowStatus, string>;

export function FuelFinancePage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<FuelFinanceFlowStatus | ''>('');
  const [kind, setKind] = useState<FuelFinanceFlowKind | ''>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const queryParams: ListFuelFinanceFlowsParams = useMemo(
    () => ({
      page,
      limit: 10,
      search,
      status,
      kind,
      startDate,
      endDate,
    }),
    [endDate, kind, page, search, startDate, status]
  );

  const overviewQuery = useQuery({
    queryKey: ['fuel-finance', 'overview', startDate, endDate],
    queryFn: () => getFuelFinanceOverview({ startDate, endDate }),
  });

  const flowsQuery = useQuery({
    queryKey: ['fuel-finance', 'flows', queryParams],
    queryFn: () => listFuelFinanceFlows(queryParams),
  });

  const overview = overviewQuery.data;
  const flows = flowsQuery.data?.data?.items ?? [];
  const pagination = flowsQuery.data?.data;
  const revenueNet = overview?.flexmoRevenueNet;

  return (
    <Stack gap="lg">
      <PageHeader title="Finance carburant" context="Finance" />

      {overviewQuery.isError || flowsQuery.isError ? (
        <Alert
          color="red"
          icon={<IconAlertTriangle size={18} />}
          title="Données finance carburant indisponibles"
        >
          {(overviewQuery.error ?? flowsQuery.error) instanceof Error
            ? (overviewQuery.error ?? flowsQuery.error)?.message
            : 'Le service tiers est injoignable.'}
        </Alert>
      ) : null}

      <KpiGrid>
        <KpiCard
          label="Montant total acheté"
          value={formatXof(overview?.totalAmount)}
          hint={`${formatNumber(overview?.totalTransactions ?? 0)} transactions`}
        />
        <KpiCard
          label="Revenu net FlexMo"
          value={formatXof(revenueNet)}
          tone={!revenueNet ? 'neutral' : revenueNet > 0 ? 'success' : 'error'}
          hint={
            <Tooltip label="Remise partenaire acquise, diminuée du cashback reversé aux conducteurs.">
              <span>Remise - cashback</span>
            </Tooltip>
          }
        />
        <KpiCard
          label="Volume distribué"
          value={overview ? `${formatNumber(overview.volumeLiters, 2)} L` : '—'}
        />
        <KpiCard
          label="Achats en attente / en échec"
          value={
            <>
              {formatNumber(overview?.pendingCount)}
              {' / '}
              <Text span inherit c={overview?.failedCount ? 'var(--fm-error-text)' : undefined}>
                {formatNumber(overview?.failedCount)}
              </Text>
            </>
          }
        />
      </KpiGrid>

      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
        <SectionCard title="Détail marge & cashback">
          <InfoList
            rows={[
              { label: 'Remise partenaire acquise', value: formatXof(overview?.discountGranted) },
              { label: 'Cashback conducteurs', value: formatXof(overview?.cashbackAccrued) },
              {
                label: 'Marge moyenne par litre',
                value: overview ? `${formatNumber(overview.averageMarginPerLiter, 2)} F` : '—',
              },
            ]}
          />
        </SectionCard>
        <SectionCard
          title="Lecture des flux réels"
          description="Total ne finance pas les 20 F/L ; le palier est un flux à part."
        >
          <InfoList
            rows={[
              { label: '1 · Cashback', value: 'Charge FlexMo 20 F/L — toujours due au chauffeur.' },
              { label: '2 · Reçu', value: 'Palier Total — rétrocession partenaire, flux séparé.' },
              { label: '3 · Marge', value: 'Reçu − cashback = résultat FlexMo (vert si +, rouge si −).' },
            ]}
          />
        </SectionCard>
      </SimpleGrid>

      <TableCard
        title="Mouvements financiers carburant"
        minWidth={960}
        loading={flowsQuery.isLoading}
        empty={flows.length === 0 && !flowsQuery.isError}
        emptyMessage="Aucun achat carburant sur la période sélectionnée."
        pagination={{
          page,
          limit: pagination?.limit ?? 10,
          total: pagination?.total ?? 0,
          totalPages: pagination?.totalPages ?? 1,
          noun: 'mouvements',
          onChange: setPage,
        }}
        toolbar={
          <>
            <TextInput
              placeholder="Rechercher par station ou référence..."
              aria-label="Rechercher"
              leftSection={<IconSearch size={16} />}
              value={search}
              w={280}
              onChange={(event) => {
                setSearch(event.currentTarget.value);
                setPage(1);
              }}
            />
            <Select
              placeholder="Statut"
              aria-label="Statut"
              clearable
              data={statusOptions}
              value={status || null}
              w={170}
              onChange={(value) => {
                setStatus((value as FuelFinanceFlowStatus) ?? '');
                setPage(1);
              }}
            />
            <Select
              placeholder="Type de mouvement"
              aria-label="Type de mouvement"
              clearable
              data={kindOptions}
              value={kind || null}
              w={200}
              onChange={(value) => {
                setKind((value as FuelFinanceFlowKind) ?? '');
                setPage(1);
              }}
            />
            <DateInput
              valueFormat="DD/MM/YYYY"
              dateParser={parseFrDate}
              clearable
              w={160}
              aria-label="Du"
              placeholder="Du"
              value={startDate || null}
              maxDate={endDate || undefined}
              onChange={(value) => {
                setStartDate(toIsoDay(value));
                setPage(1);
              }}
            />
            <DateInput
              valueFormat="DD/MM/YYYY"
              dateParser={parseFrDate}
              clearable
              w={160}
              aria-label="Au"
              placeholder="Au"
              value={endDate || null}
              minDate={startDate || undefined}
              onChange={(value) => {
                setEndDate(toIsoDay(value));
                setPage(1);
              }}
            />
          </>
        }
      >
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Date</Table.Th>
              <Table.Th>Référence</Table.Th>
              <Table.Th>Type</Table.Th>
              <Table.Th>Conducteur</Table.Th>
              <Table.Th>Station</Table.Th>
              <Table.Th ta="right">Volume</Table.Th>
              <Table.Th ta="right">Montant</Table.Th>
              <Table.Th>Statut</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {flows.map((flow: FuelFinanceFlowRecord) => (
              <Table.Tr key={flow.id}>
                <Table.Td>{formatDateTime(flow.occurredAt)}</Table.Td>
                <Table.Td>
                  <Tooltip label={flow.externalRef ?? flow.note}>
                    <Text size="sm" fw={500}>
                      {flow.reference}
                    </Text>
                  </Tooltip>
                </Table.Td>
                <Table.Td>
                  <Badge color={badgeColorByKind[flow.kind]} variant="light">
                    {labelByKind[flow.kind]}
                  </Badge>
                </Table.Td>
                <Table.Td>{flow.counterparty}</Table.Td>
                <Table.Td>{flow.station ?? '—'}</Table.Td>
                <Table.Td ta="right">{flow.liters ? `${formatNumber(flow.liters, 2)} L` : '—'}</Table.Td>
                <Table.Td ta="right">{formatXof(flow.amount)}</Table.Td>
                <Table.Td>
                  <StatusBadge tone={toneByStatus[flow.status] ?? 'neutral'}>
                    {labelByStatus[flow.status] ?? flow.status}
                  </StatusBadge>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </TableCard>
    </Stack>
  );
}
