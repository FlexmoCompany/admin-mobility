import { useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Badge, Button, Center, Group, Loader, Select, Stack, Table, Tabs, Text, TextInput } from '@mantine/core';
import { DateInput } from '@mantine/dates';

import { parseFrDate, toIsoDay } from '@/shared/lib/date-input';
import { useDebouncedValue } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconCash, IconSearch, IconSettings } from '@tabler/icons-react';

import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { InfoList, SectionCard } from '@/shared/ui/section-card';
import { TableCard } from '@/shared/ui/table-card';

import { listStations, STATIONS_QUERY_KEY } from '@/features/stations/api';

import {
  getCollector,
  getCollectorRecords,
  isStandAgentRole,
  recordHandover,
  updateCollector,
  type AgentDriverRow,
  type CashRechargeRow,
  type ClosureRow,
  type HandoverRow,
  type RecordType,
  type UpdateCollectorPayload,
} from '../api/collectors-api';
import { CollectorFormModal, HandoverModal } from './collector-modals';
import { DEFAULT_CEILING, dateTime, money } from './format';
import { GapBadge, errorText, roleLabels, statusBadge } from './collectors-page';

const LIMIT = 20;

const driverStatus: Record<string, { label: string; tone: Tone }> = statusBadge;

const STATUS_OPTIONS: Partial<Record<RecordType, { value: string; label: string }[]>> = {
  drivers: [
    { value: 'active', label: 'Actif' },
    { value: 'inactive', label: 'Inactif' },
    { value: 'suspended', label: 'Suspendu' },
  ],
  recharges: [
    { value: 'recorded', label: 'Enregistrée' },
    { value: 'cancelled', label: 'Annulée' },
  ],
};

const EMPTY: Record<RecordType, string> = {
  drivers: 'Aucun chauffeur.',
  recharges: 'Aucune recharge espèces.',
  handovers: 'Aucune remise à la patrouille.',
  closures: 'Aucune clôture de journée.',
};

const NOUN: Record<RecordType, string> = {
  drivers: 'chauffeurs',
  recharges: 'recharges',
  handovers: 'remises',
  closures: 'clôtures',
};

const HEADERS: Record<RecordType, string[]> = {
  drivers: ['Chauffeur', 'Statut', 'Origine', 'Inscrit le', 'Effectif depuis'],
  recharges: ['Date', 'Chauffeur', 'Montant', 'Référence', 'Reçu SMS'],
  handovers: ['Date', 'Montant', 'Caisse avant → après', 'Enregistrée par', 'Note'],
  closures: ['Date', 'Compté', 'Attendu', 'Écart', 'Remarque'],
};

function renderRow(type: RecordType, row: unknown): ReactNode {
  if (type === 'drivers') {
    const d = row as AgentDriverRow;
    const st = driverStatus[d.status] ?? { label: d.status, tone: 'neutral' as Tone };
    return (
      <Table.Tr key={d.id}>
        <Table.Td>
          <Text size="sm" fw={600}>
            {d.name ?? '—'}
          </Text>
          <Text size="xs" c="dimmed">
            {d.phoneNumber} · {d.reference}
          </Text>
        </Table.Td>
        <Table.Td>
          <StatusBadge tone={st.tone}>{st.label}</StatusBadge>
        </Table.Td>
        <Table.Td>{d.origin === 'stand' ? 'Stand' : 'Code recruteur'}</Table.Td>
        <Table.Td>{dateTime(d.createdAt)}</Table.Td>
        <Table.Td>{d.effectifAt ? dateTime(d.effectifAt) : '—'}</Table.Td>
      </Table.Tr>
    );
  }
  if (type === 'recharges') {
    const r = row as CashRechargeRow;
    return (
      <Table.Tr key={r.id}>
        <Table.Td>{dateTime(r.createdAt)}</Table.Td>
        <Table.Td>
          <Text size="sm" fw={600}>
            {r.driverName ?? '—'}
          </Text>
          <Text size="xs" c="dimmed">
            {r.driverPhone}
          </Text>
        </Table.Td>
        <Table.Td>
          <Text size="sm" fw={700}>
            {money(r.amount)}
          </Text>
          {r.bonusAmount ? (
            <Text size="xs" c="green">
              + {money(r.bonusAmount)} bonus
            </Text>
          ) : null}
          {r.status === 'cancelled' ? (
            <Badge color="red" variant="light" size="xs">
              Annulée
            </Badge>
          ) : null}
        </Table.Td>
        <Table.Td>
          <Text size="xs" ff="monospace">
            {r.reference}
          </Text>
        </Table.Td>
        <Table.Td>
          <Badge variant="light" color={r.receiptSms === 'sent' ? 'green' : r.receiptSms === 'failed' ? 'red' : 'gray'}>
            {r.receiptSms === 'sent' ? 'Envoyé' : r.receiptSms === 'failed' ? 'Échec' : 'Inactif'}
          </Badge>
        </Table.Td>
      </Table.Tr>
    );
  }
  if (type === 'handovers') {
    const h = row as HandoverRow;
    return (
      <Table.Tr key={h._id}>
        <Table.Td>{dateTime(h.createdAt)}</Table.Td>
        <Table.Td fw={700}>{money(h.amount)}</Table.Td>
        <Table.Td>
          {money(h.cashBefore)} → {money(h.cashAfter)}
        </Table.Td>
        <Table.Td>{h.receivedBy?.name ?? '—'}</Table.Td>
        <Table.Td>{h.note ?? '—'}</Table.Td>
      </Table.Tr>
    );
  }
  const c = row as ClosureRow;
  return (
    <Table.Tr key={c._id}>
      <Table.Td>{dateTime(c.createdAt)}</Table.Td>
      <Table.Td>{money(c.declared)}</Table.Td>
      <Table.Td>{money(c.expected)}</Table.Td>
      <Table.Td>
        <GapBadge gap={c.gap} />
      </Table.Td>
      <Table.Td>{c.note ?? '—'}</Table.Td>
    </Table.Tr>
  );
}

