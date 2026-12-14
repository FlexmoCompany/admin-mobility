import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  Center,
  Grid,
  Group,
  Loader,
  Progress,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { AreaChart, DonutChart } from '@mantine/charts';
import { IconAlertTriangle, IconChevronRight, IconReload, IconSearch } from '@tabler/icons-react';

import { getCockpitCashbackTotals } from '@/features/mobility-config/api';
import { formatDateTime, formatNumber, formatXof } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { SectionCard } from '@/shared/ui/section-card';
import { TableCard } from '@/shared/ui/table-card';

import { getCockpitSummary, listCockpitSignals } from '../api/cockpit-api';
import { ANALYTICS_WINDOW_DAYS, getCockpitAnalytics } from '../api/cockpit-analytics';
import type {
  CockpitAction,
  CockpitSignalKind,
  CockpitSignalTone,
  ListCockpitSignalsParams,
} from '../types';

/**
 * Les valeurs proposees sont celles que le backend sait traiter : seul
 * `allocation` produit des signaux aujourd'hui, les autres types sont
 * declares dans le contrat mais renvoient une liste vide.
 */
const TONE_OPTIONS = [
  { value: 'critical', label: 'Critique' },
  { value: 'high', label: 'Élevée' },
  { value: 'medium', label: 'Moyenne' },
  { value: 'low', label: 'Faible' },
  { value: 'healthy', label: 'Saine' },
];

const KIND_OPTIONS = [{ value: 'allocation', label: 'Allocation' }];

const PRODUCT_COLORS = ['brand.5', 'success.5', 'warning.6', 'slate.6', 'brand.2'];

const badgeToneBySignal: Record<CockpitSignalTone, Tone> = {
  critical: 'error',
  high: 'warning',
  medium: 'warning',
  low: 'info',
  healthy: 'success',
};

/** Le reste de l'interface est en francais : les badges le sont aussi, et
 *  « allocation » tronque en « allo... » ne veut plus rien dire. */
const labelByTone: Record<CockpitSignalTone, string> = {
  critical: 'Critique',
  high: 'Élevée',
  medium: 'Moyenne',
  low: 'Faible',
  healthy: 'Saine',
};

const labelByKind: Record<CockpitSignalKind, string> = {
  allocation: 'Allocation',
  'fuel-card': 'Carte',
  driver: 'Conducteur',
  'fuel-purchase': 'Achat',
  recharge: 'Recharge',
  sync: 'Synchro',
};

const DEFAULT_ACTIONS: CockpitAction[] = [
  {
    id: 'cards-balances',
    label: 'Cartes & soldes',
    description: 'Suivre les allocations et rechargements carburant.',
    tone: 'high',
    navigateTo: '/cards-balances',
  },
  {
    id: 'drivers',
    label: 'Conducteurs',
    description: 'Vérifier la création des cartes TotalEnergies.',
    tone: 'medium',
    navigateTo: '/drivers',
  },
  {
    id: 'fuel',
    label: 'Achats carburant',
    description: 'Lister les achats en attente ou incomplets.',
    tone: 'low',
    navigateTo: '/fuel',
  },
  {
    id: 'fuel-finance',
    label: 'Finance carburant',
    description: 'Flux financiers FlexMo vs TotalEnergies.',
    tone: 'medium',
    navigateTo: '/fuel-finance',
  },
  {
    id: 'incidents',
    label: 'Incidents',
    description: 'Anomalies et support opérationnel.',
    tone: 'critical',
    navigateTo: '/incidents',
  },
];

