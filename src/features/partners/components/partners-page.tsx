import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ActionIcon, Button, Group, Menu, Select, Stack, Table, Text, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconDots, IconRefresh, IconSearch, IconUserCheck, IconUserOff, IconX } from '@tabler/icons-react';

import {
  listPartners,
  togglePartnerStatus,
  updatePartner,
} from '@/features/partners/api/partners-api';
import type { PartnerCompany, PartnerStatus } from '@/features/partners/types';
import { formatDate, formatNumber, formatXof } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { ConfirmModal } from '@/shared/ui/confirm-modal';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { TableCard } from '@/shared/ui/table-card';

const statusOptions = [
  {value: '', label: 'Tous les statuts'},
  {value: 'active', label: 'Actif'},
  {value: 'inactive', label: 'Inactif'},
  {value: 'suspended', label: 'Suspendu'},
];

const verificationOptions = [
  {value: '', label: 'Tous'},
  {value: 'true', label: 'Vérifiés'},
  {value: 'false', label: 'Non vérifiés'},
];

const toneByStatus: Record<PartnerStatus, Tone> = {
  active: 'success',
  inactive: 'neutral',
  suspended: 'error',
};

const labelByStatus: Record<PartnerStatus, string> = {
  active: 'Actif',
  inactive: 'Inactif',
  suspended: 'Suspendu',
};

type ConfirmAction =
  | {
      type: 'status';
      partner: PartnerCompany;
      nextStatus: PartnerStatus;
    }
  | {
      type: 'verification';
      partner: PartnerCompany;
      nextIsVerified: boolean;
    };

