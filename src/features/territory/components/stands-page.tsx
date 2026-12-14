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
  UnstyledButton,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconPencil } from '@tabler/icons-react';

import { formatNumber } from '@/shared/lib/format';
import { StatusBadge } from '@/shared/ui/badges';
import {
  createStand,
  flattenStands,
  flattenZones,
  getTerritory,
  moneyXof,
  updateStand,
} from '../api';
import { CrudShell, EmptyTable, NameModal } from './crud-shell';

export function StandsPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['territory'], queryFn: getTerritory });
  const zones = flattenZones(query.data ?? []);
  const all = flattenStands(query.data ?? []);

  const [zoneFilter, setZoneFilter] = useState<string | null>(null);
  const rows = useMemo(
    () => (zoneFilter ? all.filter((s) => s.zoneId === zoneFilter) : all),
    [all, zoneFilter]
  );

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [zoneId, setZoneId] = useState<string | null>(null);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['territory'] });
  const onError = (e: Error) =>
    notifications.show({ color: 'red', title: 'Erreur', message: e.message });

  const createMut = useMutation({
    mutationFn: () => createStand(zoneId!, name.trim()),
    onSuccess: () => {
      setOpen(false);
      setName('');
      refresh();
      notifications.show({ color: 'green', message: 'Stand créé' });
    },
    onError,
  });

  const updateMut = useMutation({
    mutationFn: () => updateStand(editingId!, { name: name.trim(), zoneId: zoneId! }),
    onSuccess: () => {
      // Garder le stand visible si on filtrait sur l’ancienne zone.
      if (zoneFilter && zoneId && zoneFilter !== zoneId) setZoneFilter(zoneId);
      setEditingId(null);
      setOpen(false);
      setName('');
      refresh();
      notifications.show({ color: 'green', message: 'Stand mis à jour' });
    },
    onError,
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'inactive' }) =>
      updateStand(id, { status }),
    onSuccess: refresh,
    onError,
  });

  const zoneOptions = zones.map((z) => ({
    value: z.id,
    label: `${z.villeName} · ${z.communeName} · ${z.name}`,
  }));

  return (
    <>
      <CrudShell
        breadcrumb="Stands"
        title="Stands"
        description="Point de caisse d’un collecteur ou mixte. Le stand doit appartenir à la zone de l’agent."
        onAdd={() => {
          setEditingId(null);
          setName('');
          setZoneId(zoneFilter);
          setOpen(true);
        }}
        addLabel="Ajouter un stand"
        filters={
          <Select
            label="Filtrer par zone"
            placeholder="Toutes les zones"
            data={zoneOptions}
            value={zoneFilter}
            onChange={setZoneFilter}
            clearable
            searchable
            maw={420}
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
              zones.length === 0
                ? 'Créez d’abord une zone.'
                : 'Aucun stand. Ajoutez-en un pour la zone choisie.'
            }
          />
        ) : (
          <Table.ScrollContainer minWidth={900}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Nom</Table.Th>
                  <Table.Th>Zone</Table.Th>
                  <Table.Th>Statut</Table.Th>
                  <Table.Th ta="right">Agents</Table.Th>
                  <Table.Th ta="right">Espèces</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((s) => (
                  <Table.Tr key={s.id}>
                    <Table.Td>
                      <Text fw={600}>{s.name}</Text>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">{s.path}</Text>
                    </Table.Td>
                    <Table.Td>
                      <UnstyledButton
                        title={s.status === 'active' ? 'Désactiver le stand' : 'Activer le stand'}
                        onClick={() =>
                          statusMut.mutate({
                            id: s.id,
                            status: s.status === 'active' ? 'inactive' : 'active',
                          })
                        }
                      >
                        <StatusBadge
                          tone={s.status === 'active' ? 'success' : 'neutral'}
                          style={{ cursor: 'pointer' }}
                        >
                          {s.status === 'active' ? 'Actif' : 'Inactif'}
                        </StatusBadge>
                      </UnstyledButton>
                    </Table.Td>
                    <Table.Td ta="right">{formatNumber(s.agents)}</Table.Td>
                    <Table.Td ta="right">{moneyXof(s.cashOnHand)}</Table.Td>
                    <Table.Td>
                      <Group justify="flex-end">
                        <Tooltip label="Modifier">
                          <ActionIcon
                            variant="subtle"
                            aria-label="Modifier"
                            onClick={() => {
                              setEditingId(s.id);
                              setName(s.name);
                              setZoneId(s.zoneId);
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
        title={editingId ? 'Modifier le stand' : 'Nouveau stand'}
        name={name}
        onNameChange={setName}
        parentField={
          <Select
            label="Zone"
            description={
              zoneOptions.length < 2
                ? 'Créez une autre zone (Paramètres → Zones) pour pouvoir déplacer ce stand.'
                : 'Changer la zone déplace aussi les agents rattachés à ce stand.'
            }
            placeholder="Choisir une zone"
            data={zoneOptions}
            value={zoneId}
            onChange={setZoneId}
            searchable
            allowDeselect={false}
            required
            nothingFoundMessage="Aucune zone"
          />
        }
        loading={createMut.isPending || updateMut.isPending}
        invalid={!zoneId}
        onClose={() => {
          setOpen(false);
          setEditingId(null);
        }}
        onSubmit={() => (editingId ? updateMut.mutate() : createMut.mutate())}
        submitLabel={editingId ? 'Enregistrer' : 'Créer'}
      />
    </>
  );
}
