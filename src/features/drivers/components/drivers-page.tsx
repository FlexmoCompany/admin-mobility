import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActionIcon,
  Button,
  Group,
  Menu,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconCreditCard,
  IconDots,
  IconEdit,
  IconKey,
  IconPlus,
  IconSearch,
  IconUserCheck,
  IconUserOff,
} from '@tabler/icons-react';

import { formatDateTime, formatNumber } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { ConfirmModal } from '@/shared/ui/confirm-modal';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { TableCard } from '@/shared/ui/table-card';

import { useAuthStore } from '@/features/auth/auth-store';
import { listPartners } from '@/features/partners/api/partners-api';
import type { PartnerCompany } from '@/features/partners/types';

import {
  createDriver,
  getDriversStats,
  listDrivers,
  resetDriverPin,
  updateDriver,
  updateDriverFuelCard,
  updateDriverStatus,
} from '../api/drivers-api';
import { DriverFormModal } from './driver-form-modal';
import { DriverPinModal } from './driver-pin-modal';
import type {
  CreateDriverPayload,
  DriverRecord,
  DriverStatus,
  FuelCardStatus,
  UpdateDriverPayload,
} from '../types';
import { labelVehicleType } from '../types';

const statusFilterOptions = [
  {value: '', label: 'Tous les statuts'},
  {value: 'active', label: 'Actif'},
  {value: 'inactive', label: 'Inactif'},
  {value: 'suspended', label: 'Suspendu'},
];

const toneByStatus: Record<DriverStatus, Tone> = {
  active: 'success',
  inactive: 'neutral',
  suspended: 'error',
};

const labelByStatus: Record<DriverStatus, string> = {
  active: 'Actif',
  inactive: 'Inactif',
  suspended: 'Suspendu',
};

type ConfirmAction =
  | {type: 'status'; driver: DriverRecord; nextStatus: DriverStatus}
  | {type: 'fuelCard'; driver: DriverRecord; nextStatus: FuelCardStatus}
  | {type: 'resetPin'; driver: DriverRecord};

const buildDriverName = (driver: DriverRecord) =>
  [driver.firstName, driver.lastName].filter(Boolean).join(' ') || 'Conducteur sans nom';

const buildPartnerName = (company?: DriverRecord['company']) =>
  company?.companyInfos?.name || company?.reference || '-';

const getFuelCardStatus = (driver: DriverRecord): FuelCardStatus =>
  driver.fuelCardStatus || driver.fuelCard?.status || 'inactive';

const describeConfirmAction = (action: ConfirmAction | null) => {
  if (!action) {
    return {
      title: '',
      body: '',
      confirmLabel: '',
    };
  }

  if (action.type === 'status') {
    return {
      title: action.nextStatus === 'suspended' ? 'Suspendre le conducteur' : 'Réactiver le conducteur',
      body:
        action.nextStatus === 'suspended'
          ? 'Le conducteur ne pourra plus se connecter tant que son statut restera suspendu.'
          : 'Le conducteur retrouvera immédiatement son accès au service.',
      confirmLabel: action.nextStatus === 'suspended' ? 'Suspendre' : 'Réactiver',
    };
  }

  if (action.type === 'fuelCard') {
    return {
      title:
        action.nextStatus === 'active'
          ? 'Activer la carte carburant'
          : 'Désactiver la carte carburant',
      body:
        action.nextStatus === 'active'
          ? 'La carte carburant deviendra disponible pour les opérations du conducteur.'
          : 'La carte carburant sera indisponible jusqu’à une nouvelle activation.',
      confirmLabel: action.nextStatus === 'active' ? 'Activer' : 'Désactiver',
    };
  }

  return {
    title: 'Réinitialiser le code PIN',
    body: 'Un nouveau code PIN à 4 chiffres sera généré pour ce conducteur.',
    confirmLabel: 'Réinitialiser',
  };
};

