import { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { Button, Group, Paper, Text } from '@mantine/core';

import { ConfirmModal } from '@/shared/ui/confirm-modal';

/** Barre fixée en bas tant que la saisie n'est pas enregistrée ; retient aussi la sortie de page. */
export function SaveBar({
  dirty,
  error,
  loading,
  onCancel,
  onSave,
}: {
  dirty: boolean;
  error: string | null;
  loading: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  // Changer d'onglet garde le même chemin : on ne bloque que la sortie de la page.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  return (
    <>
      {dirty ? (
        <Paper
          withBorder
          shadow="md"
          p="sm"
          role="region"
          aria-label="Modifications non enregistrées"
          style={{ position: 'sticky', bottom: 8, zIndex: 100 }}
        >
          <Group justify="space-between" gap="sm">
            <div>
              <Text size="sm" fw={600}>
                Modifications non enregistrées
              </Text>
              {error ? (
                <Text size="sm" c="red" role="alert">
                  {error}
                </Text>
              ) : null}
            </div>
            <Group gap="xs">
              <Button variant="default" onClick={onCancel}>
                Annuler
              </Button>
              <Button loading={loading} disabled={Boolean(error)} onClick={onSave}>
                Enregistrer
              </Button>
            </Group>
          </Group>
        </Paper>
      ) : null}

      <ConfirmModal
        opened={blocker.state === 'blocked'}
        title="Quitter sans enregistrer ?"
        body="Vos modifications seront perdues."
        confirmLabel="Quitter"
        danger
        loading={false}
        onConfirm={() => blocker.proceed?.()}
        onClose={() => blocker.reset?.()}
      />
    </>
  );
}
