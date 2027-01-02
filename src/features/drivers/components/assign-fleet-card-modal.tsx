import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertTriangle } from '@tabler/icons-react';

import { assignDriverFleetCard } from '../api/drivers-api';
import { FleetCardArt } from './fleet-card-art';
import { FleetCardPicker } from './fleet-card-picker';

interface AssignFleetCardModalProps {
  opened: boolean;
  driverId: string;
  driverName: string;
  onClose: () => void;
}

/** Associer une carte Fleet libre au conducteur (superadmin). */
export function AssignFleetCardModal({ opened, driverId, driverName, onClose }: AssignFleetCardModalProps) {
  const queryClient = useQueryClient();
  const [holderName, setHolderName] = useState<string | null>(null);

  const assignMutation = useMutation({
    mutationFn: (reference: string) => assignDriverFleetCard(driverId, reference),
    onSuccess: (_response, reference) => {
      notifications.show({
        color: 'green',
        title: 'Carte associée',
        message: `${reference} est associée à ${driverName}.`,
      });
      void queryClient.invalidateQueries({ queryKey: ['drivers'] });
      close();
    },
    // Refus : la carte a pu être prise entre-temps, la liste doit le refléter.
    onError: () => void queryClient.invalidateQueries({ queryKey: ['fleet-cards'] }),
  });

  const close = () => {
    setHolderName(null);
    assignMutation.reset();
    onClose();
  };

  return (
    <Modal
      opened={opened}
      onClose={() => {
        if (!assignMutation.isPending) close();
      }}
      title="Associer une carte"
      centered
    >
      <Stack>
        <Text size="sm">
          Conducteur : <strong>{driverName}</strong>
        </Text>

        <FleetCardPicker
          label="Carte Fleet"
          value={holderName}
          onChange={(reference) => {
            assignMutation.reset();
            setHolderName(reference);
          }}
        />

        {holderName ? (
          <>
            <Box maw={320} w="100%" mx="auto">
              <FleetCardArt data-testid="assign-fleet-card-preview" code={holderName} />
            </Box>
            <Alert color="orange" icon={<IconAlertTriangle size={16} />}>
              Vérifiez la référence : l'admin ne permet pas de retirer une carte.
            </Alert>
          </>
        ) : null}

        {assignMutation.isError ? (
          <Alert color="red" role="alert">
            {assignMutation.error instanceof Error ? assignMutation.error.message : 'Association impossible.'}
          </Alert>
        ) : null}

        <Group justify="flex-end">
          <Button variant="default" onClick={close} disabled={assignMutation.isPending}>
            Annuler
          </Button>
          <Button
            onClick={() => holderName && assignMutation.mutate(holderName)}
            disabled={!holderName}
            loading={assignMutation.isPending}
          >
            Associer la carte
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
