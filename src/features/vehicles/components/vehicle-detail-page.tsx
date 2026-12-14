import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ActionIcon, Alert, Button, Grid, Group, Menu, Stack, Table, Text, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconCheck,
  IconDots,
  IconEdit,
  IconPlus,
  IconTrash,
  IconUserMinus,
  IconUserPlus,
} from '@tabler/icons-react';

import { listDrivers } from '@/features/drivers/api/drivers-api';
import type { DriverRecord } from '@/features/drivers/types';
import { listPartners } from '@/features/partners/api/partners-api';
import { formatDate, formatNumber, formatXof } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { ConfirmModal } from '@/shared/ui/confirm-modal';
import { PageHeader } from '@/shared/ui/page-header';
import { InfoList, SectionCard } from '@/shared/ui/section-card';
import { TableCard } from '@/shared/ui/table-card';

import {
  assignVehicleDriver,
  completeVehicleMaintenanceTask,
  createVehicleMaintenanceTask,
  deleteVehicleMaintenanceTask,
  getVehicleById,
  listVehicleMaintenanceTasks,
  unassignVehicleDriver,
  updateVehicle,
  updateVehicleMaintenanceTask,
  updateVehicleStatus,
} from '../api/vehicles-api';
import { MaintenanceTaskModal } from './maintenance-task-modal';
import { VehicleAssignmentModal } from './vehicle-assignment-modal';
import { VehicleFormModal } from './vehicle-form-modal';
import type {
  CreateMaintenanceTaskPayload,
  MaintenanceTaskRecord,
  UpdateMaintenanceTaskPayload,
  UpdateVehiclePayload,
  VehicleFuelType,
  VehicleRecord,
  VehicleStatus,
} from '../types';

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