/** Une liste de la fiche : filtres (recherche, statut, dates) et pagination côté serveur. */
function RecordsTab({ agentId, type }: { agentId: string; type: RecordType }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [q] = useDebouncedValue(search.trim(), 300);
  const statusOptions = STATUS_OPTIONS[type];

  const query = useQuery({
    queryKey: ['collectors', 'records', agentId, type, { q, status, from, to, page }],
    queryFn: () => getCollectorRecords(agentId, type, { q, status: status ?? undefined, from, to, page, limit: LIMIT }),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  // Tout changement de filtre repart de la page 1.
  const reset = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };

  return (
    <TableCard
      minWidth={760}
      loading={query.isLoading}
      empty={!data || data.items.length === 0}
      emptyMessage={q || status || from || to ? 'Aucun résultat pour ces filtres.' : EMPTY[type]}
      error={query.error ? errorText(query.error) : null}
      toolbar={
        <>
          <TextInput
            aria-label="Rechercher"
            placeholder={type === 'drivers' ? 'Nom, téléphone, référence...' : type === 'recharges' ? 'Chauffeur, référence...' : 'Note...'}
            leftSection={<IconSearch size={16} />}
            w={260}
            value={search}
            onChange={(e) => reset(setSearch)(e.currentTarget.value)}
          />
          {statusOptions ? (
            <Select
              aria-label="Filtrer par statut"
              placeholder="Tous les statuts"
              data={statusOptions}
              value={status}
              onChange={reset(setStatus)}
              clearable
              w={180}
            />
          ) : null}
          <DateInput
            valueFormat="DD/MM/YYYY"
            dateParser={parseFrDate}
            clearable
            aria-label="Du"
            placeholder="Du"
            value={from || null}
            maxDate={to || undefined}
            onChange={(value) => reset(setFrom)(toIsoDay(value))}
            w={150}
          />
          <DateInput
            valueFormat="DD/MM/YYYY"
            dateParser={parseFrDate}
            clearable
            aria-label="Au"
            placeholder="Au"
            value={to || null}
            minDate={from || undefined}
            onChange={(value) => reset(setTo)(toIsoDay(value))}
            w={150}
          />
        </>
      }
      pagination={
        data
          ? {
              page: data.page,
              totalPages: Math.ceil(data.total / data.limit),
              total: data.total,
              limit: data.limit,
              noun: NOUN[type],
              onChange: setPage,
            }
          : undefined
      }
    >
      <Table horizontalSpacing="sm">
        <Table.Thead>
          <Table.Tr>
            {HEADERS[type].map((h) => (
              <Table.Th key={h}>{h}</Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>{data?.items.map((row) => renderRow(type, row))}</Table.Tbody>
      </Table>
    </TableCard>
  );
}

export function AgentDetailPage() {
  const { agentId = '' } = useParams();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [handoverOpen, setHandoverOpen] = useState(false);

  const query = useQuery({ queryKey: ['collectors', 'detail', agentId], queryFn: () => getCollector(agentId), enabled: Boolean(agentId) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['collectors'] });

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateCollectorPayload) => updateCollector(agentId, payload),
    onSuccess: async () => {
      setFormOpen(false);
      await refresh();
      notifications.show({ color: 'green', title: 'Agent mis à jour', message: 'Modification enregistrée.' });
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Mise à jour impossible', message: errorText(error) }),
  });

  const handoverMutation = useMutation({
    mutationFn: ({ amount, note }: { amount: number; note?: string }) => recordHandover(agentId, amount, note),
    onSuccess: async ({ handover, till }) => {
      setHandoverOpen(false);
      await refresh();
      notifications.show({
        color: 'green',
        title: 'Remise enregistrée',
        message: `${money(handover.amount)} récupérés. Reste en caisse : ${money(till.cashOnHand)}.`,
      });
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Remise impossible', message: errorText(error) }),
  });

  // Station de pointage de l'agent, lue sur la liste des stations (comme la page Agents).
  const stationsQuery = useQuery({ queryKey: STATIONS_QUERY_KEY, queryFn: listStations });
  const pointageStation = stationsQuery.data?.items.find((st) => st.agents.some((ag) => ag.id === agentId));

  const d = query.data;
  if (query.isLoading) {
    return (
      <Center p="xl">
        <Loader />
      </Center>
    );
  }
  if (!d) {
    return (
      <Stack>
        <PageHeader title="Agent" back={{ to: '/collectors', label: 'Agents' }} />
        <Alert color="red">{query.error ? errorText(query.error) : 'Agent introuvable.'}</Alert>
      </Stack>
    );
  }

  const { collector: c, till, activity: a } = d;
  const stand = isStandAgentRole(c.role);
  const st = statusBadge[c.status] ?? { label: c.status, tone: 'neutral' as Tone };
  const suspended = c.status === 'suspended';

  return (
    <Stack gap="lg">
      <PageHeader
        title={`${c.firstName} ${c.lastName}`}
        back={{ to: '/collectors', label: 'Agents' }}
        status={<StatusBadge tone={st.tone}>{st.label}</StatusBadge>}
        actions={
          <>
            {till ? (
              <Button variant="default" leftSection={<IconCash size={16} />} disabled={till.cashOnHand <= 0} onClick={() => setHandoverOpen(true)}>
                Remise
              </Button>
            ) : null}
            <Button variant="default" leftSection={<IconSettings size={16} />} onClick={() => setFormOpen(true)}>
              Réglages
            </Button>
            <Button
              color={suspended ? 'green' : 'red'}
              variant="light"
              loading={updateMutation.isPending}
              onClick={() => updateMutation.mutate({ status: suspended ? 'active' : 'suspended' })}
            >
              {suspended ? 'Réactiver' : 'Suspendre'}
            </Button>
          </>
        }
      />

      <KpiGrid>
        {till ? (
          <KpiCard label="En caisse" value={money(till.cashOnHand)} hint={`Plafond ${money(till.ceiling)}`} />
        ) : null}
        <KpiCard label="Chauffeurs amenés" value={String(a.recruited + a.viaStand)} hint={`${a.today.enrolled} aujourd’hui · ${a.month.enrolled} ce mois`} />
        <KpiCard label="Effectifs" value={String(a.effectifs)} hint={`${a.effectifRate} % · ${a.today.effectifs} aujourd’hui · ${a.month.effectifs} ce mois`} />
        {a.gains ? <KpiCard label="Gains du mois" value={money(a.gains.month)} tone="success" hint={`${money(a.gains.today)} aujourd’hui`} /> : null}
      </KpiGrid>

      <SectionCard title="Identité">
        <InfoList
          rows={[
            { label: 'Téléphone (identifiant app)', value: c.phoneNumber },
            { label: 'Référence', value: c.reference },
            { label: 'E-mail', value: c.email ?? '—' },
            { label: 'Profil', value: roleLabels[c.role] ?? c.role },
            { label: 'Zone', value: c.zoneName ?? 'Non rattaché' },
            { label: 'Stand', value: c.station ?? '—' },
            {
              label: 'Station de pointage',
              value: pointageStation ? `${pointageStation.name} · ${pointageStation.commune}` : 'Aucune station',
            },
            ...(stand ? [{ label: 'Plafond de caisse', value: money(c.cashCeilingXof ?? DEFAULT_CEILING) }] : []),
            { label: 'Dernière connexion', value: dateTime(c.lastLoginAt) },
            { label: 'Créé le', value: dateTime(c.createdAt) },
          ]}
        />
      </SectionCard>

      <Tabs defaultValue="drivers" keepMounted={false}>
        <Group justify="space-between" mb="sm">
          <Tabs.List>
            <Tabs.Tab value="drivers">Chauffeurs ({a.recruited + a.viaStand})</Tabs.Tab>
            {stand ? <Tabs.Tab value="recharges">Recharges espèces</Tabs.Tab> : null}
            {stand ? <Tabs.Tab value="handovers">Remises</Tabs.Tab> : null}
            {stand ? <Tabs.Tab value="closures">Clôtures</Tabs.Tab> : null}
          </Tabs.List>
        </Group>
        {(['drivers', ...(stand ? ['recharges', 'handovers', 'closures'] : [])] as RecordType[]).map((type) => (
          <Tabs.Panel key={type} value={type}>
            <RecordsTab agentId={agentId} type={type} />
          </Tabs.Panel>
        ))}
      </Tabs>

      <CollectorFormModal
        opened={formOpen}
        collector={c}
        defaultCeiling={DEFAULT_CEILING}
        isSubmitting={updateMutation.isPending}
        onClose={() => setFormOpen(false)}
        onCreate={() => undefined}
        onUpdate={(_id, payload) => updateMutation.mutate(payload)}
      />
      <HandoverModal
        collector={handoverOpen && till ? { ...c, cashOnHand: till.cashOnHand } : null}
        isSubmitting={handoverMutation.isPending}
        onClose={() => setHandoverOpen(false)}
        onSubmit={(_id, amount, note) => handoverMutation.mutate({ amount, note })}
      />
    </Stack>
  );
}
