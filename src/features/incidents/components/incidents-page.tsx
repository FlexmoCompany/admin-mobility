import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ActionIcon,
  Alert,
  Badge,
  Checkbox,
  Group,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { IconAlertTriangle, IconEye, IconReload, IconSearch } from '@tabler/icons-react';

import { formatDateTime, formatNumber } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { TableCard } from '@/shared/ui/table-card';

import { getIncidentStats, listIncidents } from '../api/incidents-api';
import type {
  IncidentCategory,
  IncidentRecord,
  IncidentSeverity,
  IncidentStatus,
  ListIncidentsParams,
} from '../types';

/**
 * Seuls les statuts reellement alimentes par le cycle de vie des allocations
 * sont proposes: `mitigated` et `closed` n'ont pas d'equivalent backend.
 */
const statusOptions = [
  { value: 'open', label: 'Ouverts (échec ou en file)' },
  { value: 'investigating', label: 'En cours de traitement' },
  { value: 'resolved', label: 'Résolus' },
];

const toneBySeverity: Record<IncidentSeverity, Tone> = {
  critical: 'error',
  high: 'warning',
  medium: 'warning',
  low: 'info',
};

const labelBySeverity: Record<IncidentSeverity, string> = {
  critical: 'Critique',
  high: 'Élevée',
  medium: 'Moyenne',
  low: 'Faible',
};

const toneByStatus: Record<IncidentStatus, Tone> = {
  open: 'error',
  investigating: 'info',
  mitigated: 'info',
  resolved: 'success',
  closed: 'neutral',
};

const labelByStatus: Record<IncidentStatus, string> = {
  open: 'Ouvert',
  investigating: 'En cours',
  mitigated: 'Atténué',
  resolved: 'Résolu',
  closed: 'Clos',
};

const labelByCategory: Record<IncidentCategory, string> = {
  'fuel-card-creation': 'Création de carte',
  'fuel-allocation': 'Allocation carburant',
  'balance-diff': 'Écart de solde',
  'fuel-purchase': 'Achat carburant',
  sync: 'Synchronisation',
  support: 'Support',
  other: 'Autre',
};

/** Les tags reprennent le statut brut de l'allocation : traduit à l'affichage. */
const labelByTag: Record<string, string> = {
  failed: 'Échec',
  queued: 'En file',
  processing: 'En cours',
  success: 'Réussie',
  allocation: 'Allocation',
};

