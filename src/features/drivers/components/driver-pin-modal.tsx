import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Group, Input, Modal, PinInput, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconRefresh } from '@tabler/icons-react';

import { setDriverPin } from '../api/drivers-api';

const PIN_LENGTH = 4;

const generatePin = () =>
  String(crypto.getRandomValues(new Uint32Array(1))[0] % 10 ** PIN_LENGTH).padStart(PIN_LENGTH, '0');

interface DriverPinModalProps {
  opened: boolean;
  driverId: string;
  driverName: string;
  onClose: () => void;
}

/** Choisir le code PIN de connexion du conducteur à l'app Mobility (superadmin). */
export function DriverPinModal({ opened, driverId, driverName, onClose }: DriverPinModalProps) {
  const [pin, setPin] = useState('');
  const isComplete = pin.length === PIN_LENGTH;

  const pinMutation = useMutation({
    mutationFn: () => setDriverPin(driverId, pin),
    onSuccess: (response) => {
      notifications.show({
        color: 'green',
        title: 'Code PIN modifié',
        message: response.data?.emailSent
          ? `${driverName} a reçu son nouveau code par email.`
          : `Aucun email envoyé : communiquez le nouveau code à ${driverName}.`,
      });
      close();
    },
  });

  const close = () => {
    setPin('');
    pinMutation.reset();
    onClose();
  };

  const changePin = (value: string) => {
    pinMutation.reset();
    setPin(value);
  };

  return (
    <Modal
      opened={opened}
      onClose={() => {
        if (!pinMutation.isPending) close();
      }}
      title="Modifier le code PIN"
      centered
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (isComplete && !pinMutation.isPending) pinMutation.mutate();
        }}
      >
        <Stack>
          <Text size="sm">
            Conducteur : <strong>{driverName}</strong>
          </Text>

          <Input.Wrapper
            label="Nouveau code PIN"
            description="4 chiffres. Il remplace l'ancien pour se connecter à l'app Mobility."
          >
            <Group mt="xs" gap="sm">
              <PinInput
                length={PIN_LENGTH}
                type="number"
                placeholder=""
                autoFocus
                value={pin}
                onChange={changePin}
                disabled={pinMutation.isPending}
                getInputProps={(index) => ({ 'aria-label': `Chiffre ${index + 1} du code PIN` })}
              />
              <Button
                variant="default"
                leftSection={<IconRefresh size={16} />}
                onClick={() => changePin(generatePin())}
                disabled={pinMutation.isPending}
              >
                Générer
              </Button>
            </Group>
          </Input.Wrapper>

          {pinMutation.isError ? (
            <Alert color="red" role="alert">
              {pinMutation.error instanceof Error ? pinMutation.error.message : 'Modification impossible.'}
            </Alert>
          ) : null}

          <Group justify="flex-end">
            <Button variant="default" onClick={close} disabled={pinMutation.isPending}>
              Annuler
            </Button>
            <Button type="submit" disabled={!isComplete} loading={pinMutation.isPending}>
              Enregistrer
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
