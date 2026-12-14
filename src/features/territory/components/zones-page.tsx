import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActionIcon,
  Center,
  Group,
  Loader,
  Select,
  Table,
  Text,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconPencil } from '@tabler/icons-react';

import { formatNumber } from '@/shared/lib/format';
import {
  createZone,
  flattenCommunes,
  flattenVilles,
  flattenZones,
  getTerritory,
  renameZone,
} from '../api';
import { CrudShell, EmptyTable, NameModal } from './crud-shell';

export function ZonesPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['territory'], queryFn: getTerritory });
  const villes = flattenVilles(query.data ?? []);
  const communes = flattenCommunes(query.data ?? []);
  const all = flattenZones(query.data ?? []);

  const [villeFilter, setVilleFilter] = useState<string | null>(null);
  const [communeFilter, setCommuneFilter] = useState<string | null>(null);

  const communeOptions = useMemo(
    () =>
      communes
        .filter((c) => !villeFilter || c.villeId === villeFilter)
        .map((c) => ({ value: c.id, label: `${c.name} (${c.villeName})` })),
    [communes, villeFilter]
  );

  const rows = useMemo(() => {
    let list = all;
    if (communeFilter) list = list.filter((z) => z.communeId === communeFilter);
    else if (villeFilter) list = list.filter((z) => z.villeId === villeFilter);
    return list;
  }, [all, communeFilter, villeFilter]);

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [communeId, setCommuneId] = useState<string | null>(null);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['territory'] });
  const onError = (e: Error) =>
    notifications.show({ color: 'red', title: 'Erreur', message: e.message });

  const createMut = useMutation({
    mutationFn: () => createZone(communeId!, name.trim()),
    onSuccess: () => {
      setOpen(false);
      setName('');
      refresh();
      notifications.show({ color: 'green', message: 'Zone créée' });
    },
    onError,
  });

  const renameMut = useMutation({
    mutationFn: () => renameZone(editingId!, name.trim()),
    onSuccess: () => {
      setEditingId(null);
      setOpen(false);
      setName('');
      refresh();
      notifications.show({ color: 'green', message: 'Zone mise à jour' });
    },
    onError,
  });

  return (
    <>
      <CrudShell
        breadcrumb="Zones"
        title="Zones"
        description="Tout agent est rattaché à une zone. Les stands d’une zone servent aux collecteurs et mixtes."
        onAdd={() => {
          setEditingId(null);
          setName('');
          setCommuneId(communeFilter);
          setOpen(true);
        }}
        addLabel="Ajouter une zone"
        filters={
          <Group grow align="flex-end">
            <Select
              label="Ville"
              placeholder="Toutes"
              data={villes.map((v) => ({ value: v.id, label: v.name }))}
              value={villeFilter}
              onChange={(v) => {
                setVilleFilter(v);
                setCommuneFilter(null);
              }}
              clearable
              searchable
            />
            <Select
              label="Commune"
              placeholder="Toutes"
              data={communeOptions}
              value={communeFilter}
              onChange={setCommuneFilter}
              clearable
              searchable
            />
          </Group>
        }
      >
        {query.isLoading ? (
          <Center p="xl">
            <Loader />
          </Center>
        ) : rows.length === 0 ? (
          <EmptyTable
            message={
              communes.length === 0
                ? 'Créez d’abord une commune.'
                : 'Aucune zone. Ajoutez-en une pour la commune choisie.'
            }
          />
        ) : (
          <Table.ScrollContainer minWidth={780}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Nom</Table.Th>
                  <Table.Th>Commune</Table.Th>
                  <Table.Th ta="right">Stands</Table.Th>
                  <Table.Th ta="right">Agents</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((z) => (
                  <Table.Tr key={z.id}>
                    <Table.Td>
                      <Text fw={600}>{z.name}</Text>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">{z.communeName}</Text>
                      <Text size="xs" c="dimmed">
                        {z.villeName}
                      </Text>
                    </Table.Td>
                    <Table.Td ta="right">{formatNumber(z.standsCount)}</Table.Td>
                    <Table.Td ta="right">
                      <Text size="sm" fw={600}>
                        {formatNumber(z.agents.total)}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {z.agents.recruiter} rec. · {z.agents.collector} col. · {z.agents.mixte} mix.
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <Group justify="flex-end">
                        <Tooltip label="Renommer">
                          <ActionIcon
                            variant="subtle"
                            aria-label="Renommer"
                            onClick={() => {
                              setEditingId(z.id);
                              setName(z.name);
                              setCommuneId(z.communeId);
                              setOpen(true);
                            }}
                          >
                            <IconPencil size={18} />
                          </ActionIcon>
                        </Tooltip>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </CrudShell>

      <NameModal
        opened={open}
        title={editingId ? 'Renommer la zone' : 'Nouvelle zone'}
        name={name}
        onNameChange={setName}
        parentField={
          editingId ? (
            <Text size="sm" c="dimmed">
              Commune :{' '}
              {communes.find((c) => c.id === communeId)
                ? `${communes.find((c) => c.id === communeId)!.name} (${communes.find((c) => c.id === communeId)!.villeName})`
                : '—'}
            </Text>
          ) : (
            <Select
              label="Commune"
              placeholder="Choisir une commune"
              data={communes.map((c) => ({
                value: c.id,
                label: `${c.name} (${c.villeName})`,
              }))}
              value={communeId}
              onChange={setCommuneId}
              searchable
              required
              nothingFoundMessage="Aucune commune"
            />
          )
        }
        loading={createMut.isPending || renameMut.isPending}
        invalid={!editingId && !communeId}
        onClose={() => {
          setOpen(false);
          setEditingId(null);
        }}
        onSubmit={() => (editingId ? renameMut.mutate() : createMut.mutate())}
        submitLabel={editingId ? 'Enregistrer' : 'Créer'}
      />
    </>
  );
}
