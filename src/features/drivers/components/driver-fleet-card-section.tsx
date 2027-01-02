import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Skeleton, Stack, Text } from '@mantine/core';
import { IconCreditCard, IconLock } from '@tabler/icons-react';

import { useAuthStore } from '@/features/auth/auth-store';
import { formatDate } from '@/shared/lib/format';
import { StatusBadge } from '@/shared/ui/badges';
import { InfoList, SectionCard } from '@/shared/ui/section-card';

import { getDriverFleetCard } from '../api/drivers-api';
import { AssignFleetCardModal } from './assign-fleet-card-modal';
import { FleetCardArt, formatFleetCardExpiry, formatFleetCardNumber } from './fleet-card-art';

const CARD_MAX_WIDTH = 420;

/** Carte Fleet du conducteur, avec son PIN (réservé aux superadmin). */
export function DriverFleetCardSection({ driverId, driverName }: { driverId: string; driverName: string }) {
  const isSuperadmin = useAuthStore((state) => state.operator?.role === 'superadmin');
  const [assigning, setAssigning] = useState(false);
  const [showPin, setShowPin] = useState(false);

  const cardQuery = useQuery({
    queryKey: ['drivers', driverId, 'fleet-card'],
    queryFn: async () => {
      const response = await getDriverFleetCard(driverId);
      if (!response.success) {
        throw new Error(response.message || 'Chargement de la carte Fleet impossible.');
      }
      return response.card;
    },
    enabled: Boolean(driverId),
    retry: false,
  });

  const card = cardQuery.data;
  const pin = card?.pin ? String(card.pin) : null;
  const pinValue = pin ? (showPin ? pin.split('').join(' ') : '• • • •') : undefined;

  return (
    <SectionCard
      title="Carte Fleet"
      description="Carte physique TotalEnergies du conducteur, telle qu'il la voit dans l'app Mobility."
      action={card ? <StatusBadge tone="success">Associée</StatusBadge> : null}
    >
      {cardQuery.isLoading ? (
        <Skeleton maw={CARD_MAX_WIDTH} style={{ aspectRatio: String(85.6 / 54) }} radius={0} />
      ) : cardQuery.isError ? (
        <Alert color="red">
          {cardQuery.error instanceof Error ? cardQuery.error.message : 'Chargement de la carte Fleet impossible.'}
        </Alert>
      ) : !card ? (
        <Stack gap="xs">
          <Box maw={CARD_MAX_WIDTH} style={{ opacity: 0.55 }}>
            <FleetCardArt data-testid="driver-fleet-card-empty" code="" />
          </Box>
          <Text size="sm" c="dimmed">
            Aucune carte Fleet associée à ce conducteur. Sans carte, il ne peut pas recharger.
          </Text>
          {isSuperadmin ? (
            <Button
              leftSection={<IconCreditCard size={16} />}
              onClick={() => setAssigning(true)}
              style={{ alignSelf: 'flex-start' }}
            >
              Associer une carte
            </Button>
          ) : null}
        </Stack>
      ) : (
        <Stack gap="md">
          <Box maw={CARD_MAX_WIDTH}>
            <FleetCardArt
              data-testid="driver-fleet-card"
              code={card.holderName}
              cardNumber={formatFleetCardNumber(card.teCardNumber)}
              expiry={formatFleetCardExpiry(card.expiredDate)}
              pinValue={pinValue}
              pinHidden={!showPin}
              onTogglePin={pin ? () => setShowPin((current) => !current) : undefined}
            />
          </Box>

          {card.pinRestricted ? (
            <Alert color="gray" icon={<IconLock size={16} />} data-testid="fleet-card-pin-restricted">
              Le code PIN de la carte est réservé aux superadmin.
            </Alert>
          ) : !pin ? (
            <Text size="sm" c="dimmed">
              Aucun code PIN enregistré pour cette carte.
            </Text>
          ) : null}

          <InfoList
            rows={[
              { label: 'Référence', value: card.holderName },
              { label: 'Numéro TotalEnergies', value: formatFleetCardNumber(card.teCardNumber) ?? '—' },
              { label: 'Associée le', value: card.assignedAt ? formatDate(card.assignedAt) : '—' },
              { label: 'Date de fin', value: formatFleetCardExpiry(card.expiredDate) ?? '—' },
            ]}
          />
        </Stack>
      )}
      <AssignFleetCardModal
        opened={assigning}
        driverId={driverId}
        driverName={driverName}
        onClose={() => setAssigning(false)}
      />
    </SectionCard>
  );
}
