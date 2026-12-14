import type { ReactNode } from 'react';
import { Badge, Card, Group, SimpleGrid, Stack, Text } from '@mantine/core';

import { TONE_COLOR, type Tone } from './badges';

const VALUE_COLOR: Record<Tone, string | undefined> = {
  success: 'var(--fm-success-text)',
  warning: 'var(--fm-warning-text)',
  error: 'var(--fm-error-text)',
  info: 'var(--fm-brand-text)',
  neutral: undefined,
};

interface KpiCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** Couleur de la valeur : à réserver aux chiffres qui portent un sens métier. */
  tone?: Tone;
  pill?: { label: ReactNode; tone: Tone };
  icon?: ReactNode;
}

export function KpiCard({ label, value, hint, tone = 'neutral', pill, icon }: KpiCardProps) {
  return (
    <Card padding="md" h="100%">
      <Stack gap={4}>
        <Group justify="space-between" wrap="nowrap" gap="xs">
          <Text size="xs" fw={500} c="var(--fm-text-caption)">
            {label}
          </Text>
          {icon ? <Text c="var(--fm-brand-text)" lh={0}>{icon}</Text> : null}
        </Group>
        <Group justify="space-between" align="baseline" gap="xs">
          <Text component="p" className="fm-kpi-value" c={VALUE_COLOR[tone]} m={0}>
            {value}
          </Text>
          {pill ? (
            <Badge color={TONE_COLOR[pill.tone]} size="md">
              {pill.label}
            </Badge>
          ) : null}
        </Group>
        {hint ? (
          <Text size="sm" c="dimmed">
            {hint}
          </Text>
        ) : null}
      </Stack>
    </Card>
  );
}

export function KpiGrid({ children, cols = 4 }: { children: ReactNode; cols?: number }) {
  return (
    <SimpleGrid cols={{ base: 1, sm: 2, lg: cols }} spacing="md">
      {children}
    </SimpleGrid>
  );
}
