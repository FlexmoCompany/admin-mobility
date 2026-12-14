import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Grid,
  Group,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  Switch,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle } from '@tabler/icons-react';

import {
  getPartnerAccounts,
  getPartnerAdmins,
  getPartnerById,
  getPartnerDrivers,
  getPartnerMembers,
  getPartnerStats,
  getPartnerVehicles,
  togglePartnerStatus,
  updatePartner,
} from '@/features/partners/api/partners-api';
import { ApiError } from '@/shared/api/http';
import type {
  PartnerCompany,
  PartnerStatus,
  PartnerAccount,
  PartnerAdminMember,
  PartnerDriver,
  PartnerEmployee,
  PartnerVehicle,
} from '@/features/partners/types';
import { formatDate, formatNumber, formatXof } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { ConfirmModal } from '@/shared/ui/confirm-modal';
import { PageHeader } from '@/shared/ui/page-header';
import { InfoList, SectionCard } from '@/shared/ui/section-card';
import { TableCard } from '@/shared/ui/table-card';

const editableStatusOptions = [
  {value: 'active', label: 'Actif'},
  {value: 'inactive', label: 'Inactif'},
  {value: 'suspended', label: 'Suspendu'},
];

type StatusMeta = { tone: Tone; label: string };

const partnerStatus: Record<PartnerStatus, StatusMeta> = {
  active: { tone: 'success', label: 'Actif' },
  inactive: { tone: 'neutral', label: 'Inactif' },
  suspended: { tone: 'error', label: 'Suspendu' },
};

const vehicleStatus: Record<NonNullable<PartnerVehicle['status']>, StatusMeta> = {
  available: { tone: 'success', label: 'Disponible' },
  assigned: { tone: 'info', label: 'Assigné' },
  maintenance: { tone: 'warning', label: 'Maintenance' },
  out_of_service: { tone: 'error', label: 'Hors service' },
};

const fuelCardStatus: Record<NonNullable<PartnerDriver['fuelCardStatus']>, StatusMeta> = {
  active: { tone: 'success', label: 'Active' },
  inactive: { tone: 'warning', label: 'Non activée' },
};

const syncStatus: Record<NonNullable<PartnerAccount['partnerSyncStatus']>, StatusMeta> = {
  success: { tone: 'success', label: 'Synchronisé' },
  failed: { tone: 'error', label: 'Échec' },
  stale: { tone: 'warning', label: 'Obsolète' },
  pending: { tone: 'warning', label: 'En attente' },
};

const fuelTypeLabel: Record<NonNullable<PartnerVehicle['fuelType']>, string> = {
  diesel: 'Diesel',
  gasoline: 'Essence',
  electric: 'Électrique',
  hybrid: 'Hybride',
};

const accountTypeLabel: Record<string, string> = { collect: 'Collecte', fuel: 'Carburant' };

const renderStatus = (badge?: StatusMeta) =>
  badge ? <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge> : '—';

const renderActive = (active?: boolean) =>
  renderStatus(active ? { tone: 'success', label: 'Actif' } : { tone: 'neutral', label: 'Inactif' });

interface PartnerFormState {
  name: string;
  email: string;
  phoneNumber: string;
  rccm: string;
  street: string;
  city: string;
  zipCode: string;
  country: string;
  status: PartnerStatus;
  isVerified: boolean;
}

const createFormState = (company?: PartnerCompany): PartnerFormState => ({
  name: company?.companyInfos?.name ?? '',
  email: company?.companyInfos?.email ?? '',
  phoneNumber: company?.companyInfos?.phoneNumber ?? '',
  rccm: company?.companyInfos?.rccm ?? '',
  street: company?.companyInfos?.address?.street ?? '',
  city: company?.companyInfos?.address?.city ?? '',
  zipCode: company?.companyInfos?.address?.zipCode ?? '',
  country: company?.companyInfos?.address?.country ?? '',
  status: company?.status ?? 'active',
  isVerified: company?.isVerified ?? false,
});

type ConfirmAction =
  | {type: 'status'; nextStatus: PartnerStatus}
  | {type: 'verification'; nextIsVerified: boolean};

