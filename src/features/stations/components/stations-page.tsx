import { Fragment, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActionIcon,
  Anchor,
  Badge,
  Button,
  CloseButton,
  Group,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconMapPin, IconPencil, IconPlus, IconSearch, IconUserPlus } from '@tabler/icons-react';

import { StatusBadge } from '@/shared/ui/badges';
import { ConfirmModal } from '@/shared/ui/confirm-modal';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { TableCard } from '@/shared/ui/table-card';

import {
  assignAgentStation,
  assignAgentsToStation,
  createStation,
  listStations,
  STATIONS_QUERY_KEY,
  updateStation,
  type Station,
  type StationAgent,
  type StationPayload,
} from '../api';
import { errorText, mapsUrl, roleLabels } from '../format';
import { AssignAgentModal, StationFormModal } from './station-modals';

/** Stations TotalEnergies où les agents sont déployés et pointent. */
export function StationsPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: STATIONS_QUERY_KEY, queryFn: listStations });
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: STATIONS_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: ['attendance'] }),
    ]);

  const [search, setSearch] = useState('');
  const [commune, setCommune] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>('active');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Station | null>(null);
  const [assignTo, setAssignTo] = useState<Station | null>(null);
  const [removing, setRemoving] = useState<{ agent: StationAgent; station: Station } | null>(null);

  const stations = query.data?.items ?? [];
  const communes = query.data?.communes ?? [];

  const stationByAgent = useMemo(() => {
    const map = new Map<string, Station>();
    for (const s of stations) for (const a of s.agents) map.set(a.id, s);
    return map;
  }, [stations]);

  const needle = search.trim().toLowerCase();
  const visible = stations.filter(
    (s) =>
      (!commune || s.commune === commune) &&
      (!status || s.status === status) &&
      (!needle ||
        [s.name, s.code, s.address, ...s.agents.map((a) => a.name)]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(needle))
  );
  const grouped = useMemo(() => {
    const map = new Map<string, Station[]>();
    for (const s of visible) map.set(s.commune, [...(map.get(s.commune) ?? []), s]);
    return [...map.entries()];
  }, [visible]);

  const active = stations.filter((s) => s.status === 'active');
  const agentsCount = stationByAgent.size;

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const saveMutation = useMutation({
    mutationFn: (payload: StationPayload) => (editing ? updateStation(editing.id, payload) : createStation(payload)),
    onSuccess: async ({ station }) => {
      closeForm();
      await refresh();
      notifications.show({
        color: 'green',
        title: editing ? 'Station mise à jour' : 'Station créée',
        message: `${station.name} (${station.commune})`,
      });
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Enregistrement impossible', message: errorText(error) }),
  });

  const assignMutation = useMutation({
    mutationFn: ({ agentId, stationId }: { agentId: string; stationId: string | null }) =>
      assignAgentStation(agentId, stationId),
    onSuccess: async ({ agent, station }) => {
      setAssignTo(null);
      setRemoving(null);
      await refresh();
      notifications.show({
        color: 'green',
        title: station ? 'Agent affecté' : 'Affectation retirée',
        message: station ? `${agent.name} pointera à ${station.name}.` : `${agent.name} n'a plus de station.`,
      });
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Affectation impossible', message: errorText(error) }),
  });

  const bulkAssignMutation = useMutation({
    mutationFn: ({ agentIds, station }: { agentIds: string[]; station: Station }) =>
      assignAgentsToStation(agentIds, station.id).then((result) => ({ ...result, station })),
    onSuccess: async ({ assigned, failed, station }) => {
      setAssignTo(null);
      await refresh();
      if (assigned.length) {
        notifications.show({
          color: 'green',
          title: assigned.length > 1 ? `${assigned.length} agents affectés` : 'Agent affecté',
          message: `${assigned.map((a) => a.name).join(', ')} pointeront à ${station.name}.`,
        });
      }
      if (failed.length) {
        notifications.show({
          color: 'red',
          autoClose: false,
          title: failed.length > 1 ? `${failed.length} affectations impossibles` : 'Affectation impossible',
          message: failed.map((f) => f.message).join(' · '),
        });
      }
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Affectation impossible', message: errorText(error) }),
  });

  return (
    <Stack gap="lg">
      <PageHeader
        title="Stations"
        context="Pointage des agents"
        actions={
          <Button leftSection={<IconPlus size={16} />} onClick={() => setFormOpen(true)}>
            Nouvelle station
          </Button>
        }
      />

      <KpiGrid>
        <KpiCard label="Stations actives" value={query.data ? String(active.length) : '—'} hint={`${communes.length} communes`} />
        <KpiCard label="Agents affectés" value={query.data ? String(agentsCount) : '—'} hint="Une station par agent" />
        <KpiCard
          label="Stations sans agent"
          value={query.data ? String(active.filter((s) => s.agents.length === 0).length) : '—'}
          hint="Parmi les stations actives"
        />
        <KpiCard
          label="À vérifier"
          value={query.data ? String(stations.filter((s) => s.toVerify).length) : '—'}
          tone={stations.some((s) => s.toVerify) ? 'warning' : 'neutral'}
          hint="Commune ou position à confirmer"
        />
      </KpiGrid>

      <TableCard
        minWidth={960}
        loading={query.isLoading}
        empty={visible.length === 0}
        emptyMessage={stations.length === 0 ? 'Aucune station enregistrée.' : 'Aucune station ne correspond aux filtres.'}
        error={query.error ? errorText(query.error) : null}
        toolbar={
          <>
            <TextInput
              aria-label="Rechercher une station"
              placeholder="Nom, code, adresse, agent…"
              leftSection={<IconSearch size={16} />}
              w={280}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
            <Select
              aria-label="Filtrer par commune"
              placeholder="Toutes les communes"
              data={communes}
              value={commune}
              onChange={setCommune}
              clearable
              searchable
              w={220}
            />
            <Select
              aria-label="Filtrer par statut"
              placeholder="Tous les statuts"
              data={[
                { value: 'active', label: 'Actives' },
                { value: 'inactive', label: 'Désactivées' },
              ]}
              value={status}
              onChange={setStatus}
              clearable
              w={170}
            />
          </>
        }
      >
        <Table horizontalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Station</Table.Th>
              <Table.Th>Agents affectés</Table.Th>
              <Table.Th>Rayon</Table.Th>
              <Table.Th>Statut</Table.Th>
              <Table.Th ta="right">Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {grouped.map(([name, list]) => (
              <Fragment key={name}>
                <Table.Tr bg="var(--fm-surface-subtle)">
                  <Table.Td colSpan={5}>
                    <Text size="sm" fw={700}>
                      {name}{' '}
                      <Text span size="sm" c="dimmed" fw={400}>
                        · {list.length} station{list.length > 1 ? 's' : ''}
                      </Text>
                    </Text>
                  </Table.Td>
                </Table.Tr>
                {list.map((s) => (
                  <Table.Tr key={s.id}>
                    <Table.Td>
                      <Group gap={6} wrap="nowrap">
                        <Text size="md" fw={500}>
                          {s.name}
                        </Text>
                        {s.toVerify ? (
                          <Badge color="orange" variant="light" size="sm">
                            À vérifier
                          </Badge>
                        ) : null}
                      </Group>
                      <Text size="sm" c="dimmed">
                        {[s.code, s.address].filter(Boolean).join(' · ') || '—'}
                      </Text>
                      <Anchor href={mapsUrl(s.lat, s.lng)} target="_blank" rel="noreferrer" size="xs">
                        <Group gap={2} wrap="nowrap">
                          <IconMapPin size={12} />
                          Voir sur la carte
                        </Group>
                      </Anchor>
                    </Table.Td>
                    <Table.Td>
                      {s.agents.length === 0 ? (
                        <Text size="sm" c="dimmed">
                          Aucun agent
                        </Text>
                      ) : (
                        <Group gap={6}>
                          {s.agents.map((a) => (
                            <Badge
                              key={a.id}
                              variant="light"
                              color={a.status === 'active' ? 'blue' : 'gray'}
                              size="lg"
                              tt="none"
                              rightSection={
                                <CloseButton
                                  size="xs"
                                  aria-label={`Retirer ${a.name}`}
                                  onClick={() => setRemoving({ agent: a, station: s })}
                                />
                              }
                            >
                              {a.name}
                              <Text span size="xs" c="dimmed" fw={400}>
                                {' '}
                                · {roleLabels[a.role] ?? a.role}
                              </Text>
                            </Badge>
                          ))}
                        </Group>
                      )}
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">{s.radiusM} m</Text>
                    </Table.Td>
                    <Table.Td>
                      <StatusBadge tone={s.status === 'active' ? 'success' : 'neutral'}>
                        {s.status === 'active' ? 'Active' : 'Désactivée'}
                      </StatusBadge>
                    </Table.Td>
                    <Table.Td>
                      <Group gap={4} wrap="nowrap" justify="flex-end">
                        <Button
                          size="xs"
                          variant="default"
                          leftSection={<IconUserPlus size={14} />}
                          disabled={s.status !== 'active'}
                          onClick={() => setAssignTo(s)}
                        >
                          Affecter un agent
                        </Button>
                        <Tooltip label="Modifier">
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            aria-label="Modifier"
                            onClick={() => {
                              setEditing(s);
                              setFormOpen(true);
                            }}
                          >
                            <IconPencil size={18} />
                          </ActionIcon>
                        </Tooltip>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Fragment>
            ))}
          </Table.Tbody>
        </Table>
      </TableCard>

      <StationFormModal
        opened={formOpen}
        station={editing}
        communes={communes}
        isSubmitting={saveMutation.isPending}
        onClose={closeForm}
        onSubmit={(payload) => saveMutation.mutate(payload)}
      />
      <AssignAgentModal
        station={assignTo}
        stationByAgent={stationByAgent}
        isSubmitting={bulkAssignMutation.isPending}
        onClose={() => setAssignTo(null)}
        onSubmit={(agentIds) => assignTo && bulkAssignMutation.mutate({ agentIds, station: assignTo })}
      />
      <ConfirmModal
        opened={Boolean(removing)}
        title="Retirer l'agent de la station"
        body={
          removing
            ? `${removing.agent.name} ne sera plus affecté à ${removing.station.name} et ne pourra plus pointer tant qu'une autre station ne lui est pas attribuée.`
            : ''
        }
        confirmLabel="Retirer"
        danger
        loading={assignMutation.isPending}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && assignMutation.mutate({ agentId: removing.agent.id, stationId: null })}
      />
    </Stack>
  );
}
