import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Avatar, Card, Group, Image, Modal, Select, Stack, Table, Text, UnstyledButton } from '@mantine/core';
import { DateInput } from '@mantine/dates';

import { parseFrDate, toIsoDay } from '@/shared/lib/date-input';

import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { TableCard } from '@/shared/ui/table-card';

import { getAttendance, listStations, STATIONS_QUERY_KEY, type AttendanceRow, type AttendanceStatus } from '../api';
import { errorText, formatDay, formatDistance, formatDuration, formatTime, roleLabels, todayAbidjan } from '../format';

const statusBadge: Record<AttendanceStatus, { label: string; tone: Tone }> = {
  working: { label: 'Au travail', tone: 'success' },
  on_break: { label: 'En pause', tone: 'warning' },
  ended: { label: 'Terminé', tone: 'neutral' },
};

interface Photo {
  url: string;
  caption: string;
}

function PunchCell({
  at,
  photoUrl,
  distanceM,
  label,
  onOpen,
}: {
  at: string | null;
  photoUrl: string | null;
  distanceM: number | null;
  label: string;
  onOpen: (photo: Photo) => void;
}) {
  if (!at) {
    return (
      <Text size="sm" c="dimmed">
        —
      </Text>
    );
  }
  const distance = formatDistance(distanceM);
  return (
    <Group gap="xs" wrap="nowrap">
      {photoUrl ? (
        <UnstyledButton onClick={() => onOpen({ url: photoUrl, caption: label })} aria-label={`Photo : ${label}`}>
          <Avatar src={photoUrl} radius="md" size={44} />
        </UnstyledButton>
      ) : null}
      <div>
        <Text size="sm" fw={600} className="tabular">
          {formatTime(at)}
        </Text>
        {distance ? (
          <Text size="xs" c="dimmed">
            à {distance}
          </Text>
        ) : null}
      </div>
    </Group>
  );
}

