import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  Group,
  Modal,
  MultiSelect,
  NumberInput,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useQuery } from '@tanstack/react-query';

import { listCollectors } from '@/features/collectors/api/collectors-api';

import { listStations, STATIONS_QUERY_KEY, type Station, type StationPayload } from '../api';
import { roleLabels } from '../format';

const DEFAULT_RADIUS = 300;

interface StationFormModalProps {
  opened: boolean;
  station: Station | null;
  communes: string[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: StationPayload) => void;
}

/** Création / modification d'une station (position GPS et rayon de pointage). */
export function StationFormModal({ opened, station, communes, isSubmitting, onClose, onSubmit }: StationFormModalProps) {
  const editing = Boolean(station);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [commune, setCommune] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState<number | ''>('');
  const [lng, setLng] = useState<number | ''>('');
  const [radiusM, setRadiusM] = useState<number | ''>(DEFAULT_RADIUS);
  const [active, setActive] = useState(true);
  const [toVerify, setToVerify] = useState(false);

  useEffect(() => {
    if (!opened) return;
    setName(station?.name ?? '');
    setCode(station?.code ?? '');
    setCommune(station?.commune ?? '');
    setAddress(station?.address ?? '');
    setLat(station?.lat ?? '');
    setLng(station?.lng ?? '');
    setRadiusM(station?.radiusM ?? DEFAULT_RADIUS);
    setActive(station ? station.status === 'active' : true);
    setToVerify(station?.toVerify ?? false);
  }, [opened, station]);

  const latOk = typeof lat === 'number' && Math.abs(lat) <= 90;
  const lngOk = typeof lng === 'number' && Math.abs(lng) <= 180;
  const radiusOk = typeof radiusM === 'number' && radiusM >= 50 && radiusM <= 5000;
  const valid = name.trim() && commune.trim() && latOk && lngOk && radiusOk;

  const submit = () => {
    if (!valid) return;
    onSubmit({
      name: name.trim(),
      code: code.trim() || null,
      commune: commune.trim(),
      address: address.trim() || null,
      lat: lat as number,
      lng: lng as number,
      radiusM: radiusM as number,
      ...(editing ? { status: active ? 'active' : 'inactive', toVerify } : {}),
    });
  };

  return (
    <Modal opened={opened} onClose={onClose} title={editing ? `Modifier ${station?.name}` : 'Nouvelle station'} size="lg">
      <Stack>
        <Group grow>
          <TextInput label="Nom" required value={name} onChange={(e) => setName(e.currentTarget.value)} />
          <TextInput
            label="Code TotalEnergies"
            placeholder="CI111S…"
            value={code}
            onChange={(e) => setCode(e.currentTarget.value)}
          />
        </Group>
        <Group grow>
          <Autocomplete
            label="Commune"
            required
            data={communes}
            value={commune}
            onChange={setCommune}
            placeholder="Choisir ou saisir"
          />
          <TextInput label="Adresse / repère" value={address} onChange={(e) => setAddress(e.currentTarget.value)} />
        </Group>
        <Group grow align="flex-start">
          <NumberInput
            label="Latitude"
            required
            decimalScale={6}
            value={lat}
            onChange={(v) => setLat(typeof v === 'number' ? v : '')}
            error={lat !== '' && !latOk ? 'Entre -90 et 90' : undefined}
          />
          <NumberInput
            label="Longitude"
            required
            decimalScale={6}
            value={lng}
            onChange={(v) => setLng(typeof v === 'number' ? v : '')}
            error={lng !== '' && !lngOk ? 'Entre -180 et 180' : undefined}
          />
          <NumberInput
            label="Rayon de pointage"
            suffix=" m"
            min={50}
            max={5000}
            step={50}
            value={radiusM}
            onChange={(v) => setRadiusM(typeof v === 'number' ? v : '')}
            error={radiusM !== '' && !radiusOk ? 'Entre 50 et 5000 m' : undefined}
          />
        </Group>
        <Text size="xs" c="dimmed">
          L'agent ne peut pointer son arrivée et son départ qu'à moins de ce rayon de la position de la station.
          Astuce : dans Google Maps, un clic droit sur la station affiche ses coordonnées.
        </Text>
        {editing ? (
          <Stack gap="xs">
            <Checkbox
              label="Station active (on peut y affecter des agents et y pointer)"
              checked={active}
              onChange={(e) => setActive(e.currentTarget.checked)}
            />
            <Checkbox
              label="Commune ou position à vérifier sur place"
              checked={toVerify}
              onChange={(e) => setToVerify(e.currentTarget.checked)}
            />
            {!active && station && station.agents.length > 0 ? (
              <Alert color="orange">
                {station.agents.length} agent(s) restent affectés à cette station. Ils ne pourront plus commencer de
                journée ici : affectez-les ailleurs.
              </Alert>
            ) : null}
          </Stack>
        ) : null}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={submit} disabled={!valid} loading={isSubmitting}>
            {editing ? 'Enregistrer' : 'Créer la station'}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

interface AssignAgentModalProps {
  station: Station | null;
  /** Station actuelle de chaque agent (id agent → station). */
  stationByAgent: Map<string, Station>;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (agentIds: string[]) => void;
}

/** Affecter un ou plusieurs agents existants à une station, en une fois. */
export function AssignAgentModal({ station, stationByAgent, isSubmitting, onClose, onSubmit }: AssignAgentModalProps) {
  const [agentIds, setAgentIds] = useState<string[]>([]);
  const agentsQuery = useQuery({ queryKey: ['collectors', 'list'], queryFn: listCollectors, enabled: Boolean(station) });

  useEffect(() => {
    if (station) setAgentIds([]);
  }, [station]);

  const agents = agentsQuery.data ?? [];
  const options = agents
    .filter((a) => a.status === 'active' && stationByAgent.get(a.id)?.id !== station?.id)
    .map((a) => {
      const current = stationByAgent.get(a.id);
      return {
        value: a.id,
        label: `${a.firstName} ${a.lastName} · ${roleLabels[a.role] ?? a.role}${current ? ` · ${current.name}` : ''}`,
      };
    });
  const nameOf = (id: string) => {
    const a = agents.find((x) => x.id === id);
    return a ? `${a.firstName} ${a.lastName}` : id;
  };
  const moving = agentIds
    .map((id) => ({ name: nameOf(id), from: stationByAgent.get(id) }))
    .filter((m): m is { name: string; from: Station } => Boolean(m.from));
  const count = agentIds.length;

  return (
    <Modal opened={Boolean(station)} onClose={onClose} title={`Affecter des agents · ${station?.name ?? ''}`}>
      <Stack>
        <MultiSelect
          label="Agents"
          description="Choisissez un ou plusieurs agents, puis validez une seule fois."
          placeholder={agentsQuery.isLoading ? 'Chargement…' : count ? 'Ajouter un autre agent' : 'Rechercher un agent'}
          searchable
          clearable
          hidePickedOptions
          maxDropdownHeight={260}
          data={options}
          value={agentIds}
          onChange={setAgentIds}
          nothingFoundMessage="Aucun agent actif"
        />
        {agentsQuery.error ? <Alert color="red">Liste des agents indisponible.</Alert> : null}
        {moving.length ? (
          <Alert color="orange">
            {moving.length === 1 ? 'Cet agent changera de station :' : 'Ces agents changeront de station :'}{' '}
            {moving.map((m) => `${m.name} (aujourd'hui à ${m.from.name})`).join(', ')}. Ils pointeront à {station?.name}.
          </Alert>
        ) : null}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Annuler
          </Button>
          <Button disabled={!count} loading={isSubmitting} onClick={() => count && onSubmit(agentIds)}>
            {count > 1 ? `Affecter ${count} agents` : 'Affecter'}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

interface AgentStationModalProps {
  agent: { id: string; name: string } | null;
  currentStationId: string | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (stationId: string | null) => void;
}

/** Depuis la liste des agents : choisir (ou retirer) la station de pointage. */
export function AgentStationModal({ agent, currentStationId, isSubmitting, onClose, onSubmit }: AgentStationModalProps) {
  const [stationId, setStationId] = useState<string | null>(null);
  const stationsQuery = useQuery({ queryKey: STATIONS_QUERY_KEY, queryFn: listStations, enabled: Boolean(agent) });

  useEffect(() => {
    if (agent) setStationId(currentStationId);
  }, [agent, currentStationId]);

  const groups = useMemo(() => {
    const byCommune = new Map<string, { value: string; label: string }[]>();
    for (const s of stationsQuery.data?.items ?? []) {
      if (s.status !== 'active' && s.id !== currentStationId) continue;
      const list = byCommune.get(s.commune) ?? [];
      // La commune dans le libellé : la recherche ne lit que les libellés.
      list.push({ value: s.id, label: `${s.name} · ${s.commune}${s.code ? ` · ${s.code}` : ''}` });
      byCommune.set(s.commune, list);
    }
    return [...byCommune.entries()].map(([group, items]) => ({ group, items }));
  }, [stationsQuery.data, currentStationId]);

  return (
    <Modal opened={Boolean(agent)} onClose={onClose} title={`Station de pointage · ${agent?.name ?? ''}`}>
      <Stack>
        <Select
          label="Station"
          placeholder={stationsQuery.isLoading ? 'Chargement…' : 'Aucune station'}
          searchable
          clearable
          data={groups}
          value={stationId}
          onChange={setStationId}
          nothingFoundMessage="Aucune station"
        />
        <Text size="xs" c="dimmed">
          L'agent pointe son arrivée et son départ depuis FlexMo Agent, sur place, à cette station. Videz le champ pour
          retirer l'affectation.
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Annuler
          </Button>
          <Button
            loading={isSubmitting}
            disabled={stationId === currentStationId}
            onClick={() => onSubmit(stationId)}
          >
            Enregistrer
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
