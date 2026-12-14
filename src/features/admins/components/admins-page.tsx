import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActionIcon,
  Button,
  Group,
  Select,
  Stack,
  Table,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconEdit,
  IconPlus,
  IconSearch,
  IconUserCheck,
  IconUserOff,
} from '@tabler/icons-react';

import { formatDate, formatNumber } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { TableCard } from '@/shared/ui/table-card';

import type {
  AdminRecord,
  AdminRole,
  AdminStatus,
  CreateAdminPayload,
  UpdateAdminPayload,
} from '@/features/admins/api/admins-api';

import {
  createAdmin,
  listAdmins,
  toggleAdminStatus,
  updateAdmin,
} from '../api/admins-api';
import { AdminFormModal } from './admin-form-modal';

const roleFilterOptions = [
  { value: '', label: 'Tous les rôles' },
  { value: 'superadmin', label: 'Superadmin' },
  { value: 'admin', label: 'Admin' },
  { value: 'developer', label: 'Développeur' },
];

const statusFilterOptions = [
  { value: '', label: 'Tous les statuts' },
  { value: 'active', label: 'Actif' },
  { value: 'inactive', label: 'Inactif' },
  { value: 'suspended', label: 'Suspendu' },
];

const verifiedFilterOptions = [
  { value: '', label: 'Vérification : tous' },
  { value: 'true', label: 'Vérifiés' },
  { value: 'false', label: 'Non vérifiés' },
];

const toneByStatus: Record<AdminStatus, Tone> = {
  active: 'success',
  inactive: 'neutral',
  suspended: 'error',
};

const labelByStatus: Record<AdminStatus, string> = {
  active: 'Actif',
  inactive: 'Inactif',
  suspended: 'Suspendu',
};

const labelByRole: Record<AdminRole, string> = {
  superadmin: 'Superadmin',
  admin: 'Admin',
  developer: 'Développeur',
};

