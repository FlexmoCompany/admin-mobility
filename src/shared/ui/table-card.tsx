import type { ReactNode } from 'react';
import { Alert, Card, Center, Group, Loader, Pagination, Table, Text, Title } from '@mantine/core';

import { formatNumber } from '@/shared/lib/format';

export interface TablePagination {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  /** Nom des éléments, au pluriel : « conducteurs ». */
  noun: string;
  onChange: (page: number) => void;
}

interface TableCardProps {
  title?: string;
  description?: ReactNode;
  /** Filtres, à gauche de la barre. */
  toolbar?: ReactNode;
  /** Actions, à droite de la barre. */
  actions?: ReactNode;
  /** Un élément <Table>. */
  children: ReactNode;
  minWidth?: number;
  loading?: boolean;
  empty?: boolean;
  emptyMessage?: string;
  error?: string | null;
  pagination?: TablePagination;
}

export function TableCard({
  title,
  description,
  toolbar,
  actions,
  children,
  minWidth = 720,
  loading,
  empty,
  emptyMessage = 'Aucun résultat.',
  error,
  pagination,
}: TableCardProps) {
  const from = pagination && pagination.total > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0;
  const to = pagination ? Math.min(pagination.page * pagination.limit, pagination.total) : 0;

  return (
    <Card padding={0}>
      {title || toolbar || actions ? (
        <div className="fm-card-head">
          {title ? (
            <Group justify="space-between" gap="md" mb={toolbar ? 'md' : 0}>
              <div>
                <Title order={3}>{title}</Title>
                {description ? (
                  <Text size="sm" c="dimmed">
                    {description}
                  </Text>
                ) : null}
              </div>
              {!toolbar ? actions : null}
            </Group>
          ) : null}
          {toolbar || (!title && actions) ? (
            <Group justify="space-between" gap="md">
              <Group gap="sm" style={{ flex: 1 }}>
                {toolbar}
              </Group>
              {actions ? <Group gap="sm">{actions}</Group> : null}
            </Group>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <Alert color="red" m="md">
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <Center p="xl">
          <Loader size="sm" />
        </Center>
      ) : empty ? (
        <Text c="dimmed" ta="center" p="xl">
          {emptyMessage}
        </Text>
      ) : (
        <Table.ScrollContainer minWidth={minWidth}>{children}</Table.ScrollContainer>
      )}

      {pagination ? (
        <Group justify="space-between" className="fm-card-foot">
          <Text size="sm" c="dimmed" className="tabular">
            Affichage {formatNumber(from)}–{formatNumber(to)} sur {formatNumber(pagination.total)}{' '}
            {pagination.noun}
          </Text>
          <Pagination
            size="sm"
            value={pagination.page}
            onChange={pagination.onChange}
            total={Math.max(pagination.totalPages, 1)}
          />
        </Group>
      ) : null}
    </Card>
  );
}
