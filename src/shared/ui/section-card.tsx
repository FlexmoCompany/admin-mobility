import type { ReactNode } from 'react';
import { Card, Group, Stack, Text, Title, type CardProps } from '@mantine/core';

interface SectionCardProps extends Omit<CardProps, 'title'> {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}

export function SectionCard({ title, description, action, children, ...props }: SectionCardProps) {
  return (
    <Card {...props}>
      <Group justify="space-between" align="flex-start" gap="md" mb="md">
        <div>
          <Title order={3}>{title}</Title>
          {description ? (
            <Text size="sm" c="dimmed">
              {description}
            </Text>
          ) : null}
        </div>
        {action}
      </Group>
      {children}
    </Card>
  );
}

export interface InfoRow {
  label: ReactNode;
  value: ReactNode;
}

/** Liste « libellé : valeur » des fiches et récapitulatifs. */
export function InfoList({ rows }: { rows: InfoRow[] }) {
  return (
    <Stack component="dl" gap="xs" m={0}>
      {rows.map((row, index) => (
        <Group key={index} justify="space-between" align="flex-start" wrap="nowrap" gap="md">
          <Text component="dt" size="sm" c="var(--fm-text-caption)" style={{ flexShrink: 0 }}>
            {row.label}
          </Text>
          <Text component="dd" size="sm" fw={500} ta="right" m={0} className="tabular" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            {row.value}
          </Text>
        </Group>
      ))}
    </Stack>
  );
}
