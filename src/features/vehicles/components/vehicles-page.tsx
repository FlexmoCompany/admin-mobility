import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ActionIcon, Button, Group, Menu, Select, Stack, Table, Text, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconDots,
  IconEdit,
  IconPlus,
  IconSearch,
  IconTrash,
  IconUserMinus,
  IconUserPlus,
} from '@tabler/icons-react';

import { listDrivers } from '@/features/drivers/api/drivers-api';
import type { DriverRecord } from '@/features/drivers/types';
import { listPartners } from '@/features/partners/api/partners-api';
import { formatDateTime, formatNumber } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { ConfirmModal } from '@/shared/ui/confirm-modal';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { TableCard } from '@/shared/ui/table-card';

import {
  assignVehicleDriver,
  createVehicle,
  deleteVehicle,
  getVehiclesStats,
  listVehicles,
  unassignVehicleDriver,
  updateVehicle,
  updateVehicleStatus,
} from '../api/vehicles-api';
import { VehicleAssignmentModal } from './vehicle-assignment-modal';
import { VehicleFormModal } from './vehicle-form-modal';
import type {
  CreateVehiclePayload,
  ListVehiclesParams,
  UpdateVehiclePayload,
  VehicleFuelType,
  VehicleRecord,
  VehicleStatus,
} from '../types';

const statusFilterOptions = [
  { value: '', label: 'Tous les statuts' },
  { value: 'available', label: 'Disponible' },
  { value: 'assigned', label: 'Assigné' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'out_of_service', label: 'Hors service' },
];

const fuelTypeFilterOptions = [
  { value: '', label: 'Tous les carburants' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'gasoline', label: 'Essence' },
  { value: 'electric', label: 'Électrique' },
  { value: 'hybrid', label: 'Hybride' },
];

const toneByStatus: Record<VehicleStatus, Tone> = {
  available: 'success',
  assigned: 'info',
  maintenance: 'warning',
  out_of_service: 'error',
};

const labelByStatus: Record<VehicleStatus, string> = {
  available: 'Disponible',
  assigned: 'Assigné',
  maintenance: 'Maintenance',
  out_of_service: 'Hors service',
};

const formatFuelType = (value?: VehicleFuelType) => {
  switch (value) {
    case 'diesel':
      return 'Diesel';
    case 'gasoline':
      return 'Essence';
    case 'electric':
      return 'Électrique';
    case 'hybrid':
      return 'Hybride';
    default:
      return '-';
  }
};

const buildVehicleLabel = (vehicle: VehicleRecord) =>
  [vehicle.make, vehicle.model, vehicle.year].filter(Boolean).join(' ') || vehicle.reference || 'Véhicule';

const buildDriverLabel = (driver?: VehicleRecord['assignedDriver'] | null) =>
  driver ? [driver.firstName, driver.lastName].filter(Boolean).join(' ') || driver.reference || '-' : '-';

type ConfirmAction =
  | { type: 'delete'; vehicle: VehicleRecord }
  | { type: 'status'; vehicle: VehicleRecord; nextStatus: VehicleStatus };

const describeConfirmAction = (action: ConfirmAction | null) => {
  if (!action) {
    return { title: '', body: '', confirmLabel: '' };
  }

  if (action.type === 'delete') {
    return {
      title: 'Supprimer le véhicule',
      body: 'Le véhicule sera retiré du parc (suppression logique).',
      confirmLabel: 'Supprimer',
    };
  }

  return {
    title: 'Changer le statut',
    body: `Le statut passera à « ${labelByStatus[action.nextStatus]} ».`,
    confirmLabel: 'Mettre à jour',
  };
};

