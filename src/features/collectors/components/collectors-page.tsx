import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Progress,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconAlertTriangle,
  IconCash,
  IconEye,
  IconMapPin,
  IconPlus,
  IconSearch,
  IconSettings,
} from '@tabler/icons-react';

import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { TableCard } from '@/shared/ui/table-card';

import { assignAgentStation, listStations, STATIONS_QUERY_KEY, type Station } from '@/features/stations/api';
import { AgentStationModal } from '@/features/stations/components/station-modals';

import {
  createCollector,
  getCollectorsSummary,
  isStandAgentRole,
  listCollectors,
  recordHandover,
  updateCollector,
  type CollectorWithTill,
  type CreateCollectorPayload,
  type UpdateCollectorPayload,
} from '../api/collectors-api';
import { CollectorFormModal, HandoverModal } from './collector-modals';
import { DEFAULT_CEILING, dateTime, money, tillColor } from './format';

export const statusBadge: Record<string, { label: string; tone: Tone }> = {
  active: { label: 'Actif', tone: 'success' },
  suspended: { label: 'Suspendu', tone: 'error' },
  inactive: { label: 'Inactif', tone: 'neutral' },
};

export const roleLabels: Record<string, string> = {
  recruiter: 'Recruteur',
  collector: 'Collecteur',
  mixte: 'Mixte',
};

export const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Action impossible.');

export function GapBadge({ gap }: { gap: number }) {
  if (gap === 0) {
    return (
      <StatusBadge tone="success">Équilibrée</StatusBadge>
    );
  }
  return (
    <Badge color="red" variant="light" leftSection={<IconAlertTriangle size={12} />} style={{ flexShrink: 0, overflow: 'visible' }}>
      Écart {gap > 0 ? '+' : '−'}
      {money(Math.abs(gap))}
    </Badge>
  );
}

function TillCell({ c }: { c: CollectorWithTill }) {
  if (!c.till) {
    return (
      <Text size="sm" c="dimmed">
        —
      </Text>
    );
  }
  const { cashOnHand, ceiling } = c.till;
  return (
    <Stack gap={4} miw={150}>
      <Group justify="space-between" gap={6}>
        <Text size="sm" fw={700}>
          {money(cashOnHand)}
        </Text>
        <Text size="xs" c="dimmed">
          / {money(ceiling)}
        </Text>
      </Group>
      <Progress value={Math.min(100, (cashOnHand / Math.max(1, ceiling)) * 100)} color={tillColor(cashOnHand, ceiling)} size="sm" />
    </Stack>
  );
}

