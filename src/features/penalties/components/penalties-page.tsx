import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Button,
  Group,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Link } from 'react-router-dom';

import {
  disableInactivityPenalty,
  listPenalties,
  restoreAllPenalties,
  restoreDriverPenalty,
} from '../api';

const money = (cents: number) =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'XOF',
    maximumFractionDigits: 0,
  }).format((cents || 0) / 100);

export function PenaltiesPage() {
  const queryClient = useQueryClient();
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

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-start">
        <div>
          <Title order={2}>Pénalités inactivité</Title>
          <Text c="dimmed" size="sm">
            Restitution idempotente vers la jauge bonus · écriture grand livre
          </Text>
        </div>
        <Group>
          <Button
            variant="light"
            color="orange"
            loading={disableMut.isPending}
            disabled={rule != null && !rule.active}
            onClick={() => {
              if (
                window.confirm(
                  'Désactiver définitivement la pénalité d’inactivité (0 F/jour) ?'
                )
              ) {
                disableMut.mutate();
              }
            }}
          >
            Désactiver la règle
          </Button>
          <Button
            color="teal"
            loading={restoreAllMut.isPending}
            disabled={restorableTotal <= 0}
            onClick={() => {
              if (
                window.confirm(
                  `Restituer ${money(restorableTotal)} à tous les chauffeurs concernés ? Opération unique par chauffeur.`
                )
              ) {
                restoreAllMut.mutate();
              }
            }}
          >
            Restituer tous
          </Button>
        </Group>
      </Group>

      <Group gap="md">
        <Badge size="lg" color={rule?.active ? 'red' : 'green'} variant="light">
          Règle : {rule?.active ? 'active' : 'off'}
          {rule?.body?.perDayCents != null
            ? ` · ${money(rule.body.perDayCents)}/j`
            : ''}
        </Badge>
        <Text size="sm" c="dimmed">
          Restituable total : {money(restorableTotal)}
        </Text>
      </Group>

      {query.isLoading ? (
        <Text c="dimmed">Chargement…</Text>
      ) : items.length === 0 ? (
        <Text c="dimmed">Aucune pénalité prélevée.</Text>
      ) : (
        <Table striped withTableBorder highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Chauffeur</Table.Th>
              <Table.Th>Prélevé</Table.Th>
              <Table.Th>Déjà restitué</Table.Th>
              <Table.Th>Restituable</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {items.map((row) => (
              <Table.Tr key={row.driverId}>
                <Table.Td>
                  <Text
                    component={Link}
                    to={`/drivers/${row.driverId}`}
                    c="blue"
                    fw={600}
                    size="sm"
                  >
                    {row.driverId}
                  </Text>
                </Table.Td>
                <Table.Td>{money(row.deductedCents)}</Table.Td>
                <Table.Td>{money(row.restoredCents)}</Table.Td>
                <Table.Td>{money(row.restorableCents)}</Table.Td>
                <Table.Td>
                  <Button
                    size="xs"
                    variant="light"
                    disabled={row.restorableCents <= 0 || restoreOneMut.isPending}
                    loading={
                      restoreOneMut.isPending &&
                      restoreOneMut.variables === row.driverId
                    }
                    onClick={() => {
                      if (
                        window.confirm(
                          `Restituer ${money(row.restorableCents)} à ce chauffeur ?`
                        )
                      ) {
                        restoreOneMut.mutate(row.driverId);
                      }
                    }}
                  >
                    Restituer
                  </Button>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}
