import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Grid,
  Group,
  Menu,
  Stack,
  Table,
  Tabs,
  Text,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconCreditCard,
  IconDots,
  IconEdit,
  IconKey,
  IconRefresh,
  IconReload,
  IconTrash,
} from '@tabler/icons-react';
import { Link } from 'react-router-dom';

import { formatDate, formatDateTime, formatNumber, formatXof } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { ConfirmModal } from '@/shared/ui/confirm-modal';
import { PageHeader } from '@/shared/ui/page-header';
import { InfoList, SectionCard } from '@/shared/ui/section-card';

import { listPartners } from '@/features/partners/api/partners-api';

import {
  deleteDriver,
  getDriverById,
  getDriverDetailedData,
  resetDriverPin,
  retryFuelCardCreation,
  syncFuelCardBalance,
  triggerFuelCardCreation,
  updateDriver,
  updateDriverFuelCard,
  updateDriverStatus,
} from '../api/drivers-api';
import { DriverFleetCardSection } from './driver-fleet-card-section';
import { DriverFormModal } from './driver-form-modal';
import {
  labelVehicleType,
  type DriverFuelPurchase,
  type DriverRecord,
  type DriverStatus,
  type DriverVehicle,
  type FuelCardCreationStatus,
  type FuelCardStatus,
  type UpdateDriverPayload,
} from '../types';

const GENDER_LABELS: Record<string, string> = {male: 'Homme', female: 'Femme', other: 'Autre'};

type DetailAction =
  | {type: 'status'; nextStatus: DriverStatus}
  | {type: 'fuelCard'; nextStatus: FuelCardStatus}
  | {type: 'resetPin'}
  | {type: 'delete'};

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

const toneByCreationStatus: Record<FuelCardCreationStatus, Tone> = {
  idle: 'neutral',
  queued: 'warning',
  processing: 'info',
  success: 'success',
  failed: 'error',
};

const formatFuelCardCreationStatus = (value?: FuelCardCreationStatus) => {
  switch (value) {
    case 'queued':
      return 'En file';
    case 'processing':
      return 'En cours';
    case 'success':
      return 'Créée';
    case 'failed':
      return 'Échec';
    case 'idle':
    default:
      return 'En attente';
  }
};

const buildDriverName = (driver?: DriverRecord | null) =>
  driver ? [driver.firstName, driver.lastName].filter(Boolean).join(' ') || 'Conducteur sans nom' : '-';

const buildAgentName = (driver?: DriverRecord | null) =>
  driver?.agent
    ? [driver.agent.firstName, driver.agent.lastName].filter(Boolean).join(' ') || driver.agent.reference || '-'
    : '-';

const formatVehicleStatus = (value?: DriverVehicle['status']) => {
  switch (value) {
    case 'assigned':
      return 'Assigné';
    case 'available':
      return 'Disponible';
    case 'maintenance':
      return 'Maintenance';
    case 'out_of_service':
      return 'Hors service';
    default:
      return '-';
  }
};

const formatFuelType = (value?: DriverVehicle['fuelType']) => {
  switch (value) {
    case 'gasoline':
      return 'essence';
    case 'diesel':
      return 'diesel';
    case 'electric':
      return 'électrique';
    case 'hybrid':
      return 'hybride';
    default:
      return '-';
  }
};

const formatPurchaseStatus = (value?: DriverFuelPurchase['status']) => {
  switch (value) {
    case 'completed':
      return 'Validé';
    case 'pending':
      return 'En attente';
    case 'processing':
      return 'En cours';
    case 'failed':
      return 'Échec';
    case 'cancelled':
      return 'Annulé';
    default:
      return '-';
  }
};

const toneByPurchaseStatus: Record<NonNullable<DriverFuelPurchase['status']>, Tone> = {
  completed: 'success',
  pending: 'warning',
  processing: 'info',
  failed: 'error',
  cancelled: 'neutral',
};

const formatPaymentMethod = (value?: DriverFuelPurchase['paymentMethod']) => {
  switch (value) {
    case 'cash':
      return 'espèces';
    case 'card':
      return 'carte';
    case 'mobile_money':
      return 'mobile money';
    case 'account':
      return 'compte';
    default:
      return '-';
  }
};