export function DriversPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [status, setStatus] = useState<'' | DriverStatus>('');
  const [companyRef, setCompanyRef] = useState('');
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedDriver, setSelectedDriver] = useState<DriverRecord | null>(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const isSuperadmin = useAuthStore((state) => state.operator?.role === 'superadmin');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [pinDriver, setPinDriver] = useState<DriverRecord | null>(null);

  const driversQuery = useQuery({
    queryKey: ['drivers', page, searchTerm, status, companyRef],
    queryFn: async () => {
      const response = await listDrivers({
        page,
        limit: 10,
        searchTerm,
        status,
        companyRef,
      });

      if (!response.success) {
        throw new Error('Chargement des conducteurs impossible.');
      }

      return response.data;
    },
  });

  const statsQuery = useQuery({
    queryKey: ['drivers', 'stats'],
    queryFn: async () => {
      const response = await getDriversStats();
      if (!response.success) {
        throw new Error('Chargement des statistiques conducteurs impossible.');
      }

      return response.data;
    },
  });

  const partnersQuery = useQuery({
    queryKey: ['partners', 'options', 'drivers'],
    queryFn: async () => {
      const response = await listPartners({page: 1, limit: 100});
      return response.companies ?? [];
    },
  });

  const refreshDrivers = () => {
    void Promise.all([
      queryClient.invalidateQueries({queryKey: ['drivers']}),
      queryClient.invalidateQueries({queryKey: ['partners']}),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: async (payload: CreateDriverPayload) => {
      const response = await createDriver(payload);
      if (!response.success) {
        throw new Error(response.message || 'Création conducteur impossible.');
      }

      return response;
    },
    onSuccess: (response) => {
      setIsFormModalOpen(false);
      setSelectedDriver(null);
      notifications.show({
        color: 'green',
        title: 'Conducteur créé',
        message: response.message || 'Le conducteur a bien été créé.',
      });
      refreshDrivers();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Création impossible',
        message:
          error instanceof Error ? error.message : 'Le conducteur n’a pas pu être créé.',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      driverId,
      payload,
    }: {
      driverId: string;
      payload: UpdateDriverPayload;
    }) => {
      const response = await updateDriver(driverId, payload);
      if (!response.success) {
        throw new Error(response.message || 'Mise à jour conducteur impossible.');
      }

      return response;
    },
    onSuccess: (response) => {
      setIsFormModalOpen(false);
      setSelectedDriver(null);
      notifications.show({
        color: 'green',
        title: 'Conducteur mis à jour',
        message: response.message || 'Les informations du conducteur ont été mises à jour.',
      });
      refreshDrivers();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Mise à jour impossible',
        message:
          error instanceof Error ? error.message : 'La mise à jour du conducteur a échoué.',
      });
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({
      driverId,
      nextStatus,
    }: {
      driverId: string;
      nextStatus: DriverStatus;
    }) => {
      const response = await updateDriverStatus(driverId, nextStatus);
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
        message: response.message || 'Le statut du conducteur a été modifié.',
      });
      refreshDrivers();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Action impossible',
        message: error instanceof Error ? error.message : 'Le statut n’a pas pu être modifié.',
      });
    },
  });

  const fuelCardMutation = useMutation({
    mutationFn: async ({
      driverId,
      nextStatus,
    }: {
      driverId: string;
      nextStatus: FuelCardStatus;
    }) => {
      const response = await updateDriverFuelCard(driverId, nextStatus);
      if (!response.success) {
        throw new Error(response.message || 'Changement de carte carburant impossible.');
      }

      return response;
    },
    onSuccess: (response) => {
      setConfirmAction(null);
      notifications.show({
        color: 'green',
        title: 'Carte carburant mise à jour',
        message: response.message || 'Le statut de la carte carburant a été modifié.',
      });
      refreshDrivers();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Action impossible',
        message:
          error instanceof Error ? error.message : 'Le statut de la carte carburant a échoué.',
      });
    },
  });

  const resetPinMutation = useMutation({
    mutationFn: async (driverId: string) => {
      const response = await resetDriverPin(driverId);
      if (!response.success) {
        throw new Error(response.message || 'Réinitialisation du code PIN impossible.');
      }

      return response;
    },
    onSuccess: (response) => {
      setConfirmAction(null);
      const pinCode =
        response.data && 'pinCode' in response.data ? response.data.pinCode : undefined;
      notifications.show({
        color: 'green',
        title: 'Code PIN réinitialisé',
        message: pinCode
          ? `Nouveau code PIN: ${pinCode}`
          : response.message || 'Un nouveau code PIN a été généré.',
      });
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Action impossible',
        message:
          error instanceof Error ? error.message : 'Le code PIN n’a pas pu être réinitialisé.',
      });
    },
  });

  const partnerOptions = useMemo(
    () => [
      {value: '', label: 'Tous les partenaires'},
      ...(partnersQuery.data ?? []).map((partner: PartnerCompany) => ({
        value: partner.reference,
        label: partner.companyInfos?.name || partner.reference,
      })),
    ],
    [partnersQuery.data]
  );

  const openCreateModal = () => {
    setModalMode('create');
    setSelectedDriver(null);
    setIsFormModalOpen(true);
  };

  const openEditModal = (driver: DriverRecord) => {
    setModalMode('edit');
    setSelectedDriver(driver);
    setIsFormModalOpen(true);
  };

  const handleFormSubmit = async (payload: CreateDriverPayload | UpdateDriverPayload) => {
    if (modalMode === 'create') {
      await createMutation.mutateAsync(payload as CreateDriverPayload);
      return;
    }

    if (!selectedDriver) {
      return;
    }

    await updateMutation.mutateAsync({
      driverId: selectedDriver._id,
      payload: payload as UpdateDriverPayload,
    });
  };

  const handleConfirmAction = async () => {
    if (!confirmAction) {
      return;
    }

    if (confirmAction.type === 'status') {
      await statusMutation.mutateAsync({
        driverId: confirmAction.driver._id,
        nextStatus: confirmAction.nextStatus,
      });
      return;
    }

    if (confirmAction.type === 'fuelCard') {
      await fuelCardMutation.mutateAsync({
        driverId: confirmAction.driver._id,
        nextStatus: confirmAction.nextStatus,
      });
      return;
    }

    await resetPinMutation.mutateAsync(confirmAction.driver._id);
  };

  const rows = driversQuery.data?.drivers ?? [];
  const pagination = driversQuery.data?.pagination;
  const confirmCopy = describeConfirmAction(confirmAction);
  const isConfirming =
    statusMutation.isPending || fuelCardMutation.isPending || resetPinMutation.isPending;

  const stats = statsQuery.data;

  return (
    <Stack gap="lg">
      <PageHeader
        title="Conducteurs Mobility Pay"
        context="Opérations flotte"
        actions={
          <Button leftSection={<IconPlus size={16} />} onClick={openCreateModal}>
            Nouveau conducteur
          </Button>
        }
      />

      <KpiGrid>
        <KpiCard
          label="Conducteurs actifs"
          value={formatNumber(stats?.activeDrivers)}
          hint={stats ? `sur ${formatNumber(stats.totalDrivers)} conducteurs` : undefined}
        />
        <KpiCard label="Nouvelles inscriptions" value={formatNumber(stats?.newDrivers)} tone="info" />
        <KpiCard label="Cartes actives" value={formatNumber(stats?.activeFuelCards)} tone="success" />
        <KpiCard
          label="Taux d'adoption"
          value={stats ? `${formatNumber(stats.adoptionRate, 1)} %` : '—'}
        />
      </KpiGrid>

      <TableCard
        minWidth={960}
        loading={driversQuery.isLoading}
        empty={rows.length === 0}
        emptyMessage="Aucun conducteur ne correspond aux filtres en cours."
        error={driversQuery.isError ? 'Chargement des conducteurs impossible.' : null}
        pagination={{
          page: pagination?.page ?? page,
          limit: pagination?.limit ?? 10,
          total: pagination?.total ?? 0,
          totalPages: pagination?.totalPages ?? 1,
          noun: 'conducteurs',
          onChange: setPage,
        }}
        toolbar={
          <>
            <TextInput
              aria-label="Rechercher un conducteur"
              placeholder="Nom, référence, email, téléphone"
              leftSection={<IconSearch size={16} />}
              w={300}
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.currentTarget.value);
                setPage(1);
              }}
            />
            <Select
              aria-label="Filtrer par statut"
              data={statusFilterOptions}
              value={status}
              w={180}
              onChange={(value) => {
                setStatus((value as DriverStatus | null) ?? '');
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
          </>
        }
      >
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Conducteur</Table.Th>
              <Table.Th>Partenaire</Table.Th>
              <Table.Th>Véhicule</Table.Th>
              <Table.Th>Carte Total</Table.Th>
              <Table.Th>Statut</Table.Th>
              <Table.Th>Inscription</Table.Th>
              <Table.Th ta="right">Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((driver) => {
              const fuelCardStatus = getFuelCardStatus(driver);
              const nextDriverStatus: DriverStatus =
                driver.status === 'suspended' ? 'active' : 'suspended';
              const nextFuelCardStatus: FuelCardStatus =
                fuelCardStatus === 'active' ? 'inactive' : 'active';
              const driverStatus = driver.status ?? 'inactive';
              const plate = driver.assignedVehicle?.licensePlate;

              return (
                <Table.Tr key={driver._id}>
                  <Table.Td>
                    <Text fw={500} size="md">
                      {buildDriverName(driver)}
                    </Text>
                    <Text size="sm" c="dimmed">
                      {driver.phoneNumber || driver.email || '—'}
                    </Text>
                  </Table.Td>
                  <Table.Td>{buildPartnerName(driver.company)}</Table.Td>
                  <Table.Td>
                    {plate ?? (driver.vehicleType ? labelVehicleType(driver.vehicleType) : '—')}
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" c={fuelCardStatus === 'active' ? undefined : 'var(--fm-warning-text)'}>
                      {fuelCardStatus === 'active' ? 'Active' : 'Non activée'}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <StatusBadge tone={toneByStatus[driverStatus]}>{labelByStatus[driverStatus]}</StatusBadge>
                  </Table.Td>
                  <Table.Td>{formatDateTime(driver.createdAt)}</Table.Td>
                  <Table.Td>
                    <Group gap="xs" wrap="nowrap" justify="flex-end">
                      <Button size="xs" variant="default" onClick={() => navigate(`/drivers/${driver._id}`)}>
                        Fiche
                      </Button>
                      <Menu position="bottom-end" width={230}>
                        <Menu.Target>
                          <ActionIcon variant="subtle" color="gray" aria-label="Autres actions">
                            <IconDots size={16} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item leftSection={<IconEdit size={15} />} onClick={() => openEditModal(driver)}>
                            Modifier
                          </Menu.Item>
                          <Menu.Item
                            leftSection={<IconCreditCard size={15} />}
                            onClick={() =>
                              setConfirmAction({type: 'fuelCard', driver, nextStatus: nextFuelCardStatus})
                            }
                          >
                            {nextFuelCardStatus === 'active' ? 'Activer la carte' : 'Désactiver la carte'}
                          </Menu.Item>
                          <Menu.Item
                            leftSection={<IconKey size={15} />}
                            onClick={() =>
                              isSuperadmin ? setPinDriver(driver) : setConfirmAction({type: 'resetPin', driver})
                            }
                          >
                            {isSuperadmin ? 'Modifier le PIN' : 'Réinitialiser le PIN'}
                          </Menu.Item>
                          <Menu.Divider />
                          <Menu.Item
                            color={nextDriverStatus === 'suspended' ? 'red' : 'green'}
                            leftSection={
                              nextDriverStatus === 'suspended' ? (
                                <IconUserOff size={15} />
                              ) : (
                                <IconUserCheck size={15} />
                              )
                            }
                            onClick={() =>
                              setConfirmAction({type: 'status', driver, nextStatus: nextDriverStatus})
                            }
                          >
                            {nextDriverStatus === 'suspended' ? 'Suspendre le conducteur' : 'Réactiver le conducteur'}
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </TableCard>

      <DriverFormModal
        opened={isFormModalOpen}
        mode={modalMode}
        driver={selectedDriver}
        partners={partnersQuery.data ?? []}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={() => {
          setIsFormModalOpen(false);
          setSelectedDriver(null);
        }}
        onSubmit={handleFormSubmit}
      />

      <ConfirmModal
        opened={Boolean(confirmAction)}
        title={confirmCopy.title}
        body={confirmCopy.body}
        details={
          confirmAction
            ? [{ label: 'Conducteur', value: buildDriverName(confirmAction.driver) }]
            : undefined
        }
        confirmLabel={confirmCopy.confirmLabel}
        danger={confirmAction?.type === 'status' && confirmAction.nextStatus === 'suspended'}
        loading={isConfirming}
        onConfirm={handleConfirmAction}
        onClose={() => setConfirmAction(null)}
      />

      <DriverPinModal
        opened={Boolean(pinDriver)}
        driverId={pinDriver?._id ?? ''}
        driverName={pinDriver ? buildDriverName(pinDriver) : ''}
        onClose={() => setPinDriver(null)}
      />
    </Stack>
  );
}
