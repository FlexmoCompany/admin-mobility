import { Badge, type BadgeProps } from '@mantine/core';
import { IconShieldLock } from '@tabler/icons-react';

export type Tone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export const TONE_COLOR: Record<Tone, string> = {
  success: 'green',
  warning: 'orange',
  error: 'red',
  info: 'blue',
  neutral: 'gray',
};

const Dot = () => (
  <span
    aria-hidden
    style={{ display: 'block', width: 6, height: 6, borderRadius: 999, background: 'currentColor' }}
  />
);

interface StatusBadgeProps extends Omit<BadgeProps, 'color'> {
  tone: Tone;
}

export function StatusBadge({ tone, children, ...props }: StatusBadgeProps) {
  return (
    <Badge color={TONE_COLOR[tone]} leftSection={<Dot />} miw="max-content" {...props}>
      {children}
    </Badge>
  );
}

export function SuperadminBadge({ label = 'Superadmin uniquement' }: { label?: string }) {
  return (
    <Badge
      variant="filled"
      radius="sm"
      color="var(--fm-superadmin-bg)"
      c="var(--fm-superadmin-fg)"
      leftSection={<IconShieldLock size={12} />}
    >
      {label}
    </Badge>
  );
}

export function SaChip() {
  return (
    <Badge color="yellow" radius="xs" size="sm" title="Réservé Superadmin">
      SA
    </Badge>
  );
}