export function PartnersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'' | PartnerStatus>('');
  const [verificationFilter, setVerificationFilter] = useState<'' | 'true' | 'false'>('');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  const partnersQuery = useQuery({
    queryKey: ['partners', page, searchTerm, verificationFilter, statusFilter],
    queryFn: async () => {
      const response = await listPartners({
        page,
        limit: 10,
        searchTerm,
        isVerified: verificationFilter,
        status: statusFilter,
      });

      if (!response.success) {
        throw new Error('Chargement des partenaires impossible.');
      }

      return response;
    },
    placeholderData: (previousData) => previousData,
  });

  const visiblePartners = partnersQuery.data?.companies ?? [];

  const refreshPartners = async () => {
    await queryClient.invalidateQueries({queryKey: ['partners']});
  };

  const toggleStatusMutation = useMutation({
    mutationFn: async ({companyId, status}: {companyId: string; status: PartnerStatus}) => {
      const response = await togglePartnerStatus(companyId, status);
      if (!response.success) {
        throw new Error(response.message || 'Changement de statut impossible.');
      }

      return response;
    },
    onSuccess: async (response) => {
      await refreshPartners();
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
    mutationFn: async ({companyId, isVerified}: {companyId: string; isVerified: boolean}) => {
      const response = await updatePartner(companyId, {
        company: {isVerified},
      });

      if (!response.success) {
        throw new Error(response.message || 'Mise à jour de la vérification impossible.');
      }

      return response;
    },
    onSuccess: async (response) => {
      await refreshPartners();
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

  const overview = useMemo(() => {
    return {
      totalPartners: visiblePartners.length,
      verifiedPartners: visiblePartners.filter((company) => company.isVerified).length,
      activePartners: visiblePartners.filter((company) => company.status === 'active').length,
      productionExposure: visiblePartners.reduce(
        (total, company) => total + (company.productionBalance ?? 0),
        0
      ),
    };
  }, [visiblePartners]);

  const loadingMutation = toggleStatusMutation.isPending || toggleVerificationMutation.isPending;

  const handleConfirm = async () => {
    if (!confirmAction) return;

    if (confirmAction.type === 'status') {
      toggleStatusMutation.mutate({
        companyId: confirmAction.partner._id,
        status: confirmAction.nextStatus,
      });
    } else {
      toggleVerificationMutation.mutate({
        companyId: confirmAction.partner._id,
        isVerified: confirmAction.nextIsVerified,
      });
    }

    setConfirmAction(null);
  };

  const confirmationCopy = (() => {
    if (!confirmAction) {
      return null;
    }

    if (confirmAction.type === 'status') {
      const isSuspending = confirmAction.nextStatus === 'suspended';
      return {
        title: isSuspending ? 'Confirmer la suspension' : 'Confirmer l’activation',
        description: isSuspending
          ? `Le partenaire ${confirmAction.partner.companyInfos?.name ?? confirmAction.partner.reference} sera suspendu.`
          : `Le partenaire ${confirmAction.partner.companyInfos?.name ?? confirmAction.partner.reference} sera réactivé.`,
        confirmLabel: isSuspending ? 'Suspendre' : 'Activer',
        danger: isSuspending,
      };
    }

    return {
      title: confirmAction.nextIsVerified
        ? 'Confirmer la vérification'
        : 'Retirer la vérification',
      description: confirmAction.nextIsVerified
        ? `Le partenaire ${confirmAction.partner.companyInfos?.name ?? confirmAction.partner.reference} sera marqué comme vérifié.`
        : `La vérification du partenaire ${confirmAction.partner.companyInfos?.name ?? confirmAction.partner.reference} sera retirée.`,
      confirmLabel: confirmAction.nextIsVerified ? 'Vérifier' : 'Retirer',
      danger: false,
    };
  })();

  const isLoading = partnersQuery.isLoading;

  return (
    <Stack gap="lg">
      <PageHeader title="Partenaires" context="Portefeuille partenaire" />

      <KpiGrid>
        <KpiCard label="Total partenaires" value={formatNumber(partnersQuery.data?.total)} />
        <KpiCard
          label="Partenaires vérifiés"
          value={isLoading ? '—' : formatNumber(overview.verifiedPartners)}
          hint="Sur la page affichée"
        />
        <KpiCard
          label="Partenaires actifs"
          value={isLoading ? '—' : formatNumber(overview.activePartners)}
          hint="Sur la page affichée"
        />
        <KpiCard
          label="Exposition production"
          value={isLoading ? '—' : formatXof(overview.productionExposure)}
          hint="Sur la page affichée"
        />
      </KpiGrid>

      <TableCard
        minWidth={900}
        loading={isLoading}
        empty={visiblePartners.length === 0}
        emptyMessage="Aucun partenaire ne correspond aux filtres actuels."
        error={
          partnersQuery.isError
            ? 'Impossible de charger les partenaires. Vérifie la connexion au tiers-service et la session admin.'
            : null
        }
        pagination={{
          page,
          limit: 10,
          total: partnersQuery.data?.total ?? 0,
          totalPages: partnersQuery.data?.totalPages ?? 1,
          noun: 'partenaires',
          onChange: setPage,
        }}
        toolbar={
          <>
            <TextInput
              aria-label="Rechercher un partenaire"
              leftSection={<IconSearch size={16} />}
              placeholder="Nom, email, téléphone, référence"
              w={300}
              value={searchTerm}
              onChange={(event) => {
                setPage(1);
                setSearchTerm(event.currentTarget.value);
              }}
            />
            <Select
              aria-label="Filtrer par statut"
              data={statusOptions}
              value={statusFilter}
              w={180}
              onChange={(value) => {
                setPage(1);
                setStatusFilter(((value as PartnerStatus) || '') as '' | PartnerStatus);
              }}
            />
            <Select
              aria-label="Filtrer par vérification"
              data={verificationOptions}
              value={verificationFilter}
              w={180}
              onChange={(value) => {
                setPage(1);
                setVerificationFilter(((value as 'true' | 'false') || '') as '' | 'true' | 'false');
              }}
            />
          </>
        }
        actions={
          <Button
            variant="default"
            leftSection={<IconRefresh size={16} />}
            onClick={() => void refreshPartners()}
          >
            Actualiser
          </Button>
        }
      >
        <Table horizontalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Partenaire</Table.Th>
              <Table.Th>Contact</Table.Th>
              <Table.Th>Statut</Table.Th>
              <Table.Th ta="right">Membres · modules</Table.Th>
              <Table.Th ta="right">Solde prod</Table.Th>
              <Table.Th>Création</Table.Th>
              <Table.Th ta="right">Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {visiblePartners.map((company) => {
              const activeModulesCount =
                company.modules?.filter((module) => module.status === 'active').length ?? 0;

              return (
                <Table.Tr key={company._id}>
                  <Table.Td>
                    <Text fw={500} size="md">
                      {company.companyInfos?.name ?? 'Partenaire sans nom'}
                    </Text>
                    <Text size="sm" c="dimmed">
                      {company.reference} · {company.companyInfos?.rccm || 'RCCM non renseigné'}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{company.companyInfos?.email ?? '—'}</Text>
                    <Text size="sm" c="dimmed">
                      {company.companyInfos?.phoneNumber ?? '—'}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Stack gap={4} align="flex-start">
                      <StatusBadge tone={toneByStatus[company.status]}>
                        {labelByStatus[company.status]}
                      </StatusBadge>
                      <StatusBadge tone={company.isVerified ? 'success' : 'warning'}>
                        {company.isVerified ? 'Vérifié' : 'Non vérifié'}
                      </StatusBadge>
                    </Stack>
                  </Table.Td>
                  <Table.Td ta="right">
                    {formatNumber(company.companyMembers?.length ?? 0)} · {formatNumber(activeModulesCount)}
                  </Table.Td>
                  <Table.Td ta="right">{formatXof(company.productionBalance)}</Table.Td>
                  <Table.Td>{formatDate(company.createdAt)}</Table.Td>
                  <Table.Td>
                    <Group gap="xs" wrap="nowrap" justify="flex-end">
                      <Button
                        size="xs"
                        variant="default"
                        onClick={() => navigate(`/partners/${company._id}`)}
                        aria-label={`Voir ${company.reference}`}
                      >
                        Fiche
                      </Button>
                      <Menu position="bottom-end" width={230}>
                        <Menu.Target>
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            aria-label={`Autres actions ${company.reference}`}
                          >
                            <IconDots size={16} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item
                            leftSection={company.isVerified ? <IconX size={15} /> : <IconCheck size={15} />}
                            onClick={() =>
                              setConfirmAction({
                                type: 'verification',
                                partner: company,
                                nextIsVerified: !company.isVerified,
                              })
                            }
                            disabled={loadingMutation}
                          >
                            {company.isVerified ? 'Retirer la vérification' : 'Vérifier'}
                          </Menu.Item>
                          <Menu.Item
                            color={company.status === 'active' ? 'red' : 'green'}
                            leftSection={
                              company.status === 'active' ? (
                                <IconUserOff size={15} />
                              ) : (
                                <IconUserCheck size={15} />
                              )
                            }
                            onClick={() =>
                              setConfirmAction({
                                type: 'status',
                                partner: company,
                                nextStatus: company.status === 'active' ? 'suspended' : 'active',
                              })
                            }
                            disabled={loadingMutation}
                          >
                            {company.status === 'active' ? 'Suspendre' : 'Activer'}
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

      <ConfirmModal
        opened={Boolean(confirmAction)}
        title={confirmationCopy?.title ?? 'Confirmer'}
        body={confirmationCopy?.description}
        confirmLabel={confirmationCopy?.confirmLabel ?? 'Confirmer'}
        danger={confirmationCopy?.danger}
        loading={loadingMutation}
        onConfirm={() => void handleConfirm()}
        onClose={() => setConfirmAction(null)}
      />
    </Stack>
  );
}