export function IncidentsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<IncidentStatus | ''>('');
  const [onlyRetryable, setOnlyRetryable] = useState(false);

  const queryParams: ListIncidentsParams = useMemo(
    () => ({
      page,
      limit: 10,
      search,
      status,
      retryable: onlyRetryable,
    }),
    [onlyRetryable, page, search, status]
  );

  const statsQuery = useQuery({
    queryKey: ['incidents', 'stats'],
    queryFn: async () => {
      const response = await getIncidentStats();
      if (!response.success) {
        throw new Error('Chargement des statistiques incidents impossible.');
      }
      return response.data;
    },
  });

  const incidentsQuery = useQuery({
    queryKey: ['incidents', 'list', queryParams],
    queryFn: async () => {
      const response = await listIncidents(queryParams);
      if (!response.success) {
        throw new Error('Chargement des incidents impossible.');
      }
      return response;
    },
  });

  const stats = statsQuery.data;
  const incidents = incidentsQuery.data?.data?.items ?? [];

  const hasError = statsQuery.isError || incidentsQuery.isError;
  const pagination = incidentsQuery.data?.data;

  return (
    <Stack gap="lg">
      <PageHeader title="Incidents" />

      <Text c="dimmed" size="sm">
        Suivi des allocations de carte carburant : échecs, files d’attente et relances.
      </Text>

      {hasError ? (
        <Alert
          color="red"
          icon={<IconAlertTriangle size={18} />}
          title="Chargement des incidents impossible"
        >
          {(incidentsQuery.error ?? statsQuery.error) instanceof Error
            ? (incidentsQuery.error ?? statsQuery.error)?.message
            : 'Le service tiers est injoignable.'}
        </Alert>
      ) : null}

      <KpiGrid>
        <KpiCard label="Ouverts" value={formatNumber(stats?.open)} tone="warning" />
        <KpiCard label="En cours de traitement" value={formatNumber(stats?.investigating)} tone="info" />
        <KpiCard label="Critiques" value={formatNumber(stats?.critical)} tone="error" />
        <KpiCard label="Relançables" value={formatNumber(stats?.retryable)} />
      </KpiGrid>

      <TableCard
        title="Liste des incidents"
        toolbar={
          <>
            <TextInput
              placeholder="Rechercher par référence, conducteur, erreur…"
              leftSection={<IconSearch size={16} />}
              value={search}
              onChange={(event) => {
                setSearch(event.currentTarget.value);
                setPage(1);
              }}
              w={320}
            />
            <Select
              placeholder="Statut"
              clearable
              data={statusOptions}
              value={status || null}
              onChange={(value) => {
                setStatus((value as IncidentStatus) ?? '');
                setPage(1);
              }}
              w={240}
            />
            <Checkbox
              label="Relançables uniquement"
              checked={onlyRetryable}
              onChange={(event) => {
                setOnlyRetryable(event.currentTarget.checked);
                setPage(1);
              }}
            />
          </>
        }
        actions={
          <Tooltip label="Rafraîchir les incidents">
            <ActionIcon
              variant="default"
              size="lg"
              aria-label="Rafraîchir les incidents"
              onClick={() => {
                statsQuery.refetch();
                incidentsQuery.refetch();
              }}
            >
              <IconReload size={16} />
            </ActionIcon>
          </Tooltip>
        }
        minWidth={820}
        loading={incidentsQuery.isLoading}
        empty={!incidentsQuery.isError && incidents.length === 0}
        emptyMessage="Aucun incident trouvé pour ces filtres."
        pagination={
          pagination
            ? {
                page,
                totalPages: pagination.totalPages,
                total: pagination.total,
                limit: pagination.limit,
                noun: 'incidents',
                onChange: setPage,
              }
            : undefined
        }
      >
        <Table horizontalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Sévérité · statut</Table.Th>
              <Table.Th>Incident</Table.Th>
              <Table.Th>Concerné</Table.Th>
              <Table.Th ta="right">Tentatives</Table.Th>
              <Table.Th>Date</Table.Th>
              <Table.Th>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {incidents.map((incident: IncidentRecord) => (
              <Table.Tr key={incident.id}>
                <Table.Td>
                  <Stack gap={4} align="flex-start">
                    <StatusBadge tone={toneBySeverity[incident.severity]}>
                      {labelBySeverity[incident.severity]}
                    </StatusBadge>
                    <StatusBadge tone={toneByStatus[incident.status]}>
                      {labelByStatus[incident.status]}
                    </StatusBadge>
                  </Stack>
                </Table.Td>
                <Table.Td>
                  <Stack gap={2}>
                    <Text size="sm" fw={600}>
                      {incident.title}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {labelByCategory[incident.category]} · {incident.summary}
                    </Text>
                    {incident.lastError && incident.lastError !== incident.summary ? (
                      <Text size="xs" c="var(--fm-error-text)" lineClamp={2} title={incident.lastError}>
                        {incident.lastError}
                      </Text>
                    ) : null}
                    <Group gap={4}>
                      {incident.tags.slice(0, 3).map((tag) => (
                        <Badge key={tag} size="sm" variant="outline" color="gray">
                          {labelByTag[tag] ?? tag}
                        </Badge>
                      ))}
                    </Group>
                  </Stack>
                </Table.Td>
                <Table.Td>
                  {incident.driverId ? (
                    <Text component={Link} to={`/drivers/${incident.driverId}`} size="sm" c="var(--fm-brand-text)" fw={600}>
                      {incident.owner ?? 'Conducteur'}
                    </Text>
                  ) : (
                    incident.owner ?? '—'
                  )}
                </Table.Td>
                <Table.Td ta="right">{formatNumber(incident.attempts ?? 0)}</Table.Td>
                <Table.Td className="tabular">{formatDateTime(incident.occurredAt)}</Table.Td>
                <Table.Td>
                  <Group gap={4} wrap="nowrap">
                    {incident.navigateTo ? (
                      <Tooltip label="Voir le détail">
                        <ActionIcon
                          component={Link}
                          to={incident.navigateTo}
                          variant="subtle"
                          aria-label="Voir le détail"
                        >
                          <IconEye size={16} />
                        </ActionIcon>
                      </Tooltip>
                    ) : null}
                    {incident.retryable ? (
                      <Tooltip label="Relancer (vue détaillée des allocations)">
                        <ActionIcon
                          component={Link}
                          to={incident.navigateTo ?? '/cards-balances'}
                          variant="subtle"
                          aria-label="Relancer"
                        >
                          <IconReload size={16} />
                        </ActionIcon>
                      </Tooltip>
                    ) : null}
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </TableCard>
    </Stack>
  );
}
