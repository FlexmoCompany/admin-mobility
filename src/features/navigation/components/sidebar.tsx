import { Link, NavLink as RouterNavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ActionIcon, Badge, Box, Group, Stack, Text, Tooltip, useMantineColorScheme } from '@mantine/core';
import { IconLogout, IconMoon, IconSun } from '@tabler/icons-react';

import { NAV_SECTIONS, type NavItem } from '@/config/navigation';
import { useAuthStore } from '@/features/auth/auth-store';
import { getIncidentStats } from '@/features/incidents/api/incidents-api';
import { runtimeConfig } from '@/shared/api/config';
import { SaChip } from '@/shared/ui/badges';

interface SidebarProps {
  items: NavItem[];
  activePath: string;
}

function OpenIncidentsCount() {
  // Même clé que la page Incidents : une seule requête pour les deux.
  const { data } = useQuery({
    queryKey: ['incidents', 'stats'],
    queryFn: async () => {
      const response = await getIncidentStats();
      if (!response.success) throw new Error('Chargement des statistiques incidents impossible.');
      return response.data;
    },
  });

  if (!data?.open) return null;

  return (
    <Badge color="red" variant="filled" size="md" aria-label={`${data.open} incidents ouverts`}>
      {data.open > 99 ? '99+' : data.open}
    </Badge>
  );
}

/** Barre latérale : marque, rubriques métier et session de l'opérateur. */
export function Sidebar({ items, activePath }: SidebarProps) {
  const operator = useAuthStore((state) => state.operator);
  const logout = useAuthStore((state) => state.logout);
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const isDark = colorScheme === 'dark';

  const sections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: items.filter((item) => item.section === section.key),
  })).filter((section) => section.items.length > 0);

  return (
    <Stack h="100%" gap={0} style={{ minHeight: 0 }}>
      <Group h={64} px="md" gap="sm" wrap="nowrap" style={{ flexShrink: 0, borderBottom: '1px solid var(--fm-border)' }}>
        <Box
          w={36}
          h={36}
          c="white"
          bg="brand.5"
          fw={700}
          fz="xl"
          style={{ borderRadius: 12, display: 'grid', placeItems: 'center', fontFamily: 'var(--fm-font-title)' }}
        >
          F
        </Box>
        <Box style={{ minWidth: 0 }}>
          <Group gap={6} wrap="nowrap">
            <Text fw={700} size="lg" lh={1.2} style={{ fontFamily: 'var(--fm-font-title)' }}>
              FlexMo
            </Text>
            <Badge radius="xs" size="sm">
              Fuel Ops
            </Badge>
          </Group>
          <Group gap={6} wrap="nowrap">
            <Text size="xs" c="var(--fm-text-caption)">
              Mobility Pay · CI
            </Text>
            {runtimeConfig.env !== 'production' ? (
              <Badge color="gray" radius="xs" size="xs">
                {runtimeConfig.env}
              </Badge>
            ) : null}
          </Group>
        </Box>
      </Group>

      <Stack
        component="nav"
        gap="md"
        p="sm"
        aria-label="Navigation principale"
        style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}
      >
        {sections.map((section) => (
          <Box key={section.key}>
            <Text px="xs" mb={4} size="xs" fw={600} tt="uppercase" c="var(--fm-text-caption)">
              {section.label}
            </Text>
            <Stack gap={2}>
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = activePath === item.href || activePath.startsWith(`${item.href}/`);

                return (
                  <RouterNavLink
                    key={item.key}
                    to={item.href}
                    title={item.description}
                    className={`admin-nav-link${active ? ' active' : ''}`}
                  >
                    <Icon size={18} />
                    <Text span inherit truncate style={{ flex: 1 }}>
                      {item.label}
                    </Text>
                    {item.key === 'incidents' ? <OpenIncidentsCount /> : null}
                    {item.superadminOnly ? <SaChip /> : null}
                  </RouterNavLink>
                );
              })}
            </Stack>
          </Box>
        ))}
      </Stack>

      <Group
        justify="space-between"
        wrap="nowrap"
        gap="xs"
        p="sm"
        bg="var(--fm-surface-subtle)"
        style={{ flexShrink: 0, borderTop: '1px solid var(--fm-border)' }}
      >
        <Box component={Link} to="/my-account" title="Mon compte" c="inherit" td="none" style={{ minWidth: 0 }}>
          <Group gap={6} wrap="nowrap">
            <Text size="sm" fw={600} c="var(--mantine-color-text)" truncate>
              {operator?.name ?? 'Ops'}
            </Text>
            {operator?.role === 'superadmin' ? <SaChip /> : null}
          </Group>
          <Text size="xs" c="var(--fm-text-caption)" truncate>
            {operator?.email || operator?.role}
          </Text>
        </Box>
        <Group gap={2} wrap="nowrap">
          <Tooltip label={isDark ? 'Mode clair' : 'Mode sombre'}>
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Changer le thème"
              onClick={() => setColorScheme(isDark ? 'light' : 'dark')}
            >
              {isDark ? <IconSun size={17} /> : <IconMoon size={17} />}
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Se déconnecter">
            <ActionIcon variant="subtle" color="gray" aria-label="Se déconnecter" onClick={() => void logout()}>
              <IconLogout size={17} />
            </ActionIcon>
          </Tooltip>
        </Group>
      </Group>
    </Stack>
  );
}