export function VehiclesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [status, setStatus] = useState<'' | VehicleStatus>('');
  const [fuelType, setFuelType] = useState<'' | VehicleFuelType>('');
  const [companyRef, setCompanyRef] = useState('');
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleRecord | null>(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [assignmentVehicle, setAssignmentVehicle] = useState<VehicleRecord | null>(null);

  const partnersQuery = useQuery({
    queryKey: ['partners', 'options', 'vehicles'],
    queryFn: async () => {
      const response = await listPartners({ page: 1, limit: 100 });
      return response.companies ?? [];
    },
  });

  const partnerOptions = useMemo(
    () => [
      { value: '', label: 'Tous les partenaires' },
      ...(partnersQuery.data ?? []).map((partner) => ({
        value: partner.reference,
        label: partner.companyInfos?.name || partner.reference,
      })),
    ],
    [partnersQuery.data]
  );

  const listParams: ListVehiclesParams = useMemo(
    () => ({
      page,
      limit: 10,
      searchTerm,
      status,
      fuelType,
      companyRef,
    }),
    [companyRef, fuelType, page, searchTerm, status]
  );

  const vehiclesQuery = useQuery({
    queryKey: ['vehicles', listParams],
    queryFn: async () => {
      const response = await listVehicles(listParams);
      if (!response.success) {
        throw new Error('Chargement des véhicules impossible.');
      }
      return response.data;
    },
  });

  const statsQuery = useQuery({
    queryKey: ['vehicles', 'stats', companyRef],
    queryFn: async () => {
      const response = await getVehiclesStats(companyRef);
      if (!response.success) {
        throw new Error('Chargement des statistiques véhicules impossible.');
      }
      return response.data;
    },
  });

  const driversQuery = useQuery({
    queryKey: ['drivers', 'assignment', assignmentVehicle?.company?.reference],
    queryFn: async () => {
      const response = await listDrivers({
        page: 1,
        limit: 100,
        companyRef: assignmentVehicle?.company?.reference ?? '',
        status: 'active',
      });
      if (!response.success) {
        throw new Error('Chargement des conducteurs impossible.');
      }
      return response.data.drivers;
    },
    enabled: Boolean(assignmentVehicle?.company?.reference),
    retry: false,
  });

  const refreshVehicles = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ['vehicles'] }),
      queryClient.invalidateQueries({ queryKey: ['partners'] }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: async (payload: CreateVehiclePayload) => {
      const response = await createVehicle(payload);
      if (!response.success) {
        throw new Error(response.message || 'Création véhicule impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      setIsFormModalOpen(false);
      setSelectedVehicle(null);
      notifications.show({
        color: 'green',
        title: 'Véhicule ajouté',
        message: response.message || 'Le véhicule a bien été créé.',
      });
      refreshVehicles();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Création impossible',
        message: error instanceof Error ? error.message : 'Le véhicule n’a pas pu être créé.',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ vehicleId, payload }: { vehicleId: string; payload: UpdateVehiclePayload }) => {
      const response = await updateVehicle(vehicleId, payload);
      if (!response.success) {
        throw new Error(response.message || 'Mise à jour véhicule impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      setIsFormModalOpen(false);
      setSelectedVehicle(null);
      notifications.show({
        color: 'green',
        title: 'Véhicule mis à jour',
        message: response.message || 'Les informations du véhicule ont été mises à jour.',
      });
      refreshVehicles();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Mise à jour impossible',
        message: error instanceof Error ? error.message : 'La mise à jour du véhicule a échoué.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (vehicleId: string) => {
      const response = await deleteVehicle(vehicleId);
      if (!response.success) {
        throw new Error(response.message || 'Suppression véhicule impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      setConfirmAction(null);
      notifications.show({
        color: 'green',
        title: 'Véhicule supprimé',
        message: response.message || 'Le véhicule a été retiré du parc.',
      });
      refreshVehicles();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Suppression impossible',
        message: error instanceof Error ? error.message : 'Le véhicule n’a pas pu être supprimé.',
      });
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ vehicleId, nextStatus }: { vehicleId: string; nextStatus: VehicleStatus }) => {
      const response = await updateVehicleStatus(vehicleId, nextStatus);
      if (!response.success) {
        throw new Error(response.message || 'Changement de statut impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      setConfirmAction(null);
      notifications.show({
        color: 'green',
        title: 'Statut mis à jour',
        message: response.message || 'Le statut du véhicule a été modifié.',
      });
      refreshVehicles();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Action impossible',
        message: error instanceof Error ? error.message : 'Le statut n’a pas pu être modifié.',
      });
    },
  });

  const assignMutation = useMutation({
    mutationFn: async ({ vehicleId, driverId }: { vehicleId: string; driverId: string }) => {
      const response = await assignVehicleDriver(vehicleId, driverId);
      if (!response.success) {
        throw new Error(response.message || 'Affectation impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      notifications.show({
        color: 'green',
        title: 'Conducteur affecté',
        message: response.message || 'Le conducteur a été affecté au véhicule.',
      });
      setAssignmentVehicle(null);
      refreshVehicles();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Affectation impossible',
        message: error instanceof Error ? error.message : 'Le conducteur n’a pas pu être affecté.',
      });
    },
  });

  const unassignMutation = useMutation({
    mutationFn: async (vehicleId: string) => {
      const response = await unassignVehicleDriver(vehicleId);
      if (!response.success) {
        throw new Error(response.message || 'Retrait impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      notifications.show({
        color: 'green',
        title: 'Conducteur retiré',
        message: response.message || 'Le conducteur a été retiré du véhicule.',
      });
      setAssignmentVehicle(null);
      refreshVehicles();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Retrait impossible',
        message: error instanceof Error ? error.message : 'Le conducteur n’a pas pu être retiré.',
      });
    },
  });

  const vehicles = vehiclesQuery.data?.vehicles ?? [];
  const pagination = vehiclesQuery.data?.pagination;
  const stats = statsQuery.data;
  const confirmCopy = describeConfirmAction(confirmAction);
  const isWorking =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending ||
    statusMutation.isPending ||
    assignMutation.isPending ||
    unassignMutation.isPending;

  const handleConfirm = async () => {
    if (!confirmAction) {
      return;
    }

    if (confirmAction.type === 'delete') {
      await deleteMutation.mutateAsync(confirmAction.vehicle._id);
      return;
    }

    await statusMutation.mutateAsync({
      vehicleId: confirmAction.vehicle._id,
      nextStatus: confirmAction.nextStatus,
    });
  };

  return (
    <Stack gap="lg">
      <PageHeader
        title="Véhicules"
        context="Opérations flotte"
        actions={
          <Button
            leftSection={<IconPlus size={16} />}
            onClick={() => {
              setModalMode('create');
              setSelectedVehicle(null);
              setIsFormModalOpen(true);
            }}
          >
            Ajouter un véhicule
          </Button>
        }
      />

      <KpiGrid>
        <KpiCard label="Véhicules suivis" value={formatNumber(stats?.total)} />
        <KpiCard label="Assignés" value={formatNumber(stats?.assigned)} tone="info" />
        <KpiCard label="Disponibles" value={formatNumber(stats?.available)} tone="success" />
        <KpiCard
          label="Maintenance / hors service"
          value={stats ? formatNumber((stats.maintenance ?? 0) + (stats.out_of_service ?? 0)) : '—'}
          tone="warning"
        />
      </KpiGrid>

      <TableCard
        minWidth={900}
        loading={vehiclesQuery.isLoading}
        empty={vehicles.length === 0}
        emptyMessage="Aucun véhicule trouvé."
        error={vehiclesQuery.isError ? 'Chargement des véhicules impossible.' : null}
        pagination={
          pagination
            ? {
                page,
                limit: pagination.limit ?? 10,
                total: pagination.total,
                totalPages: pagination.totalPages || 1,
                noun: 'véhicules',
                onChange: setPage,
              }
            : undefined
        }
        toolbar={
          <>
            <TextInput
              aria-label="Rechercher un véhicule"
              placeholder="Rechercher par référence, plaque, VIN..."
              leftSection={<IconSearch size={16} />}
              w={300}
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.currentTarget.value);
                setPage(1);
              }}
            />
            <Select
              aria-label="Filtrer par partenaire"
              data={partnerOptions}
              value={companyRef}
              w={240}
              onChange={(value) => {
                setCompanyRef(value ?? '');
                setPage(1);
              }}
              searchable
            />
            <Select
              aria-label="Filtrer par statut"
              data={statusFilterOptions}
              value={status}
              w={180}
              onChange={(value) => {
                setStatus((value as VehicleStatus | null) ?? '');
                setPage(1);
              }}
            />
            <Select
              aria-label="Filtrer par carburant"
              data={fuelTypeFilterOptions}
              value={fuelType}
              w={190}
              onChange={(value) => {
                setFuelType((value as VehicleFuelType | null) ?? '');
                setPage(1);
              }}
            />
          </>
        }
      >
        <Table horizontalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Véhicule</Table.Th>
              <Table.Th>Immatriculation</Table.Th>
              <Table.Th>Carburant</Table.Th>
              <Table.Th>Conducteur</Table.Th>
              <Table.Th>Statut</Table.Th>
              <Table.Th ta="right">Kilométrage</Table.Th>
              <Table.Th>Mise à jour</Table.Th>
              <Table.Th ta="right">Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {vehicles.map((vehicle) => (
              <Table.Tr key={vehicle._id}>
                <Table.Td>
                  <Text fw={500} size="md">
                    {buildVehicleLabel(vehicle)}
                  </Text>
                  <Text size="sm" c="dimmed">
                    {vehicle.reference || '—'}
                  </Text>
                </Table.Td>
                <Table.Td>{vehicle.licensePlate || '—'}</Table.Td>
                <Table.Td>{formatFuelType(vehicle.fuelType)}</Table.Td>
                <Table.Td>{buildDriverLabel(vehicle.assignedDriver)}</Table.Td>
                <Table.Td>
                  <StatusBadge tone={toneByStatus[vehicle.status ?? 'available']}>
                    {labelByStatus[vehicle.status ?? 'available']}
                  </StatusBadge>
                </Table.Td>
                <Table.Td ta="right">{formatNumber(vehicle.mileage ?? 0)} km</Table.Td>
                <Table.Td>{formatDateTime(vehicle.updatedAt)}</Table.Td>
                <Table.Td>
                  <Group gap="xs" wrap="nowrap" justify="flex-end">
                    <Button size="xs" variant="default" onClick={() => navigate(`/vehicles/${vehicle._id}`)}>
                      Fiche
                    </Button>
                    <Menu position="bottom-end" width={230}>
                      <Menu.Target>
                        <ActionIcon variant="subtle" color="gray" aria-label="Autres actions">
                          <IconDots size={16} />
                        </ActionIcon>
                      </Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Item
                          leftSection={<IconEdit size={15} />}
                          onClick={() => {
                            setModalMode('edit');
                            setSelectedVehicle(vehicle);
                            setIsFormModalOpen(true);
                          }}
                        >
                          Modifier
                        </Menu.Item>
                        <Menu.Item
                          leftSection={
                            vehicle.assignedDriver ? <IconUserMinus size={15} /> : <IconUserPlus size={15} />
                          }
                          onClick={() => setAssignmentVehicle(vehicle)}
                        >
                          Affecter ou retirer un conducteur
                        </Menu.Item>
                        <Menu.Divider />
                        <Menu.Item
                          color="red"
                          leftSection={<IconTrash size={15} />}
                          onClick={() => setConfirmAction({ type: 'delete', vehicle })}
                        >
                          Supprimer le véhicule
                        </Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </TableCard>

      <VehicleFormModal
        opened={isFormModalOpen}
        mode={modalMode}
        vehicle={selectedVehicle}
        partners={partnersQuery.data ?? []}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={() => setIsFormModalOpen(false)}
        onSubmit={async (payload) => {
          if (modalMode === 'create') {
            await createMutation.mutateAsync(payload as CreateVehiclePayload);
            return;
          }

          if (!selectedVehicle) {
            return;
          }

          await updateMutation.mutateAsync({
            vehicleId: selectedVehicle._id,
            payload: payload as UpdateVehiclePayload,
          });
        }}
      />

      <VehicleAssignmentModal
        opened={Boolean(assignmentVehicle)}
        drivers={(driversQuery.data ?? []) as DriverRecord[]}
        currentDriverId={assignmentVehicle?.assignedDriver?._id ?? null}
        isSubmitting={assignMutation.isPending || unassignMutation.isPending}
        onClose={() => setAssignmentVehicle(null)}
        onAssign={async (driverId) => {
          if (!assignmentVehicle) {
            return;
          }
          await assignMutation.mutateAsync({ vehicleId: assignmentVehicle._id, driverId });
        }}
        onUnassign={async () => {
          if (!assignmentVehicle) {
            return;
          }
          await unassignMutation.mutateAsync(assignmentVehicle._id);
        }}
      />

      <ConfirmModal
        opened={Boolean(confirmAction)}
        title={confirmCopy.title}
        body={confirmCopy.body}
        confirmLabel={confirmCopy.confirmLabel}
        danger={confirmAction?.type === 'delete'}
        loading={isWorking}
        onConfirm={() => void handleConfirm()}
        onClose={() => setConfirmAction(null)}
      />
    </Stack>
  );
}
