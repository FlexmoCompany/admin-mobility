import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ActionIcon, Group, Loader, Center, Table, Text, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconPencil } from '@tabler/icons-react';

import { formatNumber } from '@/shared/lib/format';
import { createVille, flattenVilles, getTerritory, renameVille } from '../api';
import { CrudShell, EmptyTable, NameModal } from './crud-shell';

export function VillesPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['territory'], queryFn: getTerritory });
  const rows = flattenVilles(query.data ?? []);

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['territory'] });
  const onError = (e: Error) =>
    notifications.show({ color: 'red', title: 'Erreur', message: e.message });

  const createMut = useMutation({
    mutationFn: () => createVille(name.trim()),
    onSuccess: () => {
      setOpen(false);
      setName('');
      refresh();
      notifications.show({ color: 'green', message: 'Ville créée' });
    },
    onError,
  });

  const renameMut = useMutation({
    mutationFn: () => renameVille(editingId!, name.trim()),
    onSuccess: () => {
      setEditingId(null);
      setName('');
      refresh();
      notifications.show({ color: 'green', message: 'Ville mise à jour' });
    },
    onError,
  });

  return (
    <>
      <CrudShell
        breadcrumb="Villes"
        title="Villes"
        description="Niveau racine du territoire. Chaque commune appartient à une ville."
        onAdd={() => {
          setEditingId(null);
          setName('');
          setOpen(true);
        }}
        addLabel="Ajouter une ville"
      >
        {query.isLoading ? (
          <Center p="xl">
            <Loader />
          </Center>
        ) : rows.length === 0 ? (
          <EmptyTable message="Aucune ville. Créez la première (ex. Abidjan)." />
        ) : (
          <Table.ScrollContainer minWidth={480}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Nom</Table.Th>
                  <Table.Th ta="right">Communes</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((v) => (
                  <Table.Tr key={v.id}>
                    <Table.Td>
                      <Text fw={600}>{v.name}</Text>
                    </Table.Td>
                    <Table.Td ta="right">{formatNumber(v.communesCount)}</Table.Td>
                    <Table.Td>
                      <Group justify="flex-end">
                        <Tooltip label="Renommer">
                          <ActionIcon
                            variant="subtle"
                            aria-label="Renommer"
                            onClick={() => {
                              setEditingId(v.id);
                              setName(v.name);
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
        title={editingId ? 'Renommer la ville' : 'Nouvelle ville'}
        name={name}
        onNameChange={setName}
        loading={createMut.isPending || renameMut.isPending}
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
