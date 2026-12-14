import { Button, Group, Modal, Stack, Text } from '@mantine/core';

import { InfoList, type InfoRow } from './section-card';

interface ConfirmModalProps {
  opened: boolean;
  title: string;
  body?: string;
  /** Récapitulatif affiché avant validation. */
  details?: InfoRow[];
  confirmLabel: string;
  /** Action destructrice ou irréversible. */
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmModal({
  opened,
  title,
  body,
  details,
  confirmLabel,
  danger,
  loading,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  return (
    <Modal opened={opened} onClose={onClose} title={title}>
      <Stack>
        {body ? <Text size="md">{body}</Text> : null}
        {details?.length ? (
          <div className="fm-well">
            <InfoList rows={details} />
          </div>
        ) : null}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Annuler
          </Button>
          <Button color={danger ? 'red' : undefined} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