export function CollectorsPage() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CollectorWithTill | null>(null);
  const [handoverFor, setHandoverFor] = useState<CollectorWithTill | null>(null);
  const [stationFor, setStationFor] = useState<CollectorWithTill | null>(null);

  // Station de pointage de chaque agent, lue sur la liste des stations.
  const stationsQuery = useQuery({ queryKey: STATIONS_QUERY_KEY, queryFn: listStations });
  const stationByAgent = useMemo(() => {
    const map = new Map<string, Station>();
    for (const st of stationsQuery.data?.items ?? []) for (const a of st.agents) map.set(a.id, st);
    return map;
  }, [stationsQuery.data]);

  const summaryQuery = useQuery({ queryKey: ['collectors', 'summary'], queryFn: getCollectorsSummary });
  const listQuery = useQuery({ queryKey: ['collectors', 'list'], queryFn: listCollectors });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['collectors'] });

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreateCollectorPayload) => createCollector(payload),
    onSuccess: async ({ collector }) => {
      closeForm();
      await refresh();
      notifications.show({
        color: 'green',
        title: 'Agent créé',
        message: `${collector.firstName} ${collector.lastName} peut se connecter à FlexMo Agent avec ${collector.phoneNumber}.`,
      });
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Création impossible', message: errorText(error) }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateCollectorPayload }) => updateCollector(id, payload),
    onSuccess: async () => {
      closeForm();
      await refresh();
      notifications.show({ color: 'green', title: 'Agent mis à jour', message: 'Réglages enregistrés.' });
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Mise à jour impossible', message: errorText(error) }),
  });

  const stationMutation = useMutation({
    mutationFn: ({ id, stationId }: { id: string; stationId: string | null }) => assignAgentStation(id, stationId),
    onSuccess: async ({ agent, station }) => {
      setStationFor(null);
      await queryClient.invalidateQueries({ queryKey: STATIONS_QUERY_KEY });
      notifications.show({
        color: 'green',
        title: station ? 'Station enregistrée' : 'Affectation retirée',
        message: station ? `${agent.name} pointera à ${station.name}.` : `${agent.name} n'a plus de station.`,
      });
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Affectation impossible', message: errorText(error) }),
  });

  const handoverMutation = useMutation({
    mutationFn: ({ id, amount, note }: { id: string; amount: number; note?: string }) => recordHandover(id, amount, note),
    onSuccess: async ({ handover, till }) => {
      setHandoverFor(null);
      await refresh();
      notifications.show({
        color: 'green',
        title: 'Remise enregistrée',
        message: `${money(handover.amount)} récupérés. Reste en caisse : ${money(till.cashOnHand)}.`,
      });
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Remise impossible', message: errorText(error) }),
  });

  const [search, setSearch] = useState('');
  const [role, setRole] = useState<string | null>(null);
  const [zone, setZone] = useState<string | null>(null);

  const s = summaryQuery.data;
  const collectors = listQuery.data ?? [];

  // La liste arrive complète : les filtres s'appliquent côté navigateur.
  const needle = search.trim().toLowerCase();
  const visible = collectors.filter(
    (c) =>
      (!role || c.role === role) &&
      (!zone || c.zoneName === zone) &&
      (!needle ||
        [c.firstName, c.lastName, c.phoneNumber, c.zoneName, c.station, c.reference]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(needle))
  );
  const zoneNames = [...new Set(collectors.map((c) => c.zoneName).filter((z): z is string => Boolean(z)))].sort();

  return (
    <Stack gap="lg">
      <PageHeader
        title="Agents terrain et caisses"
        context="Réseau FlexMo"
        actions={
          <Button leftSection={<IconPlus size={16} />} onClick={() => setFormOpen(true)}>
            Nouvel agent
          </Button>
        }
      />

      <KpiGrid>
        <KpiCard
          label="Espèces dans les stands"
          value={s ? money(s.cashOnHand) : '—'}
          hint={s ? `${s.collectors} stands actifs (collecteurs et mixtes)` : 'À récupérer par la patrouille'}
        />
        <KpiCard
          label="Encaissé sur 24 h"
          value={s ? money(s.last24h.amount) : '—'}
          tone="success"
          hint={s ? `${s.last24h.count} recharge(s)` : undefined}
        />
        <KpiCard label="Remis à la patrouille" value={s ? money(s.handedOver) : '—'} hint="Depuis le début" />
        <KpiCard label="Agents" value={listQuery.data ? String(collectors.length) : '—'} hint="Tous profils" />
      </KpiGrid>

      <TableCard
        minWidth={900}
        loading={listQuery.isLoading}
        empty={visible.length === 0}
        emptyMessage={
          collectors.length === 0
            ? 'Aucun agent. Créez le premier recruteur, collecteur ou mixte.'
            : 'Aucun agent ne correspond aux filtres.'
        }
        error={listQuery.error ? errorText(listQuery.error) : null}
        toolbar={
          <>
            <TextInput
              aria-label="Rechercher un agent"
              placeholder="Nom, téléphone, zone, stand..."
              leftSection={<IconSearch size={16} />}
              w={280}
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
            />
            <Select
              aria-label="Filtrer par profil"
              placeholder="Tous les profils"
              data={Object.entries(roleLabels).map(([value, label]) => ({ value, label }))}
              value={role}
              onChange={setRole}
              clearable
              w={180}
            />
            <Select
              aria-label="Filtrer par zone"
              placeholder="Toutes les zones"
              data={zoneNames}
              value={zone}
              onChange={setZone}
              clearable
              searchable
              w={220}
            />
          </>
        }
      >
        <Table horizontalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Agent et profil</Table.Th>
              <Table.Th>Zone · stand</Table.Th>
              <Table.Th>Caisse actuelle</Table.Th>
              <Table.Th ta="right">Aujourd’hui</Table.Th>
              <Table.Th>Dernières remise et clôture</Table.Th>
              <Table.Th>Statut</Table.Th>
              <Table.Th ta="right">Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {visible.map((c) => {
              const st = statusBadge[c.status] ?? { label: c.status, tone: 'neutral' as Tone };
              const stand = isStandAgentRole(c.role) && c.till;
              return (
                <Table.Tr key={c.id}>
                  <Table.Td>
                    <Text size="md" fw={500} component={Link} to={`/collectors/${c.id}`} td="none" c="inherit">
                      {c.firstName} {c.lastName}
                    </Text>
                    <Text size="sm" c="dimmed">
                      {roleLabels[c.role] ?? c.role ?? '—'} · {c.phoneNumber}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" fw={500}>
                      {c.zoneName ?? 'Non rattaché'}
                    </Text>
                    <Text size="sm" c="dimmed">
                      {c.station ?? '—'}
                    </Text>
                    <Text size="xs" c={stationByAgent.get(c.id) ? 'var(--fm-brand-text)' : 'dimmed'}>
                      Pointage : {stationByAgent.get(c.id)?.name ?? 'aucune station'}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <TillCell c={c} />
                  </Table.Td>
                  <Table.Td ta="right">
                    {stand ? (
                      <>
                        <Text size="sm" fw={600}>
                          {money(c.till!.today.amount)}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {c.till!.today.count} recharge(s)
                        </Text>
                      </>
                    ) : (
                      '—'
                    )}
                  </Table.Td>
                  <Table.Td>
                    {stand && (c.till!.lastHandover || c.till!.lastClosure) ? (
                      <Stack gap={4} align="flex-start">
                        {c.till!.lastHandover ? (
                          <Text size="xs" c="dimmed">
                            Remise {money(c.till!.lastHandover.amount)} · {dateTime(c.till!.lastHandover.at)}
                          </Text>
                        ) : null}
                        {c.till!.lastClosure ? (
                          <Group gap={6} wrap="nowrap">
                            <GapBadge gap={c.till!.lastClosure.gap} />
                            <Text size="xs" c="dimmed">
                              {dateTime(c.till!.lastClosure.at)}
                            </Text>
                          </Group>
                        ) : null}
                      </Stack>
                    ) : (
                      '—'
                    )}
                  </Table.Td>
                  <Table.Td>
                    <StatusBadge tone={st.tone}>{st.label}</StatusBadge>
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4} wrap="nowrap" justify="flex-end">
                      {stand ? (
                        <Button
                          size="xs"
                          variant="default"
                          leftSection={<IconCash size={14} />}
                          disabled={c.till!.cashOnHand <= 0}
                          onClick={() => setHandoverFor(c)}
                        >
                          Remise
                        </Button>
                      ) : null}
                      <Tooltip label="Station de pointage">
                        <ActionIcon
                          variant="subtle"
                          color="gray"
                          onClick={() => setStationFor(c)}
                          aria-label="Station de pointage"
                        >
                          <IconMapPin size={18} />
                        </ActionIcon>
                      </Tooltip>
                      <Tooltip label="Détail">
                        <ActionIcon variant="subtle" color="gray" component={Link} to={`/collectors/${c.id}`} aria-label="Détail">
                          <IconEye size={18} />
                        </ActionIcon>
                      </Tooltip>
                      <Tooltip label="Réglages">
                        <ActionIcon
                          variant="subtle"
                          color="gray"
                          onClick={() => {
                            setEditing(c);
                            setFormOpen(true);
                          }}
                          aria-label="Réglages"
                        >
                          <IconSettings size={18} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </TableCard>

      <CollectorFormModal
        opened={formOpen}
        collector={editing}
        defaultCeiling={DEFAULT_CEILING}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={closeForm}
        onCreate={(payload) => createMutation.mutate(payload)}
        onUpdate={(id, payload) => updateMutation.mutate({ id, payload })}
      />
      <HandoverModal
        collector={
          handoverFor?.till ? { ...handoverFor, cashOnHand: handoverFor.till.cashOnHand } : null
        }
        isSubmitting={handoverMutation.isPending}
        onClose={() => setHandoverFor(null)}
        onSubmit={(id, amount, note) => handoverMutation.mutate({ id, amount, note })}
      />
      <AgentStationModal
        agent={stationFor ? { id: stationFor.id, name: `${stationFor.firstName} ${stationFor.lastName}` } : null}
        currentStationId={stationFor ? stationByAgent.get(stationFor.id)?.id ?? null : null}
        isSubmitting={stationMutation.isPending}
        onClose={() => setStationFor(null)}
        onSubmit={(stationId) => stationFor && stationMutation.mutate({ id: stationFor.id, stationId })}
      />
    </Stack>
  );
}