const buildMemberName = (member: PartnerAdminMember | PartnerEmployee) =>
  [member.personalInfos?.firstname, member.personalInfos?.lastname].filter(Boolean).join(' ') ||
  'Nom indisponible';

const buildDriverName = (driver: PartnerDriver) =>
  [driver.firstName, driver.lastName].filter(Boolean).join(' ') || 'Conducteur sans nom';

const buildVehicleName = (vehicle: PartnerVehicle) =>
  [vehicle.make, vehicle.model].filter(Boolean).join(' ') || vehicle.reference || 'Véhicule';

export function PartnerDetailPage() {
  const queryClient = useQueryClient();
  const {partnerId = ''} = useParams();
  const [formState, setFormState] = useState<PartnerFormState>(createFormState());
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  const partnerQuery = useQuery({
    queryKey: ['partners', partnerId, 'detail'],
    queryFn: async () => {
      const response = await getPartnerById(partnerId);
      if (!response.success || !response.company) {
        throw new Error('Chargement du détail partenaire impossible.');
      }

      return response.company;
    },
    enabled: Boolean(partnerId),
  });

  useEffect(() => {
    if (!partnerQuery.data) return;
    setFormState(createFormState(partnerQuery.data));
  }, [partnerQuery.data]);

  const partnerStatsQuery = useQuery({
    queryKey: ['partners', partnerId, 'stats'],
    queryFn: async () => {
      const response = await getPartnerStats(partnerId);
      if (!response.success) {
        throw new Error('Chargement des statistiques impossible.');
      }

      return response.data;
    },
    enabled: Boolean(partnerId),
  });

  const partnerAdminsQuery = useQuery({
    queryKey: ['partners', partnerId, 'admins'],
    queryFn: async () => {
      try {
        const response = await getPartnerAdmins(partnerId);
        return response.admins ?? [];
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          return [];
        }
        throw error;
      }
    },
    enabled: Boolean(partnerId),
  });

  const partnerMembersQuery = useQuery({
    queryKey: ['partners', partnerId, 'members'],
    queryFn: async () => {
      const response = await getPartnerMembers(partnerId);
      return response.data?.members ?? [];
    },
    enabled: Boolean(partnerId),
  });

  const partnerAccountsQuery = useQuery({
    queryKey: ['partners', partnerId, 'accounts'],
    queryFn: async () => {
      try {
        const response = await getPartnerAccounts(partnerId);
        return response.accounts ?? [];
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          return [];
        }
        throw error;
      }
    },
    enabled: Boolean(partnerId),
  });

  const partnerVehiclesQuery = useQuery({
    queryKey: ['partners', partnerId, 'vehicles'],
    queryFn: async () => {
      try {
        const response = await getPartnerVehicles(partnerId);
        return response.data?.vehicles ?? [];
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          return [];
        }
        throw error;
      }
    },
    enabled: Boolean(partnerId),
  });

  const partnerDriversQuery = useQuery({
    queryKey: ['partners', partnerId, 'drivers', partnerQuery.data?.reference],
    queryFn: async () => {
      try {
        const response = await getPartnerDrivers(partnerQuery.data?.reference ?? '');
        return response.data?.drivers ?? [];
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          return [];
        }
        throw error;
      }
    },
    enabled: Boolean(partnerQuery.data?.reference),
  });

  const refreshPartner = async () => {
    await Promise.all([
      queryClient.invalidateQueries({queryKey: ['partners']}),
      queryClient.invalidateQueries({queryKey: ['partners', partnerId]}),
    ]);
  };

  const updatePartnerMutation = useMutation({
    mutationFn: async () => {
      const response = await updatePartner(partnerId, {
        company: {
          companyInfos: {
            name: formState.name.trim(),
            email: formState.email.trim(),
            phoneNumber: formState.phoneNumber.trim(),
            rccm: formState.rccm.trim(),
            address: {
              street: formState.street.trim(),
              city: formState.city.trim(),
              zipCode: formState.zipCode.trim(),
              country: formState.country.trim(),
            },
          },
          status: formState.status,
          isVerified: formState.isVerified,
        },
      });

      if (!response.success) {
        throw new Error(response.message || 'Mise à jour partenaire impossible.');
      }

      return response;
    },
    onSuccess: async (response) => {
      await refreshPartner();
      notifications.show({
        color: 'green',
        title: 'Partenaire mis à jour',
        message: response.message || 'Les informations du partenaire ont été enregistrées.',
      });
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Mise à jour impossible',
        message:
          error instanceof Error
            ? error.message
            : 'Le partenaire n’a pas pu être modifié.',
      });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (status: PartnerStatus) => {
      const response = await togglePartnerStatus(partnerId, status);
      if (!response.success) {
        throw new Error(response.message || 'Changement de statut impossible.');
      }

      return response;
    },
    onSuccess: async (response) => {
      await refreshPartner();
      notifications.show({
        color: 'green',
        title: 'Statut mis à jour',
        message: response.message || 'Le statut du partenaire a été mis à jour.',
      });
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Action impossible',
        message:
          error instanceof Error
            ? error.message
            : 'Le statut du partenaire n’a pas pu être modifié.',
      });
    },
  });

  const toggleVerificationMutation = useMutation({
    mutationFn: async (nextIsVerified: boolean) => {
      const response = await updatePartner(partnerId, {
        company: {isVerified: nextIsVerified},
      });

      if (!response.success) {
        throw new Error(response.message || 'Mise à jour de la vérification impossible.');
      }

      return response;
    },
    onSuccess: async (response) => {
      await refreshPartner();
      notifications.show({
        color: 'green',
        title: 'Vérification mise à jour',
        message: response.message || 'L’état de vérification a été modifié.',
      });
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Action impossible',
        message:
          error instanceof Error
            ? error.message
            : 'La vérification n’a pas pu être modifiée.',
      });
    },
  });

  const handleConfirm = () => {
    if (!confirmAction) return;
    if (confirmAction.type === 'status') {
      toggleStatusMutation.mutate(confirmAction.nextStatus);
    } else {
      toggleVerificationMutation.mutate(confirmAction.nextIsVerified);
    }
    setConfirmAction(null);
  };

  const confirmCopy = (() => {
    if (!confirmAction || !partnerQuery.data) return null;
    const companyName = partnerQuery.data.companyInfos?.name ?? partnerQuery.data.reference;
    if (confirmAction.type === 'status') {
      const isSuspending = confirmAction.nextStatus === 'suspended';
      return {
        title: isSuspending ? 'Confirmer la suspension' : 'Confirmer l’activation',
        description: isSuspending
          ? `Le partenaire ${companyName} sera suspendu et ses opérations pourront être limitées.`
          : `Le partenaire ${companyName} sera réactivé pour les opérations courantes.`,
        confirmLabel: isSuspending ? 'Suspendre' : 'Activer',
        danger: isSuspending,
      };
    }

    return {
      title: confirmAction.nextIsVerified
        ? 'Confirmer la vérification'
        : 'Retirer la vérification',
      description: confirmAction.nextIsVerified
        ? `Le partenaire ${companyName} sera marqué comme vérifié.`
        : `La vérification du partenaire ${companyName} sera retirée.`,
      confirmLabel: confirmAction.nextIsVerified ? 'Vérifier' : 'Retirer',
      danger: false,
    };
  })();

  const accounts = partnerAccountsQuery.data ?? [];
  const drivers = partnerDriversQuery.data ?? [];
  const vehicles = partnerVehiclesQuery.data ?? [];
  const admins = partnerAdminsQuery.data ?? [];
  const members = partnerMembersQuery.data ?? [];

  const accountSummary = useMemo(() => {
    return accounts.reduce(
      (summary, account) => {
        summary.total += account.balance ?? 0;
        if (account.type === 'collect') {
          summary.collect += account.balance ?? 0;
        }
        if (account.type === 'fuel') {
          summary.fuel += account.balance ?? 0;
        }
        return summary;
      },
      {total: 0, collect: 0, fuel: 0}
    );
  }, [accounts]);

  const back = { to: '/partners', label: 'Partenaires' };

  if (partnerQuery.isLoading) {
    return (
      <Stack gap="lg">
        <PageHeader title="Partenaire" back={back} />
        <Skeleton height={120} />
        <Skeleton height={280} />
      </Stack>
    );
  }

  if (partnerQuery.isError || !partnerQuery.data) {
    return (
      <Stack gap="lg">
        <PageHeader title="Partenaire" back={back} />
        <Alert color="red" icon={<IconAlertCircle size={16} />} variant="light">
          Impossible de charger cette fiche partenaire.
        </Alert>
      </Stack>
    );
  }

  const partner = partnerQuery.data;
  const loadingSensitiveAction =
    toggleStatusMutation.isPending || toggleVerificationMutation.isPending;

  return (
    <Stack gap="lg">
      <PageHeader
        title={partner.companyInfos?.name ?? 'Partenaire sans nom'}
        back={back}
        status={renderStatus(partnerStatus[partner.status])}
        actions={
          <>
            <Button
              variant="default"
              onClick={() =>
                setConfirmAction({
                  type: 'verification',
                  nextIsVerified: !partner.isVerified,
                })
              }
              disabled={loadingSensitiveAction}
            >
              {partner.isVerified ? 'Retirer la vérification' : 'Vérifier'}
            </Button>
            <Button
              variant="light"
              color={partner.status === 'active' ? 'red' : 'green'}
              onClick={() =>
                setConfirmAction({
                  type: 'status',
                  nextStatus: partner.status === 'active' ? 'suspended' : 'active',
                })
              }
              disabled={loadingSensitiveAction}
            >
              {partner.status === 'active' ? 'Suspendre' : 'Activer'}
            </Button>
          </>
        }
      />

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Stack gap="lg">
            <SectionCard title="Informations partenaire">
              <Stack gap="md">
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <TextInput
                    label="Nom du partenaire"
                    value={formState.name}
                    onChange={(event) =>
                      setFormState((current) => ({...current, name: event.currentTarget.value}))
                    }
                  />
                  <TextInput
                    label="Email"
                    value={formState.email}
                    onChange={(event) =>
                      setFormState((current) => ({...current, email: event.currentTarget.value}))
                    }
                  />
                  <TextInput
                    label="Téléphone"
                    value={formState.phoneNumber}
                    onChange={(event) =>
                      setFormState((current) => ({
                        ...current,
                        phoneNumber: event.currentTarget.value,
                      }))
                    }
                  />
                  <TextInput
                    label="RCCM"
                    value={formState.rccm}
                    onChange={(event) =>
                      setFormState((current) => ({...current, rccm: event.currentTarget.value}))
                    }
                  />
                  <TextInput
                    label="Ville"
                    value={formState.city}
                    onChange={(event) =>
                      setFormState((current) => ({...current, city: event.currentTarget.value}))
                    }
                  />
                  <TextInput
                    label="Pays"
                    value={formState.country}
                    onChange={(event) =>
                      setFormState((current) => ({...current, country: event.currentTarget.value}))
                    }
                  />
                  <TextInput
                    label="Rue"
                    value={formState.street}
                    onChange={(event) =>
                      setFormState((current) => ({...current, street: event.currentTarget.value}))
                    }
                  />
                  <TextInput
                    label="Code postal"
                    value={formState.zipCode}
                    onChange={(event) =>
                      setFormState((current) => ({...current, zipCode: event.currentTarget.value}))
                    }
                  />
                </SimpleGrid>
                <Group grow align="end">
                  <Select
                    label="Statut"
                    data={editableStatusOptions}
                    value={formState.status}
                    onChange={(value) =>
                      setFormState((current) => ({
                        ...current,
                        status: (value as PartnerStatus) || 'active',
                      }))
                    }
                    allowDeselect={false}
                  />
                  <Switch
                    label="Compte vérifié"
                    checked={formState.isVerified}
                    onChange={(event) =>
                      setFormState((current) => ({
                        ...current,
                        isVerified: event.currentTarget.checked,
                      }))
                    }
                  />
                </Group>
                <Group justify="flex-end">
                  <Button variant="default" onClick={() => setFormState(createFormState(partner))}>
                    Réinitialiser
                  </Button>
                  <Button
                    onClick={() => updatePartnerMutation.mutate()}
                    loading={updatePartnerMutation.isPending}
                    disabled={!formState.name.trim()}
                  >
                    Enregistrer
                  </Button>
                </Group>
              </Stack>
            </SectionCard>

            <TableCard
              title="Comptes carburant"
              minWidth={720}
              loading={partnerAccountsQuery.isLoading}
              empty={accounts.length === 0}
              emptyMessage="Aucun compte carburant trouvé pour ce partenaire."
              error={partnerAccountsQuery.isError ? 'Chargement des comptes impossible.' : null}
            >
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Type</Table.Th>
                    <Table.Th>Environnement</Table.Th>
                    <Table.Th ta="right">Solde</Table.Th>
                    <Table.Th ta="right">Solde partenaire</Table.Th>
                    <Table.Th>Synchro</Table.Th>
                    <Table.Th>État</Table.Th>
                    <Table.Th>Mise à jour</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {accounts.map((account: PartnerAccount) => (
                    <Table.Tr key={account._id}>
                      <Table.Td>
                        {account.type ? (accountTypeLabel[account.type] ?? account.type) : '—'}
                      </Table.Td>
                      <Table.Td tt="capitalize">{account.env ?? '—'}</Table.Td>
                      <Table.Td ta="right">{formatXof(account.balance)}</Table.Td>
                      <Table.Td ta="right">{formatXof(account.partnerBalance)}</Table.Td>
                      <Table.Td>
                        {renderStatus(
                          account.partnerSyncStatus && syncStatus[account.partnerSyncStatus]
                        )}
                      </Table.Td>
                      <Table.Td>{renderActive(account.isActive)}</Table.Td>
                      <Table.Td>{formatDate(account.updatedAt)}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </TableCard>

            <TableCard
              title="Conducteurs"
              minWidth={640}
              loading={partnerDriversQuery.isLoading}
              empty={drivers.length === 0}
              emptyMessage="Aucun conducteur associé à ce partenaire."
              error={partnerDriversQuery.isError ? 'Chargement des conducteurs impossible.' : null}
            >
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Conducteur</Table.Th>
                    <Table.Th>Contact</Table.Th>
                    <Table.Th>Statut</Table.Th>
                    <Table.Th>Carte carburant</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {drivers.map((driver: PartnerDriver) => (
                    <Table.Tr key={driver._id}>
                      <Table.Td>
                        <Text size="sm" fw={500}>
                          {buildDriverName(driver)}
                        </Text>
                        <Text size="sm" c="dimmed">
                          {driver.reference ?? '—'}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{driver.email ?? '—'}</Text>
                        <Text size="sm" c="dimmed">
                          {driver.phoneNumber ?? '—'}
                        </Text>
                      </Table.Td>
                      <Table.Td>{renderStatus(driver.status && partnerStatus[driver.status])}</Table.Td>
                      <Table.Td>
                        {renderStatus(driver.fuelCardStatus && fuelCardStatus[driver.fuelCardStatus])}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </TableCard>

            <TableCard
              title="Véhicules"
              minWidth={760}
              loading={partnerVehiclesQuery.isLoading}
              empty={vehicles.length === 0}
              emptyMessage="Aucun véhicule associé à ce partenaire."
              error={partnerVehiclesQuery.isError ? 'Chargement des véhicules impossible.' : null}
            >
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Véhicule</Table.Th>
                    <Table.Th>Immatriculation</Table.Th>
                    <Table.Th>Carburant</Table.Th>
                    <Table.Th ta="right">Kilométrage</Table.Th>
                    <Table.Th>Statut</Table.Th>
                    <Table.Th>Conducteur assigné</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {vehicles.map((vehicle: PartnerVehicle) => (
                    <Table.Tr key={vehicle._id}>
                      <Table.Td>
                        <Text size="sm" fw={500}>
                          {buildVehicleName(vehicle)}
                        </Text>
                        <Text size="sm" c="dimmed">
                          {vehicle.reference ?? '—'}
                        </Text>
                      </Table.Td>
                      <Table.Td>{vehicle.licensePlate ?? '—'}</Table.Td>
                      <Table.Td>{vehicle.fuelType ? fuelTypeLabel[vehicle.fuelType] : '—'}</Table.Td>
                      <Table.Td ta="right">{formatNumber(vehicle.mileage ?? 0)} km</Table.Td>
                      <Table.Td>{renderStatus(vehicle.status && vehicleStatus[vehicle.status])}</Table.Td>
                      <Table.Td>
                        {vehicle.assignedDriver
                          ? [vehicle.assignedDriver.firstName, vehicle.assignedDriver.lastName]
                              .filter(Boolean)
                              .join(' ')
                          : '—'}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </TableCard>

            <TableCard
              title="Admins compagnie"
              minWidth={560}
              loading={partnerAdminsQuery.isLoading}
              empty={admins.length === 0}
              emptyMessage="Aucun admin compagnie trouvé."
              error={partnerAdminsQuery.isError ? 'Chargement des admins impossible.' : null}
            >
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Nom</Table.Th>
                    <Table.Th>Email</Table.Th>
                    <Table.Th>Rôle</Table.Th>
                    <Table.Th>État</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {admins.map((admin: PartnerAdminMember) => (
                    <Table.Tr key={admin._id}>
                      <Table.Td>{buildMemberName(admin)}</Table.Td>
                      <Table.Td>{admin.personalInfos?.email ?? '—'}</Table.Td>
                      <Table.Td>{admin.role?.label ?? admin.role?.value ?? '—'}</Table.Td>
                      <Table.Td>{renderActive(admin.active)}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </TableCard>

            <TableCard
              title="Membres entreprise"
              minWidth={560}
              loading={partnerMembersQuery.isLoading}
              empty={members.length === 0}
              emptyMessage="Aucun membre entreprise trouvé."
              error={partnerMembersQuery.isError ? 'Chargement des membres impossible.' : null}
            >
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Nom</Table.Th>
                    <Table.Th>Email</Table.Th>
                    <Table.Th>Téléphone</Table.Th>
                    <Table.Th>État</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {members.map((member: PartnerEmployee) => (
                    <Table.Tr key={member._id}>
                      <Table.Td>{buildMemberName(member)}</Table.Td>
                      <Table.Td>{member.personalInfos?.email ?? '—'}</Table.Td>
                      <Table.Td>{member.phoneNumber ?? '—'}</Table.Td>
                      <Table.Td>{renderActive(member.active)}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </TableCard>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack gap="lg">
            <SectionCard title="Résumé">
              <InfoList
                rows={[
                  { label: 'Référence', value: partner.reference },
                  { label: 'Statut', value: renderStatus(partnerStatus[partner.status]) },
                  {
                    label: 'Vérification',
                    value: renderStatus(
                      partner.isVerified
                        ? { tone: 'success', label: 'Vérifié' }
                        : { tone: 'warning', label: 'Non vérifié' }
                    ),
                  },
                  {
                    label: 'Membres actifs',
                    value: formatNumber(partnerStatsQuery.data?.members?.active ?? 0),
                  },
                  { label: 'Création', value: formatDate(partner.createdAt) },
                ]}
              />
            </SectionCard>
            <SectionCard
              title="Soldes carburant"
              description="Comptes et soldes visibles pour ce partenaire dans l’environnement courant."
            >
              <InfoList
                rows={[
                  { label: 'Exposition totale', value: formatXof(accountSummary.total) },
                  { label: 'Solde collecte', value: formatXof(accountSummary.collect) },
                  { label: 'Solde carburant', value: formatXof(accountSummary.fuel) },
                ]}
              />
            </SectionCard>
          </Stack>
        </Grid.Col>
      </Grid>

      <ConfirmModal
        opened={Boolean(confirmAction)}
        title={confirmCopy?.title ?? 'Confirmer'}
        body={confirmCopy?.description}
        confirmLabel={confirmCopy?.confirmLabel ?? 'Confirmer'}
        danger={confirmCopy?.danger}
        loading={loadingSensitiveAction}
        onConfirm={handleConfirm}
        onClose={() => setConfirmAction(null)}
      />
    </Stack>
  );
}
