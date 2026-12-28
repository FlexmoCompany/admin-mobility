import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Stack, Table, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Link } from 'react-router-dom';

import { formatNumber, formatXof } from '@/shared/lib/format';
import { ConfirmModal } from '@/shared/ui/confirm-modal';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { TableCard } from '@/shared/ui/table-card';

import {
  disableInactivityPenalty,
  listPenalties,
  restoreAllPenalties,
  restoreDriverPenalty,
} from '../api';
import { PenaltyRuleCard } from './penalty-rule-card';

const money = (cents: number) => formatXof((cents || 0) / 100);

type Pending =
  | { type: 'disable' }
  | { type: 'restoreAll'; total: number }
  | { type: 'restoreOne'; driverId: string; amount: number };

export function PenaltiesPage() {
  const queryClient = useQueryClient();
  // Le contenu reste en place pendant l'animation de fermeture du modal.
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirmOpened, setConfirmOpened] = useState(false);
  const askConfirm = (next: Pending) => {
    setPending(next);
    setConfirmOpened(true);
  };
  const query = useQuery({
    queryKey: ['penalties'],
    queryFn: listPenalties,
  });

  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ['penalties'] });

  const disableMut = useMutation({
    mutationFn: disableInactivityPenalty,
    onSuccess: (r) => {
      notifications.show({
        color: 'green',
        title: r.alreadyOff ? 'Déjà désactivée' : 'Pénalité désactivée',
        message: 'Plus de prélèvement pour jours d’inactivité.',
      });
      invalidate();
    },
    onError: (e: Error) =>
      notifications.show({ color: 'red', title: 'Erreur', message: e.message }),
  });

  const restoreOneMut = useMutation({
    mutationFn: restoreDriverPenalty,
    onSuccess: (r) => {
      const applied = r.result.restoredAppliedCents || 0;
      if (applied <= 0) {
        notifications.show({
          color: 'orange',
          title: 'Rien à restituer',
          message: `Prélevé ${money(r.result.deductedCents || 0)} · déjà restitué ${money(r.result.restoredCents || 0)}`,
        });
      } else {
        notifications.show({
          color: 'green',
          title: 'Restitué',
          message: money(applied),
        });
      }
      invalidate();
    },
    onError: (e: Error) =>
      notifications.show({ color: 'red', title: 'Erreur', message: e.message }),
  });

  const restoreAllMut = useMutation({
    mutationFn: restoreAllPenalties,
    onSuccess: (r) => {
      const applied = r.restoredAppliedCents || 0;
      if (applied <= 0) {
        notifications.show({
          color: 'orange',
          title: 'Rien à restituer',
          message: 'Aucun montant restorable.',
        });
      } else {
        notifications.show({
          color: 'green',
          title: 'Restitution globale',
          message: `${r.count} chauffeur(s) · ${money(applied)}`,
        });
      }
      invalidate();
    },
    onError: (e: Error) =>
      notifications.show({ color: 'red', title: 'Erreur', message: e.message }),
  });

  const items = query.data?.items ?? [];
  const rule = query.data?.penaltyRule;
  const restorableTotal = items.reduce((s, i) => s + i.restorableCents, 0);

  const sum = (pick: (row: (typeof items)[number]) => number) =>
    query.data ? money(items.reduce((s, i) => s + pick(i), 0)) : '—';

  const confirm = () => {
    if (pending?.type === 'disable') disableMut.mutate();
    if (pending?.type === 'restoreAll') restoreAllMut.mutate();
    if (pending?.type === 'restoreOne') restoreOneMut.mutate(pending.driverId);
    setConfirmOpened(false);
  };

  const confirmContent = {
    disable: {
      title: 'Désactiver la règle',
      body: 'Désactiver la pénalité d’inactivité ? Rien ne sera plus retiré aux chauffeurs.',
      label: 'Désactiver la règle',
    },
    restoreAll: {
      title: 'Restituer tous',
      body: `Restituer ${money(pending?.type === 'restoreAll' ? pending.total : 0)} à tous les chauffeurs concernés ? Opération unique par chauffeur.`,
      label: 'Restituer tous',
    },
    restoreOne: {
      title: 'Restituer',
      body: `Restituer ${money(pending?.type === 'restoreOne' ? pending.amount : 0)} à ce chauffeur ?`,
      label: 'Restituer',
    },
  }[pending?.type ?? 'disable'];

  return (
    <Stack gap="lg">
      <PageHeader
        title="Pénalités inactivité"
        superadmin
        actions={
          <>
            <Button
              variant="light"
              color="red"
              loading={disableMut.isPending}
              disabled={rule != null && !rule.active}
              onClick={() => askConfirm({ type: 'disable' })}
            >
              Désactiver la règle
            </Button>
            <Button
              loading={restoreAllMut.isPending}
              disabled={restorableTotal <= 0}
              onClick={() => askConfirm({ type: 'restoreAll', total: restorableTotal })}
            >
              Restituer tous
            </Button>
          </>
        }
      />

      <Text c="dimmed" size="sm">
        Restitution idempotente vers la jauge bonus · écriture grand livre
      </Text>

      <KpiGrid>
        <KpiCard
          label="Règle"
          value={query.data ? (rule?.active ? 'Active' : 'Désactivée') : '—'}
          tone={query.data ? (rule?.active ? 'error' : 'success') : 'neutral'}
          hint={rule?.body?.perDayCents != null ? `${money(rule.body.perDayCents)}/j` : undefined}
        />
        <KpiCard label="Total prélevé" value={sum((i) => i.deductedCents)} />
        <KpiCard label="Déjà restitué" value={sum((i) => i.restoredCents)} />
        <KpiCard
          label="Restituable total"
          value={query.data ? money(restorableTotal) : '—'}
          tone={restorableTotal > 0 ? 'warning' : 'neutral'}
        />
      </KpiGrid>

      {rule ? <PenaltyRuleCard rule={rule} /> : null}

      <TableCard
        title={query.data ? `Chauffeurs prélevés (${formatNumber(items.length)})` : 'Chauffeurs prélevés'}
        loading={query.isLoading}
        error={query.isError ? query.error.message : null}
        empty={!query.isError && items.length === 0}
        emptyMessage="Aucune pénalité prélevée."
      >
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Chauffeur</Table.Th>
              <Table.Th ta="right">Prélevé</Table.Th>
              <Table.Th ta="right">Déjà restitué</Table.Th>
              <Table.Th ta="right">Restituable</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {items.map((row) => (
              <Table.Tr key={row.driverId}>
                <Table.Td>
                  <Text component={Link} to={`/drivers/${row.driverId}`} c="var(--fm-brand-text)" fw={600} size="sm">
                    {row.driverId}
                  </Text>
                </Table.Td>
                <Table.Td ta="right">{money(row.deductedCents)}</Table.Td>
                <Table.Td ta="right">{money(row.restoredCents)}</Table.Td>
                <Table.Td ta="right" fw={600}>
                  {money(row.restorableCents)}
                </Table.Td>
                <Table.Td ta="right">
                  <Button
                    size="xs"
                    variant="light"
                    disabled={row.restorableCents <= 0 || restoreOneMut.isPending}
                    loading={restoreOneMut.isPending && restoreOneMut.variables === row.driverId}
                    onClick={() =>
                      askConfirm({ type: 'restoreOne', driverId: row.driverId, amount: row.restorableCents })
                    }
                  >
                    Restituer
                  </Button>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </TableCard>

      <ConfirmModal
        opened={confirmOpened}
        title={confirmContent.title}
        body={confirmContent.body}
        confirmLabel={confirmContent.label}
        danger={pending?.type === 'disable'}
        onConfirm={confirm}
        onClose={() => setConfirmOpened(false)}
      />
    </Stack>
  );
}
