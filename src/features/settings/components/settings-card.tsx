import { Link } from 'react-router-dom';
import { Card, Group, Stack, Text, ThemeIcon, UnstyledButton } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import type { LucideIcon } from 'lucide-react';

interface SettingsCardProps {
  to: string;
  title: string;
  description: string;
  icon: LucideIcon;
  color?: string;
}

/** Carte de hub Paramètres / Territoire. */
export function SettingsCard({ to, title, description, icon: Icon, color = 'blue' }: SettingsCardProps) {
  return (
    <UnstyledButton component={Link} to={to} style={{ display: 'block', height: '100%' }}>
      <Card
        withBorder
        radius="md"
        padding="lg"
        h="100%"
        style={{
          transition: 'border-color 120ms ease, box-shadow 120ms ease',
        }}
        className="settings-hub-card"
      >
        <Group justify="space-between" align="flex-start" wrap="nowrap" gap="md">
          <Group align="flex-start" wrap="nowrap" gap="md" style={{ minWidth: 0 }}>
            <ThemeIcon size={44} radius="md" variant="light" color={color}>
              <Icon size={22} />
            </ThemeIcon>
            <Stack gap={4} style={{ minWidth: 0 }}>
              <Text fw={800} size="md" lh={1.2}>
                {title}
              </Text>
              <Text size="sm" c="dimmed" lh={1.35}>
                {description}
              </Text>
            </Stack>
          </Group>
          <ThemeIcon size={28} radius="xl" variant="subtle" color="gray" style={{ flexShrink: 0 }}>
            <IconArrowRight size={16} />
          </ThemeIcon>
        </Group>
      </Card>
    </UnstyledButton>
  );
}
