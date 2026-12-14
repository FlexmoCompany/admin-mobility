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
  createCommune,
  flattenCommunes,
  flattenVilles,
  getTerritory,
  renameCommune,
} from '../api';
import { CrudShell, EmptyTable, NameModal } from './crud-shell';

export function CommunesPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['territory'], queryFn: getTerritory });
  const villes = flattenVilles(query.data ?? []);
  const all = flattenCommunes(query.data ?? []);

  const [villeFilter, setVilleFilter] = useState<string | null>(null);
  const rows = useMemo(
    () => (villeFilter ? all.filter((c) => c.villeId === villeFilter) : all),
    [all, villeFilter]
  );

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [villeId, setVilleId] = useState<string | null>(null);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['territory'] });
  const onError = (e: Error) =>
    notifications.show({ color: 'red', title: 'Erreur', message: e.message });

  const createMut = useMutation({
    mutationFn: () => createCommune(villeId!, name.trim()),
    onSuccess: () => {
      setOpen(false);
      setName('');
      refresh();
      notifications.show({ color: 'green', message: 'Commune créée' });
    },
    onError,
  });

  const renameMut = useMutation({
    mutationFn: () => renameCommune(editingId!, name.trim()),
    onSuccess: () => {
      setEditingId(null);
      setOpen(false);
      setName('');
      refresh();
      notifications.show({ color: 'green', message: 'Commune mise à jour' });
    },
    onError,
  });

  const villeOptions = villes.map((v) => ({ value: v.id, label: v.name }));

  return (
    <>
      <CrudShell
        breadcrumb="Communes"
        title="Communes"
        description="Chaque commune est rattachée à une seule ville."
        onAdd={() => {
          setEditingId(null);
          setName('');
          setVilleId(villeFilter);
          setOpen(true);
        }}
        addLabel="Ajouter une commune"
        filters={
          <Select
            label="Filtrer par ville"
            placeholder="Toutes les villes"
            data={villeOptions}
            value={villeFilter}
            onChange={setVilleFilter}
            clearable
            searchable
            maw={320}
          />
        }
      >
        {query.isLoading ? (
          <Center p="xl">
            <Loader />
          </Center>
        ) : rows.length === 0 ? (
          <EmptyTable
            message={
              villes.length === 0
                ? 'Créez d’abord une ville.'
                : 'Aucune commune. Ajoutez-en une pour cette ville.'
            }
          />
        ) : (
          <Table.ScrollContainer minWidth={640}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Nom</Table.Th>
                  <Table.Th>Ville</Table.Th>
                  <Table.Th ta="right">Zones</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((c) => (
                  <Table.Tr key={c.id}>
                    <Table.Td>
                      <Text fw={600}>{c.name}</Text>
                    </Table.Td>
                    <Table.Td>{c.villeName}</Table.Td>
                    <Table.Td ta="right">{formatNumber(c.zonesCount)}</Table.Td>
                    <Table.Td>
                      <Group justify="flex-end">
                        <Tooltip label="Renommer">
                          <ActionIcon
                            variant="subtle"
                            aria-label="Renommer"
                            onClick={() => {
                              setEditingId(c.id);
                              setName(c.name);
                              setVilleId(c.villeId);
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
        title={editingId ? 'Renommer la commune' : 'Nouvelle commune'}
        name={name}
        onNameChange={setName}
        parentField={
          editingId ? (
            <Text size="sm" c="dimmed">
              Ville : {villes.find((v) => v.id === villeId)?.name ?? '—'}
            </Text>
          ) : (
            <Select
              label="Ville"
              placeholder="Choisir une ville"
              data={villeOptions}
              value={villeId}
              onChange={setVilleId}
              searchable
              required
              nothingFoundMessage="Aucune ville"
            />
          )
        }
        loading={createMut.isPending || renameMut.isPending}
        invalid={!editingId && !villeId}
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