/** Pointages du jour : arrivée, pause, départ, durées, photos ; agents affectés absents. */
export function AttendancePage() {
  const [date, setDate] = useState(todayAbidjan());
  const [stationId, setStationId] = useState<string | null>(null);
  const [agentId, setAgentId] = useState<string | null>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);

  const stationsQuery = useQuery({ queryKey: STATIONS_QUERY_KEY, queryFn: listStations });
  const query = useQuery({
    queryKey: ['attendance', date, stationId, agentId],
    queryFn: () => getAttendance({ date, stationId, agentId }),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
    // Les journées en cours avancent : la durée se met à jour.
    refetchInterval: date === todayAbidjan() ? 60_000 : false,
  });

  const stationOptions = useMemo(() => {
    const byCommune = new Map<string, { value: string; label: string }[]>();
    for (const s of stationsQuery.data?.items ?? []) {
      byCommune.set(s.commune, [...(byCommune.get(s.commune) ?? []), { value: s.id, label: `${s.name} · ${s.commune}` }]);
    }
    return [...byCommune.entries()].map(([group, items]) => ({ group, items }));
  }, [stationsQuery.data]);

  const agentOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const s of stationsQuery.data?.items ?? []) for (const a of s.agents) seen.set(a.id, `${a.name} · ${s.name}`);
    for (const r of query.data?.items ?? []) if (r.agent && !seen.has(r.agent.id)) seen.set(r.agent.id, r.agent.name);
    return [...seen.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  }, [stationsQuery.data, query.data]);

  const d = query.data;
  const s = d?.summary;
  const items: AttendanceRow[] = d?.items ?? [];

  return (
    <Stack gap="lg">
      <PageHeader title="Pointages" context={d ? formatDay(d.day) : 'Agents en station'} />

      <Card padding="md">
        <Group gap="sm">
          <DateInput
            valueFormat="DD/MM/YYYY"
            dateParser={parseFrDate}
            aria-label="Jour"
            placeholder="Jour"
            value={date}
            maxDate={todayAbidjan()}
            onChange={(value) => setDate(toIsoDay(value) || todayAbidjan())}
            w={180}
          />
          <Select
            aria-label="Filtrer par station"
            placeholder="Toutes les stations"
            data={stationOptions}
            value={stationId}
            onChange={setStationId}
            clearable
            searchable
            w={240}
          />
          <Select
            aria-label="Filtrer par agent"
            placeholder="Tous les agents"
            data={agentOptions}
            value={agentId}
            onChange={setAgentId}
            clearable
            searchable
            w={260}
          />
        </Group>
      </Card>

      <KpiGrid cols={5}>
        <KpiCard label="Présents" value={s ? String(s.present) : '—'} hint="Ont pointé leur arrivée" />
        <KpiCard label="Au travail" value={s ? String(s.working) : '—'} tone="success" />
        <KpiCard label="En pause" value={s ? String(s.onBreak) : '—'} tone={s?.onBreak ? 'warning' : 'neutral'} />
        <KpiCard label="Journée terminée" value={s ? String(s.ended) : '—'} />
        <KpiCard
          label="Absents"
          value={s ? String(s.absent) : '—'}
          tone={s?.absent ? 'error' : 'neutral'}
          hint="Affectés, sans pointage"
        />
      </KpiGrid>

      <TableCard
        title="Pointages"
        description="Heures d'Abidjan. Les durées des journées en cours avancent en direct."
        minWidth={1080}
        loading={query.isLoading}
        empty={items.length === 0}
        emptyMessage="Aucun pointage pour ce jour."
        error={query.error ? errorText(query.error) : null}
      >
        <Table horizontalSpacing="sm" verticalSpacing="xs">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Agent</Table.Th>
              <Table.Th>Station</Table.Th>
              <Table.Th>Arrivée</Table.Th>
              <Table.Th>Pause</Table.Th>
              <Table.Th>Départ</Table.Th>
              <Table.Th ta="right">Travail</Table.Th>
              <Table.Th ta="right">Pause</Table.Th>
              <Table.Th>Statut</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {items.map((r) => {
              const st = statusBadge[r.status];
              const name = r.agent?.name ?? 'Agent supprimé';
              return (
                <Table.Tr key={r.id}>
                  <Table.Td>
                    <Text size="md" fw={500}>
                      {name}
                    </Text>
                    <Text size="sm" c="dimmed">
                      {[r.agent ? roleLabels[r.agent.role] ?? r.agent.role : null, r.agent?.phoneNumber]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" fw={500}>
                      {r.station?.name ?? '—'}
                    </Text>
                    <Text size="sm" c="dimmed">
                      {r.station?.commune ?? ''}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <PunchCell
                      at={r.arrivedAt}
                      photoUrl={r.arrivalPhotoUrl}
                      distanceM={r.arrivalDistanceM}
                      label={`${name} · arrivée ${formatTime(r.arrivedAt)}`}
                      onOpen={setPhoto}
                    />
                  </Table.Td>
                  <Table.Td>
                    {r.breakStartedAt ? (
                      <Text size="sm" className="tabular">
                        {formatTime(r.breakStartedAt)} – {r.breakEndedAt ? formatTime(r.breakEndedAt) : 'en cours'}
                      </Text>
                    ) : (
                      <Text size="sm" c="dimmed">
                        Pas de pause
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>
                    <PunchCell
                      at={r.departedAt}
                      photoUrl={r.departurePhotoUrl}
                      distanceM={r.departureDistanceM}
                      label={`${name} · départ ${formatTime(r.departedAt)}`}
                      onOpen={setPhoto}
                    />
                  </Table.Td>
                  <Table.Td ta="right">
                    <Text size="sm" fw={600} className="tabular">
                      {formatDuration(r.workSeconds)}
                    </Text>
                  </Table.Td>
                  <Table.Td ta="right">
                    <Text size="sm" className="tabular">
                      {r.breakSeconds ? formatDuration(r.breakSeconds) : '—'}
                    </Text>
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

      <TableCard
        title="Absents"
        description="Agents actifs affectés à une station qui n'ont pas pointé leur arrivée ce jour-là."
        minWidth={600}
        loading={query.isLoading}
        empty={(d?.absent ?? []).length === 0}
        emptyMessage="Aucun absent."
      >
        <Table horizontalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Agent</Table.Th>
              <Table.Th>Téléphone</Table.Th>
              <Table.Th>Station</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {(d?.absent ?? []).map((a) => (
              <Table.Tr key={a.agent.id}>
                <Table.Td>
                  <Text size="sm" fw={500}>
                    {a.agent.name}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {roleLabels[a.agent.role] ?? a.agent.role}
                  </Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{a.agent.phoneNumber ?? '—'}</Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">
                    {a.station ? `${a.station.name} · ${a.station.commune}` : '—'}
                  </Text>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </TableCard>

      <Modal opened={Boolean(photo)} onClose={() => setPhoto(null)} title={photo?.caption} size="lg" centered>
        {photo ? <Image src={photo.url} alt={photo.caption} radius="md" fit="contain" mah="70vh" /> : null}
      </Modal>
    </Stack>
  );
}
