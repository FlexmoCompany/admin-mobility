import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, Group, Stack, Text, Title } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import type { LucideIcon } from 'lucide-react';

interface SettingsCardProps {
  to: string;
  title: string;
  description: string;
  icon: LucideIcon;
  badge?: ReactNode;
  /** Ligne de bas de carte : compteurs, version. */
  meta?: ReactNode;
}

/** Carte d'entrée des hubs Paramètres et Territoire. */
export function SettingsCard({ to, title, description, icon: Icon, badge, meta }: SettingsCardProps) {
  return (
    <Card component={Link} to={to} className="fm-link-card" h="100%">
      <Stack gap="md" h="100%" justify="space-between">
        <Group justify="space-between" align="flex-start" wrap="nowrap" gap="md">
          <Stack gap={4} style={{ minWidth: 0 }}>
            <Group gap="xs" wrap="nowrap">
              <Text c="var(--fm-brand-text)" lh={0}>
                <Icon size={20} />
              </Text>
              <Title order={3}>{title}</Title>
            </Group>
            <Text c="dimmed">{description}</Text>
          </Stack>
          {badge}
        </Group>
        <Group
          justify="space-between"
          pt="sm"
          style={{ borderTop: '1px solid var(--fm-border)' }}
        >
          <Text size="sm" c="dimmed" className="tabular">
            {meta ?? 'Ouvrir'}
          </Text>
          <IconArrowRight size={16} color="var(--fm-icon)" />
        </Group>
      </Stack>
    </Card>
  );
}
