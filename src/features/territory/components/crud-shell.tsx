import type { ReactNode } from 'react';
import {
  Button,
  Group,
  Modal,
  Paper,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';

import { TerritoryBreadcrumbs } from './territory-breadcrumbs';

interface CrudShellProps {
  breadcrumb: string;
  title: string;
  description: string;
  onAdd: () => void;
  addLabel?: string;
  filters?: ReactNode;
  children: ReactNode;
}

export function CrudShell({
  breadcrumb,
  title,
  description,
  onAdd,
  addLabel = 'Ajouter',
  filters,
  children,
}: CrudShellProps) {
  return (
    <Stack gap="md">
      <TerritoryBreadcrumbs current={breadcrumb} />
      <Group justify="space-between" align="flex-start" wrap="wrap">
        <div>
          <Title order={2}>{title}</Title>
          <Text c="dimmed" size="sm" maw={520}>
            {description}
          </Text>
        </div>
        <Button leftSection={<IconPlus size={16} />} onClick={onAdd}>
          {addLabel}
        </Button>
      </Group>
      {filters ? <Paper withBorder radius="md" p="md">{filters}</Paper> : null}
      <Paper withBorder radius="md" p={0} style={{ overflow: 'hidden' }}>
        {children}
      </Paper>
    </Stack>
  );
}

interface NameModalProps {
  opened: boolean;
  title: string;
  name: string;
  onNameChange: (v: string) => void;
  parentField?: ReactNode;
  loading?: boolean;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  invalid?: boolean;
}

export function NameModal({
  opened,
  title,
  name,
  onNameChange,
  parentField,
  loading,
  onClose,
  onSubmit,
  submitLabel,
  invalid,
}: NameModalProps) {
  return (
    <Modal opened={opened} onClose={onClose} centered title={title}>
      <Stack>
        {parentField}
        <TextInput
          label="Nom"
          value={name}
          onChange={(e) => onNameChange(e.currentTarget.value)}
          required
          data-autofocus
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={onSubmit} loading={loading} disabled={invalid || !name.trim()}>
            {submitLabel}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

export function EmptyTable({ message }: { message: string }) {
  return (
    <Text c="dimmed" p="xl" ta="center">
      {message}
    </Text>
  );
}