export function CockpitPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [tone, setTone] = useState<CockpitSignalTone | ''>('');
  const [kind, setKind] = useState<CockpitSignalKind | ''>('');

  const queryParams: ListCockpitSignalsParams = useMemo(
    () => ({
      page,
      limit: 10,
      search,
      tone,
      kind,
    }),
    [kind, page, search, tone]
  );

  const signalsQuery = useQuery({
    queryKey: ['cockpit', 'signals', queryParams],
    queryFn: async () => {
      const response = await listCockpitSignals(queryParams);
      if (!response.success) {
        throw new Error('Chargement des signaux cockpit impossible.');
      }
      return response;
    },
  });

  const summaryQuery = useQuery({
    queryKey: ['cockpit', 'summary'],
    queryFn: getCockpitSummary,
  });

  const analyticsQuery = useQuery({
    queryKey: ['cockpit', 'analytics', ANALYTICS_WINDOW_DAYS],
    queryFn: () => getCockpitAnalytics(),
  });

  const cashbackQuery = useQuery({
    queryKey: ['cockpit', 'cashback-totals'],
    queryFn: getCockpitCashbackTotals,
  });

  const signals = signalsQuery.data?.data?.items ?? [];
  const summary = summaryQuery.data;
  const analytics = analyticsQuery.data;
  const cashback = cashbackQuery.data;

  const windowTotals = useMemo(() => {
    const series = analytics?.series ?? [];
    const liters = series.reduce((sum, point) => sum + point.liters, 0);
    const amount = series.reduce((sum, point) => sum + point.amount, 0);
    const transactions = series.reduce((sum, point) => sum + point.transactions, 0);

    return { liters, amount, transactions };
  }, [analytics]);

  const maxStationLiters = analytics?.stations[0]?.liters ?? 0;

  const actions: CockpitAction[] = DEFAULT_ACTIONS.map((action) => {
    if (action.id === 'cards-balances') {
      return { ...action, count: summary?.pendingAllocations };
    }
    if (action.id === 'drivers') {
      return {
        ...action,
        count: (summary?.failedAllocations ?? 0) + (summary?.queuedAllocations ?? 0),
      };
    }
    if (action.id === 'fuel') {
      return { ...action, count: summary?.pendingPurchases };
    }
    if (action.id === 'incidents') {
      return {
        ...action,
        count: (summary?.balanceDiffCount ?? 0) + (summary?.failedAllocations ?? 0),
      };
    }
    return action;
  });

  const refresh = () => {
    void summaryQuery.refetch();
    void analyticsQuery.refetch();
    void signalsQuery.refetch();
  };

  const signalsData = signalsQuery.data?.data;

  return (
    <Stack gap="lg">
      <PageHeader
        title="Cockpit opérations"
        context="Côte d'Ivoire · XOF"
        actions={
          <Button variant="default" leftSection={<IconReload size={16} />} onClick={refresh}>
            Actualiser
          </Button>
        }
      />

      {summaryQuery.isError || signalsQuery.isError ? (
        <Alert color="red" icon={<IconAlertTriangle size={18} />} title="Indicateurs cockpit indisponibles">
          {(summaryQuery.error ?? signalsQuery.error) instanceof Error
            ? (summaryQuery.error ?? signalsQuery.error)?.message
            : 'Les services tiers et finance sont injoignables.'}
        </Alert>
      ) : null}

      <KpiGrid>
        <KpiCard
          label="Conducteurs actifs"
          value={formatNumber(summary?.activeDrivers)}
          hint={`${formatNumber(summary?.activeCards)} cartes actives`}
        />
        <KpiCard
          label="Volume du jour"
          value={`${formatNumber(summary?.totalLitersToday, 1)} L`}
          hint={`${formatNumber(windowTotals.liters)} L sur ${ANALYTICS_WINDOW_DAYS} jours`}
        />
        <KpiCard
          label="Allocations en attente"
          value={formatNumber(summary?.pendingAllocations)}
          tone={(summary?.failedAllocations ?? 0) > 0 ? 'warning' : 'neutral'}
          hint={`${formatNumber(summary?.queuedAllocations)} en file, ${formatNumber(
            summary?.failedAllocations
          )} en échec`}
        />
        <KpiCard
          label="Écarts de solde"
          value={formatNumber(summary?.balanceDiffCount)}
          tone={(summary?.balanceDiffCount ?? 0) > 0 ? 'error' : 'neutral'}
          hint={
            summary?.activeCards
              ? `sur ${formatNumber(summary.activeCards)} cartes actives`
              : undefined
          }
        />
      </KpiGrid>

      <Stack gap="xs">
        <Group gap="xs">
          <Title order={4}>FlexMo × TotalEnergies</Title>
          <StatusBadge tone={cashbackQuery.isError ? 'warning' : 'success'}>
            {cashbackQuery.isError ? 'Indisponible' : 'Grand livre'}
          </StatusBadge>
        </Group>
        <KpiGrid cols={3}>
          <KpiCard
            label="Reçu Total"
            value={formatXof(cashback?.totalReceivedFromPartner)}
            hint={
              cashback?.liters
                ? `${formatNumber(cashback.liters, 1)} L cumulés`
                : 'Somme des achats du grand livre'
            }
          />
          <KpiCard
            label="Différentiel FlexMo"
            value={formatXof(cashback?.flexmoSubsidy)}
            tone="info"
            hint="Négatif = FlexMo finance"
          />
          <KpiCard
            label="Cashback versé aux chauffeurs"
            value={formatXof(cashback?.driverBonusPaid)}
            tone="success"
            hint="Cumul des bonus"
          />
        </KpiGrid>
      </Stack>

      {analytics?.truncated ? (
        <Alert color="yellow" icon={<IconAlertTriangle size={16} />}>
          La période compte {formatNumber(analytics.totalPurchases)} achats : les graphiques ne
          portent que sur les plus récents.
        </Alert>
      ) : null}

      <Grid gutter="md">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <SectionCard
            h="100%"
            title="Volume carburant"
            description={`${ANALYTICS_WINDOW_DAYS} derniers jours · ${formatNumber(
              windowTotals.transactions
            )} achats · ${formatXof(windowTotals.amount)}`}
          >
            {analyticsQuery.isLoading ? (
              <Center h={260}>
                <Loader size="sm" />
              </Center>
            ) : windowTotals.transactions === 0 ? (
              <Center h={260}>
                <Text c="dimmed">Aucun achat sur la période.</Text>
              </Center>
            ) : (
              <AreaChart
                h={260}
                data={analytics?.series ?? []}
                dataKey="label"
                withGradient
                withDots={false}
                curveType="monotone"
                tickLine="x"
                gridAxis="y"
                valueFormatter={(value) => `${formatNumber(value, 1)} L`}
                series={[{ name: 'liters', label: 'Litres', color: 'brand.5' }]}
              />
            )}
          </SectionCard>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <SectionCard h="100%" title="Raccourcis d'exécution" description="Accès direct aux files de traitement">
            <Stack gap="xs">
              {actions.map((action) => (
                <Card
                  key={action.id}
                  component={Link}
                  to={action.navigateTo ?? '/cockpit'}
                  className="fm-link-card"
                  padding="sm"
                  radius="sm"
                  bg="var(--fm-surface-subtle)"
                >
                  <Group justify="space-between" wrap="nowrap" gap="sm">
                    <div style={{ minWidth: 0 }}>
                      <Text size="sm" fw={600}>
                        {action.label}
                      </Text>
                      <Text size="sm" c="dimmed" lineClamp={1}>
                        {action.description}
                      </Text>
                    </div>
                    <Group gap="xs" wrap="nowrap">
                      {action.count !== undefined ? (
                        <Text fw={700} className="tabular">
                          {formatNumber(action.count)}
                        </Text>
                      ) : null}
                      <IconChevronRight size={16} color="var(--fm-icon)" />
                    </Group>
                  </Group>
                </Card>
              ))}
            </Stack>
          </SectionCard>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <SectionCard h="100%" title="Stations les plus servies" description={`Volume sur ${ANALYTICS_WINDOW_DAYS} jours`}>
            {(analytics?.stations.length ?? 0) === 0 ? (
              <Text c="dimmed">Aucun achat sur la période.</Text>
            ) : (
              <Stack gap="md">
                {(analytics?.stations ?? []).map((station) => (
                  <Stack key={station.name} gap={6}>
                    <Group justify="space-between" gap="xs" wrap="nowrap">
                      <Text size="sm" lineClamp={1}>
                        {station.name}
                      </Text>
                      <Text size="sm" fw={600} className="tabular" style={{ whiteSpace: 'nowrap' }}>
                        {formatNumber(station.liters, 1)} L
                      </Text>
                    </Group>
                    <Progress
                      value={maxStationLiters > 0 ? (station.liters / maxStationLiters) * 100 : 0}
                      color="brand.5"
                      radius="xl"
                      size="sm"
                      aria-label={`${station.transactions} achat(s)`}
                    />
                  </Stack>
                ))}
              </Stack>
            )}
          </SectionCard>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 6, lg: 4 }}>
          <SectionCard h="100%" title="Allocations" description="Cycle de vie des rechargements de carte">
            {(analytics?.allocations.length ?? 0) === 0 ? (
              <Center h={200}>
                <Text c="dimmed">Aucune allocation.</Text>
              </Center>
            ) : (
              <Stack gap="sm" align="center">
                <DonutChart
                  h={180}
                  thickness={22}
                  paddingAngle={2}
                  withLabelsLine={false}
                  data={analytics?.allocations ?? []}
                  tooltipDataSource="segment"
                  chartLabel={formatNumber(
                    (analytics?.allocations ?? []).reduce((sum, slice) => sum + slice.value, 0)
                  )}
                />
                <Legend
                  items={(analytics?.allocations ?? []).map((slice) => ({
                    name: slice.name,
                    color: slice.color,
                    value: formatNumber(slice.value),
                  }))}
                />
              </Stack>
            )}
          </SectionCard>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 6, lg: 4 }}>
          <SectionCard h="100%" title="Produits" description="Répartition du volume">
            {(analytics?.products.length ?? 0) === 0 ? (
              <Center h={200}>
                <Text c="dimmed">Aucun achat sur la période.</Text>
              </Center>
            ) : (
              <Stack gap="sm" align="center">
                <DonutChart
                  h={180}
                  thickness={22}
                  paddingAngle={2}
                  withLabelsLine={false}
                  tooltipDataSource="segment"
                  data={(analytics?.products ?? []).map((product, index) => ({
                    name: product.name,
                    value: product.liters,
                    color: PRODUCT_COLORS[index % PRODUCT_COLORS.length],
                  }))}
                />
                <Legend
                  items={(analytics?.products ?? []).map((product, index) => ({
                    name: product.name,
                    color: PRODUCT_COLORS[index % PRODUCT_COLORS.length],
                    value: `${formatNumber(product.liters, 1)} L`,
                  }))}
                />
              </Stack>
            )}
          </SectionCard>
        </Grid.Col>
      </Grid>

      <TableCard
        title="Signaux à traiter"
        description="Anomalies d'allocation et actions en attente"
        minWidth={900}
        loading={signalsQuery.isLoading}
        empty={signals.length === 0}
        emptyMessage="Aucun signal à traiter."
        pagination={{
          page,
          limit: 10,
          total: signalsData?.total ?? signals.length,
          totalPages: signalsData?.totalPages ?? 1,
          noun: 'signaux',
          onChange: setPage,
        }}
        toolbar={
          <>
            <TextInput
              placeholder="Filtrer un signal..."
              aria-label="Rechercher dans les signaux"
              leftSection={<IconSearch size={16} />}
              w={260}
              value={search}
              onChange={(event) => {
                setSearch(event.currentTarget.value);
                setPage(1);
              }}
            />
            <Select
              placeholder="Toutes les criticités"
              aria-label="Criticité"
              data={TONE_OPTIONS}
              value={tone || null}
              clearable
              w={200}
              onChange={(value) => {
                setTone((value as CockpitSignalTone | null) ?? '');
                setPage(1);
              }}
            />
            <Select
              placeholder="Tous les types"
              aria-label="Type de signal"
              data={KIND_OPTIONS}
              value={kind || null}
              clearable
              w={180}
              onChange={(value) => {
                setKind((value as CockpitSignalKind | null) ?? '');
                setPage(1);
              }}
            />
          </>
        }
      >
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Signal métier</Table.Th>
              <Table.Th>Type</Table.Th>
              <Table.Th>Responsable</Table.Th>
              <Table.Th ta="right">Impact</Table.Th>
              <Table.Th>Criticité</Table.Th>
              <Table.Th ta="right">Action</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {signals.map((signal) => (
              <Table.Tr key={signal.id}>
                <Table.Td maw={420}>
                  <Text fw={600}>{signal.title}</Text>
                  <Text size="sm" c="dimmed">
                    {signal.subtitle} · {formatDateTime(signal.updatedAt)}
                  </Text>
                  <Tooltip label={signal.signal} multiline maw={420}>
                    <Text size="xs" c="dimmed" lineClamp={1}>
                      {signal.signal}
                    </Text>
                  </Tooltip>
                </Table.Td>
                <Table.Td>{labelByKind[signal.kind] ?? signal.kind}</Table.Td>
                <Table.Td>{signal.owner}</Table.Td>
                <Table.Td ta="right" fw={600} style={{ whiteSpace: 'nowrap' }}>
                  {signal.amountLabel.includes('FCFA')
                    ? formatXof(Number(signal.amountLabel.replace(/[^\d,.-]/g, '').replace(',', '.')) || 0)
                    : signal.amountLabel}
                </Table.Td>
                <Table.Td>
                  <StatusBadge tone={badgeToneBySignal[signal.tone]}>
                    {labelByTone[signal.tone] ?? signal.tone}
                  </StatusBadge>
                </Table.Td>
                <Table.Td ta="right">
                  {signal.retryable ? (
                    <Button component={Link} to={signal.navigateTo ?? '/cards-balances'} size="xs">
                      Relancer
                    </Button>
                  ) : signal.navigateTo ? (
                    <Button component={Link} to={signal.navigateTo} size="xs" variant="default">
                      Ouvrir la fiche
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

function Legend({ items }: { items: { name: string; color: string; value: string }[] }) {
  return (
    <Stack gap={4} w="100%">
      {items.map((item) => (
        <Group key={item.name} justify="space-between" gap="xs" wrap="nowrap">
          <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
            <span
              aria-hidden
              style={{
                width: 10,
                height: 10,
                borderRadius: 3,
                flexShrink: 0,
                background: `var(--mantine-color-${item.color.replace('.', '-')})`,
              }}
            />
            <Text size="sm" c="dimmed" lineClamp={1}>
              {item.name}
            </Text>
          </Group>
          <Text size="sm" fw={600} className="tabular">
            {item.value}
          </Text>
        </Group>
      ))}
    </Stack>
  );
}