const describeAction = (action: DetailAction | null) => {
  if (!action) {
    return {title: '', body: '', confirmLabel: ''};
  }

  if (action.type === 'status') {
    return {
      title: action.nextStatus === 'suspended' ? 'Suspendre le conducteur' : 'Réactiver le conducteur',
      body:
        action.nextStatus === 'suspended'
          ? 'Le conducteur sera suspendu jusqu’à une réactivation manuelle.'
          : 'Le conducteur retrouvera son accès dès la validation de cette action.',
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
          ? 'La carte carburant sera de nouveau utilisable.'
          : 'La carte carburant sera bloquée jusqu’à une nouvelle activation.',
      confirmLabel: action.nextStatus === 'active' ? 'Activer' : 'Désactiver',
    };
  }

  if (action.type === 'delete') {
    return {
      title: 'Supprimer le conducteur',
      body: 'Attention, cette action est irréversible. Le compte du conducteur ainsi que ses accès seront définitivement supprimés.',
      confirmLabel: 'Supprimer',
      confirmColor: 'red',
    };
  }

  return {
    title: 'Réinitialiser le code PIN',
    body: 'Un nouveau code PIN à 4 chiffres sera généré pour ce conducteur.',
    confirmLabel: 'Réinitialiser',
  };
};

export function DriverDetailPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {driverId = ''} = useParams();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [detailAction, setDetailAction] = useState<DetailAction | null>(null);

  const driverQuery = useQuery({
    queryKey: ['drivers', driverId, 'detail'],
    queryFn: async () => {
      const response = await getDriverById(driverId);
      if (!response.success || !response.data) {
        throw new Error('Chargement du conducteur impossible.');
      }

      return response.data;
    },
    enabled: Boolean(driverId),
    retry: false,
  });

  const detailedDataQuery = useQuery({
    queryKey: ['drivers', driverId, 'detailed-data'],
    queryFn: async () => {
      const response = await getDriverDetailedData(driverId);
      if (!response.success) {
        throw new Error('Chargement des indicateurs conducteur impossible.');
      }

      return response.data;
    },
    enabled: Boolean(driverId),
    retry: false,
  });

  const partnersQuery = useQuery({
    queryKey: ['partners', 'options', 'driver-detail'],
    queryFn: async () => {
      const response = await listPartners({page: 1, limit: 100});
      return response.companies ?? [];
    },
  });

  const refreshDriver = () => {
    void Promise.all([
      queryClient.invalidateQueries({queryKey: ['drivers']}),
      queryClient.invalidateQueries({queryKey: ['partners']}),
    ]);
  };

  const updateMutation = useMutation({
    mutationFn: async (payload: UpdateDriverPayload) => {
      const response = await updateDriver(driverId, payload);
      if (!response.success) {
        throw new Error(response.message || 'Mise à jour conducteur impossible.');
      }

      return response;
    },
    onSuccess: (response) => {
      setIsEditModalOpen(false);
      notifications.show({
        color: 'green',
        title: 'Conducteur mis à jour',
        message: response.message || 'Les informations du conducteur ont été mises à jour.',
      });
      refreshDriver();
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

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const response = await deleteDriver(driverId);
      if (!response.success) {
        throw new Error(response.message || 'Suppression impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      setDetailAction(null);
      notifications.show({
        color: 'green',
        title: 'Conducteur supprimé',
        message: response.message || 'Le conducteur a été supprimé avec succès.',
      });
      navigate('/drivers');
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Suppression impossible',
        message: error instanceof Error ? error.message : 'La suppression a échoué.',
      });
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (nextStatus: DriverStatus) => {
      const response = await updateDriverStatus(driverId, nextStatus);
      if (!response.success) {
        throw new Error(response.message || 'Changement de statut impossible.');
      }

      return response;
    },
    onSuccess: (response) => {
      setDetailAction(null);
      notifications.show({
        color: 'green',
        title: 'Statut mis à jour',
        message: response.message || 'Le statut du conducteur a été modifié.',
      });
      refreshDriver();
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
    mutationFn: async (nextStatus: FuelCardStatus) => {
      const response = await updateDriverFuelCard(driverId, nextStatus);
      if (!response.success) {
        throw new Error(response.message || 'Changement de carte carburant impossible.');
      }

      return response;
    },
    onSuccess: (response) => {
      setDetailAction(null);
      notifications.show({
        color: 'green',
        title: 'Carte carburant mise à jour',
        message: response.message || 'Le statut de la carte carburant a été modifié.',
      });
      refreshDriver();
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
    mutationFn: async () => {
      const response = await resetDriverPin(driverId);
      if (!response.success) {
        throw new Error(response.message || 'Réinitialisation du code PIN impossible.');
      }

      return response;
    },
    onSuccess: (response) => {
      setDetailAction(null);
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

  const triggerCreationMutation = useMutation({
    mutationFn: async () => {
      const response = await triggerFuelCardCreation(driverId);
      if (!response.success) {
        throw new Error(response.message || 'Demande création carte TE impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      notifications.show({
        color: 'green',
        title: 'Création carte carburant demandée',
        message: response.message || 'Une demande de création a été mise en file.',
      });
      refreshDriver();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Action impossible',
        message:
          error instanceof Error ? error.message : 'La création de la carte n’a pas pu être demandée.',
      });
    },
  });

  const retryCreationMutation = useMutation({
    mutationFn: async () => {
      const response = await retryFuelCardCreation(driverId);
      if (!response.success) {
        throw new Error(response.message || 'Relance création carte TE impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      notifications.show({
        color: 'green',
        title: 'Relance carte carburant demandée',
        message: response.message || 'Une nouvelle tentative de création a été mise en file.',
      });
      refreshDriver();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Action impossible',
        message:
          error instanceof Error ? error.message : 'La relance de la carte n’a pas pu être demandée.',
      });
    },
  });

  const syncBalanceMutation = useMutation({
    mutationFn: async () => {
      const response = await syncFuelCardBalance(driverId);
      if (!response.success) {
        throw new Error(response.message || 'Synchronisation solde impossible.');
      }
      return response;
    },
    onSuccess: (response) => {
      notifications.show({
        color: 'green',
        title: 'Synchronisation solde demandée',
        message: response.message || 'Une synchronisation du solde carte a été demandée.',
      });
      refreshDriver();
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Action impossible',
        message:
          error instanceof Error ? error.message : 'La synchronisation du solde a échoué.',
      });
    },
  });

  const driver = driverQuery.data;
  const detailedData = detailedDataQuery.data;
  const currentFuelCardStatus: FuelCardStatus =
    detailedData?.fuelCardStatus || driver?.fuelCardStatus || driver?.fuelCard?.status || 'inactive';
  const currentCreationStatus: FuelCardCreationStatus =
    driver?.fuelCard?.creationStatus ??
    (driver?.fuelCard?.status === 'active' ? 'success' : 'idle');
  const nextDriverStatus: DriverStatus = driver?.status === 'suspended' ? 'active' : 'suspended';
  const nextFuelCardStatus: FuelCardStatus = currentFuelCardStatus === 'active' ? 'inactive' : 'active';
  const actionCopy = describeAction(detailAction);
  const isWorking =
    updateMutation.isPending ||
    statusMutation.isPending ||
    fuelCardMutation.isPending ||
    resetPinMutation.isPending ||
    triggerCreationMutation.isPending ||
    retryCreationMutation.isPending ||
    syncBalanceMutation.isPending;
  const canRetryCreation = currentCreationStatus === 'failed';
  const canTriggerCreation = currentCreationStatus === 'idle' || currentCreationStatus === 'failed';
  const canSyncBalance = currentFuelCardStatus === 'active';

  const assignedProducts = useMemo(() => driver?.assignedProducts ?? [], [driver?.assignedProducts]);
  const relatedVehicles = useMemo(() => {
    const vehicles = detailedData?.vehicles ?? [];

    if (vehicles.length > 0) {
      return vehicles;
    }

    return driver?.assignedVehicle ? [driver.assignedVehicle] : [];
  }, [detailedData?.vehicles, driver?.assignedVehicle]);
  const fuelHistory = useMemo(() => detailedData?.purchases ?? [], [detailedData?.purchases]);

  const handleConfirmAction = async () => {
    if (!detailAction) {
      return;
    }

    if (detailAction.type === 'status') {
      await statusMutation.mutateAsync(detailAction.nextStatus);
      return;
    }

    if (detailAction.type === 'fuelCard') {
      await fuelCardMutation.mutateAsync(detailAction.nextStatus);
      return;
    }

    if (detailAction.type === 'delete') {
      await deleteMutation.mutateAsync();
      return;
    }

    await resetPinMutation.mutateAsync();
  };

  if (driverQuery.isLoading) {
    return (
      <Stack gap="lg">
        <PageHeader title="Conducteur" back={{ to: '/drivers', label: 'Conducteurs' }} />
        <Text c="dimmed">Chargement du conducteur...</Text>
      </Stack>
    );
  }

  if (driverQuery.isError || !driver) {
    return (
      <Stack gap="lg">
        <PageHeader title="Conducteur" back={{ to: '/drivers', label: 'Conducteurs' }} />
        <Alert color="red">Impossible de charger le détail de ce conducteur.</Alert>
      </Stack>
    );
  }

  const driverStatus = driver.status ?? 'inactive';
  const cashbackAvailable = detailedData?.cashbackAvailable ?? driver.cashbackAvailable;
  const cashbackUsed = detailedData?.cashbackUsed ?? driver.cashbackUsed;

  return (
    <Stack gap="lg">
      <PageHeader
        title={buildDriverName(driver)}
        back={{ to: '/drivers', label: 'Conducteurs' }}
        status={<StatusBadge tone={toneByStatus[driverStatus]}>{labelByStatus[driverStatus]}</StatusBadge>}
        actions={
          <>
            <Button variant="default" visibleFrom="sm" leftSection={<IconEdit size={16} />} onClick={() => setIsEditModalOpen(true)}>
              Modifier
            </Button>
            <Button
              variant="default"
              visibleFrom="sm"
              leftSection={<IconKey size={16} />}
              onClick={() => setDetailAction({type: 'resetPin'})}
              loading={resetPinMutation.isPending}
              disabled={isWorking && !resetPinMutation.isPending}
            >
              Réinitialiser le PIN
            </Button>
            <Button
              color={nextDriverStatus === 'suspended' ? 'red' : 'green'}
              onClick={() => setDetailAction({type: 'status', nextStatus: nextDriverStatus})}
            >
              {nextDriverStatus === 'suspended' ? 'Suspendre le conducteur' : 'Réactiver le conducteur'}
            </Button>
            <Menu position="bottom-end" width={240}>
              <Menu.Target>
                <ActionIcon variant="default" size="lg" aria-label="Autres actions">
                  <IconDots size={16} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item hiddenFrom="sm" leftSection={<IconEdit size={15} />} onClick={() => setIsEditModalOpen(true)}>
                  Modifier
                </Menu.Item>
                <Menu.Item hiddenFrom="sm" leftSection={<IconKey size={15} />} onClick={() => setDetailAction({type: 'resetPin'})}>
                  Réinitialiser le PIN
                </Menu.Item>
                <Menu.Item color="red" leftSection={<IconTrash size={15} />} onClick={() => setDetailAction({type: 'delete'})}>
                  Supprimer le conducteur
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </>
        }
      />

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Stack gap="lg">
            <SectionCard
              title={`Carte TotalEnergies ${driver.phoneNumber ?? ''}`.trim()}
              description={`Carte ${currentFuelCardStatus === 'active' ? 'active' : 'inactive'}`}
              action={
                <Group gap="xs" justify="flex-end">
                  <Button
                    variant="default"
                    leftSection={<IconCreditCard size={16} />}
                    onClick={() => setDetailAction({type: 'fuelCard', nextStatus: nextFuelCardStatus})}
                  >
                    {nextFuelCardStatus === 'active' ? 'Activer la carte' : 'Désactiver la carte'}
                  </Button>
                  {canSyncBalance ? (
                    <Tooltip label="Synchroniser le solde et les transactions de la carte">
                      <Button
                        variant="default"
                        leftSection={<IconRefresh size={16} />}
                        onClick={() => syncBalanceMutation.mutateAsync()}
                        loading={syncBalanceMutation.isPending}
                        disabled={isWorking && !syncBalanceMutation.isPending}
                      >
                        Synchroniser le solde
                      </Button>
                    </Tooltip>
                  ) : null}
                  {canRetryCreation ? (
                    <Button
                      color="orange"
                      leftSection={<IconReload size={16} />}
                      onClick={() => retryCreationMutation.mutateAsync()}
                      loading={retryCreationMutation.isPending}
                      disabled={isWorking && !retryCreationMutation.isPending}
                    >
                      Relancer la création
                    </Button>
                  ) : canTriggerCreation ? (
                    <Button
                      leftSection={<IconCreditCard size={16} />}
                      onClick={() => triggerCreationMutation.mutateAsync()}
                      loading={triggerCreationMutation.isPending}
                      disabled={isWorking && !triggerCreationMutation.isPending}
                    >
                      Créer la carte
                    </Button>
                  ) : null}
                </Group>
              }
            >
              <Group grow align="flex-start" preventGrowOverflow={false} wrap="wrap">
                <Figure label="Cashback disponible" value={formatXof(cashbackAvailable)} />
                <Figure label="Cashback utilisé" value={formatXof(cashbackUsed)} />
                <Figure label="Consommation" value={formatXof(detailedData?.totalConsumption ?? driver.totalConsumption)} />
                <Figure label="Litres" value={`${formatNumber(detailedData?.totalLiters ?? driver.totalLiters ?? 0, 1)} L`} />
              </Group>

              <Stack gap="xs" mt="md" pt="md" style={{ borderTop: '1px solid var(--fm-border)' }}>
                <InfoList
                  rows={[
                    {
                      label: 'Création chez TotalEnergies',
                      value: (
                        <Group gap="xs" justify="flex-end">
                          {driver.fuelCard?.attempts ? (
                            <Text span size="xs" c="dimmed">
                              {driver.fuelCard.attempts} tentative(s)
                              {driver.fuelCard.lastAttemptAt ? ` · ${formatDate(driver.fuelCard.lastAttemptAt)}` : ''}
                            </Text>
                          ) : null}
                          <StatusBadge tone={toneByCreationStatus[currentCreationStatus]}>
                            {formatFuelCardCreationStatus(currentCreationStatus)}
                          </StatusBadge>
                        </Group>
                      ),
                    },
                    ...(driver.fuelCard?.externalReference
                      ? [{ label: 'Référence TotalEnergies', value: driver.fuelCard.externalReference }]
                      : []),
                  ]}
                />
                {driver.fuelCard?.lastError ? (
                  <Alert color="red">{driver.fuelCard.lastError}</Alert>
                ) : null}
              </Stack>
            </SectionCard>

            <DriverFleetCardSection driverId={driverId} />

            <Card padding={0}>
              <Tabs defaultValue="pleins">
                <Tabs.List px="md" pt="xs">
                  <Tabs.Tab value="pleins">Historique des pleins ({fuelHistory.length})</Tabs.Tab>
                </Tabs.List>
                <Tabs.Panel value="pleins">
                  {fuelHistory.length > 0 ? (
                    <Table.ScrollContainer minWidth={560}>
                      <Table horizontalSpacing="xs">
                        <Table.Thead>
                          <Table.Tr>
                            <Table.Th>Date</Table.Th>
                            <Table.Th>Station</Table.Th>
                            <Table.Th ta="right">Litres</Table.Th>
                            <Table.Th ta="right">Montant</Table.Th>
                            <Table.Th>Paiement</Table.Th>
                            <Table.Th>Statut</Table.Th>
                          </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                          {fuelHistory.map((purchase) => (
                            <Table.Tr key={purchase._id || `${purchase.station}-${purchase.createdAt}`}>
                              <Table.Td>{formatDate(purchase.createdAt)}</Table.Td>
                              <Table.Td>
                                <Text fw={500} size="md">
                                  {purchase.station || '—'}
                                </Text>
                                <Text size="xs" c="dimmed">
                                  {[purchase.product, purchase.source].filter(Boolean).join(' · ')}
                                </Text>
                              </Table.Td>
                              <Table.Td ta="right">{formatNumber(purchase.liters ?? 0, 1)} L</Table.Td>
                              <Table.Td ta="right" fw={600}>
                                {formatXof(purchase.totalAmount)}
                              </Table.Td>
                              <Table.Td>
                                <Text size="sm">{formatPaymentMethod(purchase.paymentMethod)}</Text>
                                {purchase.rechargedBy ? (
                                  <Text size="xs" c="dimmed">
                                    Rechargé par {purchase.rechargedBy === 'driver' ? 'le conducteur' : 'le partenaire'}
                                  </Text>
                                ) : null}
                              </Table.Td>
                              <Table.Td>
                                {purchase.status ? (
                                  <StatusBadge tone={toneByPurchaseStatus[purchase.status]}>
                                    {formatPurchaseStatus(purchase.status)}
                                  </StatusBadge>
                                ) : (
                                  '—'
                                )}
                              </Table.Td>
                            </Table.Tr>
                          ))}
                        </Table.Tbody>
                      </Table>
                    </Table.ScrollContainer>
                  ) : (
                    <Text c="dimmed" p="xl" ta="center">
                      Aucun achat carburant n’a encore été remonté pour ce conducteur.
                    </Text>
                  )}
                </Tabs.Panel>
              </Tabs>
            </Card>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack gap="lg">
            <SectionCard title="Identité et rattachements">
              <InfoList
                rows={[
                  { label: 'Référence', value: driver.reference || '—' },
                  { label: 'Téléphone', value: driver.phoneNumber || '—' },
                  { label: 'Email', value: driver.email || '—' },
                  { label: 'Genre', value: GENDER_LABELS[driver.gender ?? ''] ?? '—' },
                  {
                    label: 'Partenaire flotte',
                    value: driver.company?._id ? (
                      <Anchor component={Link} to={`/partners/${driver.company._id}`} size="sm">
                        {driver.company.companyInfos?.name || driver.company.reference || '—'}
                      </Anchor>
                    ) : (
                      driver.company?.companyInfos?.name || driver.company?.reference || '—'
                    ),
                  },
                  { label: 'Type de véhicule', value: labelVehicleType(driver.vehicleType) },
                  { label: 'Inscription', value: formatDateTime(driver.createdAt) },
                ]}
              />
            </SectionCard>

            <SectionCard title="Agent de terrain">
              {driver.agent ? (
                <InfoList
                  rows={[
                    { label: 'Nom', value: buildAgentName(driver) },
                    { label: 'Référence', value: driver.agent.reference || '—' },
                    { label: 'Téléphone', value: driver.agent.phoneNumber || '—' },
                    { label: 'Email', value: driver.agent.email || '—' },
                    {
                      label: 'Statut',
                      value: (
                        <StatusBadge tone={toneByStatus[driver.agent.status ?? 'inactive']}>
                          {labelByStatus[driver.agent.status ?? 'inactive']}
                        </StatusBadge>
                      ),
                    },
                  ]}
                />
              ) : (
                <Text c="dimmed">Aucun agent n’est rattaché à ce conducteur.</Text>
              )}
            </SectionCard>

            <SectionCard title="Véhicules liés">
              {relatedVehicles.length > 0 ? (
                <Stack gap="sm">
                  {relatedVehicles.map((vehicle) => {
                    const name =
                      [vehicle.make, vehicle.model, vehicle.year].filter(Boolean).join(' ') ||
                      vehicle.reference ||
                      'Véhicule';
                    return (
                      <div key={vehicle._id || vehicle.reference} className="fm-well">
                        {vehicle._id ? (
                          <Anchor component={Link} to={`/vehicles/${vehicle._id}`} fw={600} size="sm">
                            {name} · {vehicle.licensePlate || '—'}
                          </Anchor>
                        ) : (
                          <Text fw={600}>
                            {name} · {vehicle.licensePlate || '—'}
                          </Text>
                        )}
                        <Text size="xs" c="dimmed">
                          {formatVehicleStatus(vehicle.status)} · {formatFuelType(vehicle.fuelType)} ·{' '}
                          {formatNumber(vehicle.mileage ?? 0)} km
                        </Text>
                      </div>
                    );
                  })}
                </Stack>
              ) : (
                <Text c="dimmed">
                  Aucun véhicule lié. L’historique des changements de véhicule n’est pas encore conservé.
                </Text>
              )}
            </SectionCard>

            <SectionCard title="Produits assignés">
              {assignedProducts.length > 0 ? (
                <Group gap="xs">
                  {assignedProducts.map((product) => (
                    <Badge key={product._id || product.name} color="gray">
                      {product.name || 'Produit'}
                    </Badge>
                  ))}
                </Group>
              ) : (
                <Text c="dimmed">Aucun produit assigné à ce conducteur.</Text>
              )}
            </SectionCard>
          </Stack>
        </Grid.Col>
      </Grid>

      <DriverFormModal
        opened={isEditModalOpen}
        mode="edit"
        driver={driver}
        partners={partnersQuery.data ?? []}
        isSubmitting={updateMutation.isPending}
        onClose={() => setIsEditModalOpen(false)}
        onSubmit={async (payload) => {
          await updateMutation.mutateAsync(payload as UpdateDriverPayload);
        }}
      />

      <ConfirmModal
        opened={Boolean(detailAction)}
        title={actionCopy.title}
        body={actionCopy.body}
        details={[{ label: 'Conducteur', value: buildDriverName(driver) }]}
        confirmLabel={actionCopy.confirmLabel}
        danger={
          detailAction?.type === 'delete' ||
          (detailAction?.type === 'status' && detailAction.nextStatus === 'suspended')
        }
        loading={isWorking}
        onConfirm={handleConfirmAction}
        onClose={() => setDetailAction(null)}
      />
    </Stack>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ minWidth: 140 }}>
      <Text size="xs" c="var(--fm-text-caption)">
        {label}
      </Text>
      <Text className="fm-kpi-value">{value}</Text>
    </div>
  );
}