export function AdminsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [role, setRole] = useState<'' | AdminRole>('');
  const [status, setStatus] = useState<'' | AdminStatus>('');
  const [verified, setVerified] = useState<'' | 'true' | 'false'>('');
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedAdmin, setSelectedAdmin] = useState<AdminRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const adminsQuery = useQuery({
    queryKey: ['admins', page, searchTerm, role, status, verified],
    queryFn: async () => {
      const response = await listAdmins({
        page,
        limit: 10,
        searchTerm,
        role,
        status,
        verified,
      });

      if (!response.success) {
        throw new Error('Chargement des admins impossible.');
      }

      return response;
    },
  });

  const refreshAdmins = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admins'] });
  };

  const createMutation = useMutation({
    mutationFn: async (payload: CreateAdminPayload) => {
      const response = await createAdmin(payload);
      if (!response.success) {
        throw new Error(response.message || 'Création admin impossible.');
      }

      return response;
    },
    onSuccess: async (response) => {

      setIsModalOpen(false);
      setSelectedAdmin(null);
      await refreshAdmins();
      notifications.show({
        color: 'green',
        title: 'Admin créé',
        message: response.message || 'Le compte admin a été créé.',
      });
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Création impossible',
        message: error instanceof Error ? error.message : 'Le compte admin n’a pas pu être créé.',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      adminId,
      payload,
    }: {
      adminId: string;
      payload: UpdateAdminPayload;
    }) => {
      const response = await updateAdmin(adminId, payload);
      if (!response.success) {
        throw new Error(response.message || 'Mise à jour admin impossible.');
      }

      return response;
    },
    onSuccess: async (response) => {

      setIsModalOpen(false);
      setSelectedAdmin(null);
      await refreshAdmins();
      notifications.show({
        color: 'green',
        title: 'Admin mis à jour',
        message: response.message || 'Les informations admin ont été modifiées.',
      });
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Mise à jour impossible',
        message: error instanceof Error ? error.message : 'La mise à jour admin a échoué.',
      });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({
      adminId,
      nextStatus,
    }: {
      adminId: string;
      nextStatus: AdminStatus;
    }) => {
      const response = await toggleAdminStatus(adminId, nextStatus);
      if (!response.success) {
        throw new Error(response.message || 'Changement de statut impossible.');
      }

      return response;
    },
    onSuccess: async (response) => {

      await refreshAdmins();
      notifications.show({
        color: 'green',
        title: 'Statut mis à jour',
        message: response.message || 'Le statut admin a bien changé.',
      });
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Action impossible',
        message:
          error instanceof Error ? error.message : 'Le statut admin n’a pas pu être modifié.',
      });
    },
  });

  const overview = useMemo(() => {
    const admins = adminsQuery.data?.admins ?? [];
    return {
      total: adminsQuery.data?.count ?? 0,
      active: admins.filter((admin) => admin.status === 'active').length,
      suspended: admins.filter((admin) => admin.status === 'suspended').length,
      superadmins: admins.filter((admin) => admin.role === 'superadmin').length,
    };
  }, [adminsQuery.data]);

  const openCreateModal = () => {
    setModalMode('create');
    setSelectedAdmin(null);
    setIsModalOpen(true);
  };

  const openEditModal = (admin: AdminRecord) => {
    setModalMode('edit');
    setSelectedAdmin(admin);
    setIsModalOpen(true);
  };

  const handleToggleStatus = (admin: AdminRecord) => {
    const nextStatus: AdminStatus =
      admin.status === 'suspended' ? 'active' : 'suspended';
    toggleStatusMutation.mutate({ adminId: admin._id, nextStatus });
  };

  const rows = adminsQuery.data?.admins ?? [];

  return (
    <Stack gap="lg">
      <PageHeader
        title="Gestion des admins"
        superadmin
        actions={
          <Button leftSection={<IconPlus size={16} />} onClick={openCreateModal}>
            Créer un admin
          </Button>
        }
      />

      <KpiGrid>
        <KpiCard label="Total admins" value={formatNumber(overview.total)} />
        <KpiCard label="Actifs" value={formatNumber(overview.active)} hint="Sur la page affichée" tone="success" />
        <KpiCard
          label="Suspendus"
          value={formatNumber(overview.suspended)}
          hint="Sur la page affichée"
          tone={overview.suspended ? 'error' : 'neutral'}
        />
        <KpiCard label="Superadmins" value={formatNumber(overview.superadmins)} hint="Sur la page affichée" />
      </KpiGrid>

      <TableCard
        minWidth={960}
        loading={adminsQuery.isLoading}
        empty={!adminsQuery.isError && rows.length === 0}
        emptyMessage="Aucun admin ne correspond aux filtres courants."
        error={adminsQuery.isError ? 'Impossible de charger la liste des admins.' : null}
        pagination={{
          page,
          limit: 10,
          total: adminsQuery.data?.count ?? 0,
          totalPages: adminsQuery.data?.totalPages ?? 1,
          noun: 'comptes admin',
          onChange: setPage,
        }}
        toolbar={
          <>
            <TextInput
              aria-label="Recherche"
              leftSection={<IconSearch size={16} />}
              placeholder="Nom, email, rôle, téléphone"
              value={searchTerm}
              w={280}
              onChange={(event) => {
                setPage(1);
                setSearchTerm(event.currentTarget.value);
              }}
            />
            <Select
              aria-label="Rôle"
              data={roleFilterOptions}
              value={role}
              w={170}
              onChange={(value) => {
                setPage(1);
                setRole(((value as AdminRole) || '') as '' | AdminRole);
              }}
            />
            <Select
              aria-label="Statut"
              data={statusFilterOptions}
              value={status}
              w={170}
              onChange={(value) => {
                setPage(1);
                setStatus(((value as AdminStatus) || '') as '' | AdminStatus);
              }}
            />
            <Select
              aria-label="Vérification"
              data={verifiedFilterOptions}
              value={verified}
              w={190}
              onChange={(value) => {
                setPage(1);
                setVerified(((value as 'true' | 'false') || '') as '' | 'true' | 'false');
              }}
            />
          </>
        }
      >
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Nom</Table.Th>
              <Table.Th>Email</Table.Th>
              <Table.Th>Téléphone</Table.Th>
              <Table.Th>Rôle</Table.Th>
              <Table.Th>Statut</Table.Th>
              <Table.Th>Vérifié</Table.Th>
              <Table.Th>Créé le</Table.Th>
              <Table.Th ta="right">Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((admin) => (
              <Table.Tr key={admin._id}>
                <Table.Td fw={600}>{admin.fullname}</Table.Td>
                <Table.Td>{admin.email}</Table.Td>
                <Table.Td className="tabular">{admin.phoneNumber}</Table.Td>
                <Table.Td>{labelByRole[admin.role] ?? admin.role}</Table.Td>
                <Table.Td>
                  <StatusBadge tone={toneByStatus[admin.status] ?? 'neutral'}>
                    {labelByStatus[admin.status] ?? admin.status}
                  </StatusBadge>
                </Table.Td>
                <Table.Td>
                  <StatusBadge tone={admin.verified ? 'success' : 'warning'}>
                    {admin.verified ? 'Oui' : 'Non'}
                  </StatusBadge>
                </Table.Td>
                <Table.Td>{formatDate(admin.createdAt)}</Table.Td>
                <Table.Td>
                  <Group gap="xs" justify="flex-end" wrap="nowrap">
                    <Tooltip label="Modifier">
                      <ActionIcon
                        variant="light"
                        color="blue"
                        onClick={() => openEditModal(admin)}
                        aria-label={`Modifier ${admin.fullname}`}
                      >
                        <IconEdit size={16} />
                      </ActionIcon>
                    </Tooltip>
                    <Tooltip label={admin.status === 'suspended' ? 'Réactiver' : 'Suspendre'}>
                      <ActionIcon
                        variant="light"
                        color={admin.status === 'suspended' ? 'green' : 'red'}
                        onClick={() => handleToggleStatus(admin)}
                        aria-label={
                          admin.status === 'suspended'
                            ? `Réactiver ${admin.fullname}`
                            : `Suspendre ${admin.fullname}`
                        }
                      >
                        {admin.status === 'suspended' ? (
                          <IconUserCheck size={16} />
                        ) : (
                          <IconUserOff size={16} />
                        )}
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </TableCard>

      <AdminFormModal
        opened={isModalOpen}
        mode={modalMode}
        admin={selectedAdmin}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={() => setIsModalOpen(false)}
        onSubmit={async (payload) => {
          if (modalMode === 'create') {
            await createMutation.mutateAsync(payload as CreateAdminPayload);
            return;
          }

          if (!selectedAdmin?._id) return;
          await updateMutation.mutateAsync({
            adminId: selectedAdmin._id,
            payload: payload as UpdateAdminPayload,
          });
        }}
      />
    </Stack>
  );
}