const toneByTaskStatus: Record<NonNullable<MaintenanceTaskRecord['status']>, Tone> = {
  pending: 'warning',
  scheduled: 'info',
  in_progress: 'info',
  completed: 'success',
  cancelled: 'neutral',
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

const buildVehicleLabel = (vehicle?: VehicleRecord | null) =>
  vehicle ? [vehicle.make, vehicle.model, vehicle.year].filter(Boolean).join(' ') || vehicle.reference || '-' : '-';

const buildDriverLabel = (driver?: VehicleRecord['assignedDriver'] | null) =>
  driver ? [driver.firstName, driver.lastName].filter(Boolean).join(' ') || driver.reference || '-' : '-';

const formatTaskType = (value?: MaintenanceTaskRecord['type']) => {
  switch (value) {
    case 'oil_change':
      return 'Vidange';
    case 'tire_rotation':
      return 'Pneus';
    case 'brake_check':
      return 'Freins';
    case 'inspection':
      return 'Inspection';
    case 'repair':
      return 'Réparation';
    case 'other':
      return 'Autre';
    default:
      return '-';
  }
};

const formatTaskStatus = (value?: MaintenanceTaskRecord['status']) => {
  switch (value) {
    case 'pending':
      return 'En attente';
    case 'scheduled':
      return 'Planifié';
    case 'in_progress':
      return 'En cours';
    case 'completed':
      return 'Terminé';
    case 'cancelled':
      return 'Annulé';
    default:
      return '-';
  }
};

type ConfirmAction =
  | { type: 'status'; nextStatus: VehicleStatus }
  | { type: 'completeTask'; task: MaintenanceTaskRecord }
  | { type: 'deleteTask'; task: MaintenanceTaskRecord };

const describeConfirmAction = (action: ConfirmAction | null) => {
  if (!action) {
    return { title: '', body: '', confirmLabel: '' };
  }

  if (action.type === 'status') {
    return { title: 'Changer le statut', body: `Le statut passera à « ${labelByStatus[action.nextStatus]} ».`, confirmLabel: 'Mettre à jour' };
  }

  if (action.type === 'deleteTask') {
    return { title: 'Supprimer la tâche', body: 'La tâche de maintenance sera supprimée.', confirmLabel: 'Supprimer' };
  }

  return { title: 'Compléter la tâche', body: 'La tâche passera au statut terminé.', confirmLabel: 'Compléter' };
};

export function VehicleDetailPage() {
  const queryClient = useQueryClient();
  const { vehicleId = '' } = useParams();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [taskModalMode, setTaskModalMode] = useState<'create' | 'edit'>('create');
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<MaintenanceTaskRecord | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [tasksPage, setTasksPage] = useState(1);

  const vehicleQuery = useQuery({
    queryKey: ['vehicles', vehicleId, 'detail'],
    queryFn: async () => {
      const response = await getVehicleById(vehicleId);
      if (!response.success || !response.data?.vehicle) {
        throw new Error('Chargement du véhicule impossible.');
      }
      return response.data;
    },
    enabled: Boolean(vehicleId),
    retry: false,
  });

  const tasksQuery = useQuery({
    queryKey: ['vehicles', vehicleId, 'maintenance', tasksPage],
    queryFn: async () => {
      const response = await listVehicleMaintenanceTasks(vehicleId, tasksPage, 10);
      if (!response.success) {
        throw new Error('Chargement des tâches de maintenance impossible.');
      }
      return response.data;
    },
    enabled: Boolean(vehicleId),
    retry: false,
  });

  const partnersQuery = useQuery({
    queryKey: ['partners', 'options', 'vehicle-detail'],
    queryFn: async () => {
      const response = await listPartners({ page: 1, limit: 100 });
      return response.companies ?? [];
    },
  });

  const driversQuery = useQuery({
    queryKey: ['drivers', 'assignment', vehicleQuery.data?.vehicle.company?.reference],
    queryFn: async () => {
      const response = await listDrivers({
        page: 1,
        limit: 100,
        companyRef: vehicleQuery.data?.vehicle.company?.reference ?? '',
        status: 'active',
      });
      if (!response.success) {
        throw new Error('Chargement des conducteurs impossible.');
      }
      return response.data.drivers;
    },
    enabled: Boolean(vehicleQuery.data?.vehicle.company?.reference) && assignmentOpen,
    retry: false,
  });

  const refreshVehicle = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ['vehicles'] }),
      queryClient.invalidateQueries({ queryKey: ['drivers'] }),
    ]);
  };

  const updateMutation = useMutation({
    mutationFn: async (payload: UpdateVehiclePayload) => {
      const response = await updateVehicle(vehicleId, payload);
      if (!response.success) {
        throw new Error(response.message || 'Mise à jour véhicule impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      setIsEditModalOpen(false);
      notifications.show({
        color: 'green',
        title: 'Véhicule mis à jour',
        message: response.message || 'Les informations du véhicule ont été mises à jour.',
      });
      refreshVehicle();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Mise à jour impossible',
        message: error instanceof Error ? error.message : 'La mise à jour du véhicule a échoué.',
      });
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (nextStatus: VehicleStatus) => {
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
      refreshVehicle();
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
    mutationFn: async (driverId: string) => {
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
      setAssignmentOpen(false);
      refreshVehicle();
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
    mutationFn: async () => {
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
      setAssignmentOpen(false);
      refreshVehicle();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Retrait impossible',
        message: error instanceof Error ? error.message : 'Le conducteur n’a pas pu être retiré.',
      });
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: async (payload: CreateMaintenanceTaskPayload) => {
      const response = await createVehicleMaintenanceTask(vehicleId, payload);
      if (!response.success) {
        throw new Error(response.message || 'Création tâche impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      setTaskModalOpen(false);
      setSelectedTask(null);
      notifications.show({
        color: 'green',
        title: 'Tâche ajoutée',
        message: response.message || 'La tâche de maintenance a été créée.',
      });
      refreshVehicle();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Création impossible',
        message: error instanceof Error ? error.message : 'La tâche de maintenance a échoué.',
      });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: async ({ taskId, payload }: { taskId: string; payload: UpdateMaintenanceTaskPayload }) => {
      const response = await updateVehicleMaintenanceTask(vehicleId, taskId, payload);
      if (!response.success) {
        throw new Error(response.message || 'Mise à jour tâche impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      setTaskModalOpen(false);
      setSelectedTask(null);
      notifications.show({
        color: 'green',
        title: 'Tâche mise à jour',
        message: response.message || 'La tâche de maintenance a été mise à jour.',
      });
      refreshVehicle();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Mise à jour impossible',
        message: error instanceof Error ? error.message : 'La mise à jour de la tâche a échoué.',
      });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const response = await deleteVehicleMaintenanceTask(vehicleId, taskId);
      if (!response.success) {
        throw new Error(response.message || 'Suppression tâche impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      setConfirmAction(null);
      notifications.show({
        color: 'green',
        title: 'Tâche supprimée',
        message: response.message || 'La tâche de maintenance a été supprimée.',
      });
      refreshVehicle();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Suppression impossible',
        message: error instanceof Error ? error.message : 'La tâche n’a pas pu être supprimée.',
      });
    },
  });

  const completeTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const response = await completeVehicleMaintenanceTask(vehicleId, taskId, {});
      if (!response.success) {
        throw new Error(response.message || 'Complétion impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      setConfirmAction(null);
      notifications.show({
        color: 'green',
        title: 'Tâche complétée',
        message: response.message || 'La tâche de maintenance est terminée.',
      });
      refreshVehicle();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Action impossible',
        message: error instanceof Error ? error.message : 'La tâche n’a pas pu être complétée.',
      });
    },
  });

  const vehicle = vehicleQuery.data?.vehicle;
  const maintenanceSummary = vehicleQuery.data?.maintenanceSummary;
  const tasks = tasksQuery.data?.tasks ?? [];
  const tasksPagination = tasksQuery.data?.pagination;
  const confirmCopy = describeConfirmAction(confirmAction);

  const nextStatus: VehicleStatus = useMemo(() => {
    if (!vehicle?.status) {
      return 'maintenance';
    }
    if (vehicle.status === 'available') return 'assigned';
    if (vehicle.status === 'assigned') return 'maintenance';
    if (vehicle.status === 'maintenance') return 'out_of_service';
    return 'available';
  }, [vehicle?.status]);

  const isWorking =
    updateMutation.isPending ||
    statusMutation.isPending ||
    assignMutation.isPending ||
    unassignMutation.isPending ||
    createTaskMutation.isPending ||
    updateTaskMutation.isPending ||
    deleteTaskMutation.isPending ||
    completeTaskMutation.isPending;

  const handleConfirm = async () => {
    if (!confirmAction) {
      return;
    }

    if (confirmAction.type === 'status') {
      await statusMutation.mutateAsync(confirmAction.nextStatus);
      return;
    }

    if (confirmAction.type === 'deleteTask') {
      await deleteTaskMutation.mutateAsync(confirmAction.task._id);
      return;
    }

    await completeTaskMutation.mutateAsync(confirmAction.task._id);
  };

  const back = { to: '/vehicles', label: 'Véhicules' };

  if (vehicleQuery.isLoading) {
    return (
      <Stack gap="lg">
        <PageHeader title="Véhicule" back={back} />
        <Text c="dimmed">Chargement du véhicule...</Text>
      </Stack>
    );
  }

  if (vehicleQuery.isError || !vehicle) {
    return (
      <Stack gap="lg">
        <PageHeader title="Véhicule" back={back} />
        <Alert color="red">Impossible de charger le détail de ce véhicule.</Alert>
      </Stack>
    );
  }

  const vehicleStatus = vehicle.status ?? 'available';

  return (
    <Stack gap="lg">
      <PageHeader
        title={buildVehicleLabel(vehicle)}
        back={back}
        status={<StatusBadge tone={toneByStatus[vehicleStatus]}>{labelByStatus[vehicleStatus]}</StatusBadge>}
        actions={
          <>
            <Tooltip label="Changer le statut du véhicule">
              <Button variant="default" onClick={() => setConfirmAction({ type: 'status', nextStatus })}>
                Statut
              </Button>
            </Tooltip>
            <Tooltip label="Affecter ou retirer un conducteur">
              <Button
                variant="default"
                leftSection={vehicle.assignedDriver ? <IconUserMinus size={16} /> : <IconUserPlus size={16} />}
                onClick={() => setAssignmentOpen(true)}
              >
                Conducteur
              </Button>
            </Tooltip>
            <Tooltip label="Modifier les informations du véhicule">
              <Button leftSection={<IconEdit size={16} />} onClick={() => setIsEditModalOpen(true)}>
                Modifier
              </Button>
            </Tooltip>
          </>
        }
      />

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <TableCard
            title="Maintenance"
            description={`${formatNumber(maintenanceSummary?.upcomingTasks ?? 0)} à venir, ${formatNumber(maintenanceSummary?.overdueTasks ?? 0)} en retard`}
            actions={
              <Tooltip label="Ajouter une tâche de maintenance">
                <Button
                  leftSection={<IconPlus size={16} />}
                  onClick={() => {
                    setTaskModalMode('create');
                    setSelectedTask(null);
                    setTaskModalOpen(true);
                  }}
                >
                  Ajouter
                </Button>
              </Tooltip>
            }
            minWidth={700}
            loading={tasksQuery.isLoading}
            empty={tasks.length === 0}
            emptyMessage="Aucune tâche de maintenance."
            error={tasksQuery.isError ? 'Chargement des tâches de maintenance impossible.' : null}
            pagination={
              tasksPagination
                ? {
                    page: tasksPage,
                    limit: tasksPagination.limit ?? 10,
                    total: tasksPagination.total,
                    totalPages: tasksPagination.totalPages || 1,
                    noun: 'tâches',
                    onChange: setTasksPage,
                  }
                : undefined
            }
          >
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Type</Table.Th>
                  <Table.Th>Description</Table.Th>
                  <Table.Th>Échéance</Table.Th>
                  <Table.Th>Statut</Table.Th>
                  <Table.Th ta="right">Coût estimé</Table.Th>
                  <Table.Th ta="right">Actions</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {tasks.map((task) => (
                  <Table.Tr key={task._id}>
                    <Table.Td>{formatTaskType(task.type)}</Table.Td>
                    <Table.Td>{task.description || '—'}</Table.Td>
                    <Table.Td>{formatDate(task.dueDate)}</Table.Td>
                    <Table.Td>
                      {task.status ? (
                        <StatusBadge tone={toneByTaskStatus[task.status]}>
                          {formatTaskStatus(task.status)}
                        </StatusBadge>
                      ) : (
                        '—'
                      )}
                    </Table.Td>
                    <Table.Td ta="right">{formatXof(task.estimatedCost)}</Table.Td>
                    <Table.Td>
                      <Group gap="xs" wrap="nowrap" justify="flex-end">
                        <Tooltip label="Modifier la tâche">
                          <Button
                            variant="default"
                            size="xs"
                            onClick={() => {
                              setTaskModalMode('edit');
                              setSelectedTask(task);
                              setTaskModalOpen(true);
                            }}
                          >
                            Modifier
                          </Button>
                        </Tooltip>
                        <Menu position="bottom-end" width={200}>
                          <Menu.Target>
                            <ActionIcon variant="subtle" color="gray" aria-label="Autres actions">
                              <IconDots size={16} />
                            </ActionIcon>
                          </Menu.Target>
                          <Menu.Dropdown>
                            <Menu.Item
                              leftSection={<IconCheck size={15} />}
                              disabled={task.status === 'completed'}
                              onClick={() => setConfirmAction({ type: 'completeTask', task })}
                            >
                              Compléter la tâche
                            </Menu.Item>
                            <Menu.Item
                              color="red"
                              leftSection={<IconTrash size={15} />}
                              onClick={() => setConfirmAction({ type: 'deleteTask', task })}
                            >
                              Supprimer la tâche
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
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack gap="lg">
            <SectionCard title="Informations véhicule">
              <InfoList
                rows={[
                  { label: 'Référence', value: vehicle.reference || '—' },
                  {
                    label: 'Partenaire',
                    value: vehicle.company?.companyInfos?.name || vehicle.company?.reference || '—',
                  },
                  { label: 'Immatriculation', value: vehicle.licensePlate || '—' },
                  { label: 'VIN', value: vehicle.vin || '—' },
                  { label: 'Carburant', value: formatFuelType(vehicle.fuelType) },
                  { label: 'Kilométrage', value: `${formatNumber(vehicle.mileage ?? 0)} km` },
                  { label: 'Créé le', value: formatDate(vehicle.createdAt) },
                ]}
              />
            </SectionCard>

            <SectionCard title="Conducteur assigné">
              {vehicle.assignedDriver ? (
                <InfoList
                  rows={[
                    { label: 'Nom', value: buildDriverLabel(vehicle.assignedDriver) },
                    { label: 'Référence', value: vehicle.assignedDriver.reference || '—' },
                    { label: 'Téléphone', value: vehicle.assignedDriver.phoneNumber || '—' },
                    { label: 'Email', value: vehicle.assignedDriver.email || '—' },
                  ]}
                />
              ) : (
                <Text c="dimmed">Aucun conducteur n’est actuellement assigné.</Text>
              )}
            </SectionCard>
          </Stack>
        </Grid.Col>
      </Grid>

      <VehicleFormModal
        opened={isEditModalOpen}
        mode="edit"
        vehicle={vehicle}
        partners={partnersQuery.data ?? []}
        isSubmitting={updateMutation.isPending}
        onClose={() => setIsEditModalOpen(false)}
        onSubmit={async (payload) => {
          await updateMutation.mutateAsync(payload as UpdateVehiclePayload);
        }}
      />

      <VehicleAssignmentModal
        opened={assignmentOpen}
        drivers={(driversQuery.data ?? []) as DriverRecord[]}
        currentDriverId={vehicle.assignedDriver?._id ?? null}
        isSubmitting={assignMutation.isPending || unassignMutation.isPending}
        onClose={() => setAssignmentOpen(false)}
        onAssign={async (driverId) => {
          await assignMutation.mutateAsync(driverId);
        }}
        onUnassign={async () => {
          await unassignMutation.mutateAsync();
        }}
      />

      <MaintenanceTaskModal
        opened={taskModalOpen}
        mode={taskModalMode}
        task={selectedTask}
        isSubmitting={createTaskMutation.isPending || updateTaskMutation.isPending}
        onClose={() => setTaskModalOpen(false)}
        onSubmit={async (payload) => {
          if (taskModalMode === 'create') {
            await createTaskMutation.mutateAsync(payload as CreateMaintenanceTaskPayload);
            return;
          }

          if (!selectedTask) {
            return;
          }

          await updateTaskMutation.mutateAsync({
            taskId: selectedTask._id,
            payload: payload as UpdateMaintenanceTaskPayload,
          });
        }}
      />

      <ConfirmModal
        opened={Boolean(confirmAction)}
        title={confirmCopy.title}
        body={confirmCopy.body}
        confirmLabel={confirmCopy.confirmLabel}
        danger={
          confirmAction?.type === 'deleteTask' ||
          (confirmAction?.type === 'status' && confirmAction.nextStatus === 'out_of_service')
        }
        loading={isWorking}
        onConfirm={() => void handleConfirm()}
        onClose={() => setConfirmAction(null)}
      />
    </Stack>
  );
}
