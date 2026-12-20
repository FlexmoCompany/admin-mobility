import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Group, Progress, Skeleton, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconGift } from '@tabler/icons-react';

import { formatXof } from '@/shared/lib/format';
import { ConfirmModal } from '@/shared/ui/confirm-modal';
import { SectionCard } from '@/shared/ui/section-card';

import { cashOutDriverBonus, getDriverBonus } from '../api/drivers-api';
import type { DriverBonusState } from '../types';

/** « 1er janvier », « 15 mars » : jour et mois à Abidjan (UTC). */
const formatPayoutDay = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'le 1er du mois prochain';
  }

  const options = { timeZone: 'Africa/Abidjan' } as const;
  const day = new Intl.DateTimeFormat('fr-FR', { ...options, day: 'numeric' }).format(date);
  const month = new Intl.DateTimeFormat('fr-FR', { ...options, month: 'long' }).format(date);
  return `le ${day === '1' ? '1er' : day} ${month}`;
};

/**
 * Bonus carburant du mois : le conducteur le garde dans sa jauge et l'encaisse
 * dès l’objectif atteint. L'admin peut le reverser sur la carte à sa place.
 */
export function DriverBonusSection({ driverId, driverName }: { driverId: string; driverName: string }) {
  const queryClient = useQueryClient();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const bonusQueryKey = ['drivers', driverId, 'bonus'];

  const bonusQuery = useQuery({
    queryKey: bonusQueryKey,
    queryFn: async (): Promise<DriverBonusState> => {
      const response = await getDriverBonus(driverId);
      if (!response.success) {
        throw new Error(response.message || 'Chargement du bonus impossible.');
      }

      return {
        availableBonus: response.availableBonus,
        targetBonus: response.targetBonus,
        canCashOut: response.canCashOut,
        autoPayoutAt: response.autoPayoutAt,
      };
    },
    enabled: Boolean(driverId),
    retry: false,
  });

  const cashOutMutation = useMutation({
    mutationFn: async () => {
      const response = await cashOutDriverBonus(driverId);
      if (!response.success) {
        throw new Error(response.message || 'Reversement du bonus impossible.');
      }

      return response;
    },
    onSuccess: (response) => {
      setIsConfirmOpen(false);
      if (response.state) {
        queryClient.setQueryData(bonusQueryKey, response.state);
      }
      notifications.show({
        color: 'green',
        title: `Bonus de ${formatXof(response.amount)} reversé`,
        message: 'Le montant arrive sur la carte du conducteur dans environ 30 minutes.',
      });
      // Bonus, solde carte et indicateurs de la fiche.
      void queryClient.invalidateQueries({ queryKey: ['drivers', driverId] });
    },
    onError: (error) => {
      setIsConfirmOpen(false);
      notifications.show({
        color: 'red',
        title: 'Reversement impossible',
        message: error instanceof Error ? error.message : 'Le reversement du bonus a échoué.',
      });
      void queryClient.invalidateQueries({ queryKey: bonusQueryKey });
    },
  });

  const bonus = bonusQuery.data;
  const available = bonus?.availableBonus ?? 0;
  const target = bonus?.targetBonus ?? 0;
  const canCashOut = Boolean(bonus?.canCashOut);
  const progress = target > 0 ? Math.min(100, (available / target) * 100) : 0;
  const remaining = Math.max(0, target - available);

  return (
    <SectionCard
      title="Bonus carburant"
      description="Bonus gardé dans la jauge du conducteur. Dès l’objectif, il peut être reversé sur sa carte ; sinon il part le 1er du mois suivant."
      action={
        <Button
          leftSection={<IconGift size={16} />}
          onClick={() => setIsConfirmOpen(true)}
          loading={cashOutMutation.isPending}
          disabled={!canCashOut || cashOutMutation.isPending}
        >
          Reverser le bonus
        </Button>
      }
    >
      {bonusQuery.isLoading ? (
        <Stack gap="xs">
          <Skeleton height={28} width={140} />
          <Skeleton height={8} />
        </Stack>
      ) : bonusQuery.isError || !bonus ? (
        <Alert color="red">
          {bonusQuery.error instanceof Error ? bonusQuery.error.message : 'Chargement du bonus impossible.'}
        </Alert>
      ) : (
        <Stack gap="xs">
          <Group justify="space-between" align="flex-end" wrap="nowrap">
            <div>
              <Text size="xs" c="var(--fm-text-caption)">
                Disponible
              </Text>
              <Text className="fm-kpi-value">{formatXof(available)}</Text>
            </div>
            <Text size="sm" c="dimmed">
              objectif {formatXof(target)}
            </Text>
          </Group>
          <Progress
            value={progress}
            color={canCashOut ? 'green' : undefined}
            size="sm"
            aria-label={`Bonus disponible : ${formatXof(available)} sur ${formatXof(target)}`}
          />
          {canCashOut ? null : (
            <Stack gap={2}>
              <Text size="sm">Encore {formatXof(remaining)} avant l’objectif</Text>
              <Text size="xs" c="dimmed">
                Versement automatique {formatPayoutDay(bonus.autoPayoutAt)} si l’objectif est atteint
              </Text>
            </Stack>
          )}
        </Stack>
      )}

      <ConfirmModal
        opened={isConfirmOpen}
        title="Reverser le bonus"
        body={`Reverser ${formatXof(available)} de bonus sur le solde de ${driverName} ? Le montant arrive sur sa carte dans environ 30 minutes.`}
        confirmLabel="Confirmer"
        loading={cashOutMutation.isPending}
        onConfirm={() => cashOutMutation.mutate()}
        onClose={() => {
          if (!cashOutMutation.isPending) {
            setIsConfirmOpen(false);
          }
        }}
      />
    </SectionCard>
  );
}
