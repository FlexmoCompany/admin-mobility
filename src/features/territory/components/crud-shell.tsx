import type { ReactNode } from 'react';
import {
  Button,
  Group,
  Modal,
  Card,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';

import { PageHeader } from '@/shared/ui/page-header';

import { TerritoryTabs } from './territory-tabs';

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
      <PageHeader
        title={title}
        context="Référentiel Territoire"
        back={{ to: '/settings/territory', label: 'Territoire' }}
        actions={
          <Button leftSection={<IconPlus size={16} />} onClick={onAdd}>
            {addLabel}
          </Button>
        }
      />
      <Card padding={0}>
        <TerritoryTabs current={breadcrumb} />
        <div className="fm-card-head">
          <Text c="dimmed" mb={filters ? 'sm' : 0}>
            {description}
          </Text>
          {filters}
        </div>
        {children}
      </Card>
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
