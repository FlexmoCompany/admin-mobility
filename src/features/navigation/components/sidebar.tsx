import { Link, NavLink as RouterNavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ActionIcon,
  Badge,
  Box,
  Divider,
  Group,
  Kbd,
  Menu,
  Stack,
  Text,
  Tooltip,
  UnstyledButton,
  useMantineColorScheme,
} from '@mantine/core';
import { spotlight } from '@mantine/spotlight';
import {
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconLogout,
  IconMoon,
  IconSearch,
  IconSun,
  IconUserCircle,
} from '@tabler/icons-react';

import { NAV_SECTIONS, type NavItem } from '@/config/navigation';
import { useAuthStore } from '@/features/auth/auth-store';
import { getIncidentStats } from '@/features/incidents/api/incidents-api';
import { runtimeConfig } from '@/shared/api/config';
import { SaChip } from '@/shared/ui/badges';

interface SidebarProps {
  items: NavItem[];
  activePath: string;
  /** Barre étroite : icônes seules, libellés en infobulle. */
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

const SHORTCUT = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '') ? '⌘K' : 'Ctrl K';

function OpenIncidentsCount({ collapsed }: { collapsed: boolean }) {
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
    <Badge
      color="red"
      variant="filled"
      size={collapsed ? 'xs' : 'md'}
      className={collapsed ? 'admin-nav-count' : undefined}
      aria-label={`${data.open} incidents ouverts`}
    >
      {data.open > 99 ? '99+' : data.open}
    </Badge>
  );
}

/** Barre latérale : marque, rubriques métier et session de l'opérateur. */
export function Sidebar({ items, activePath, collapsed, onToggleCollapsed }: SidebarProps) {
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
      <Group
        h={64}
        px={collapsed ? 0 : 'md'}
        justify={collapsed ? 'center' : 'flex-start'}
        gap="sm"
        wrap="nowrap"
        style={{ flexShrink: 0, borderBottom: '1px solid var(--fm-border)' }}
      >
        <Box
          w={36}
          h={36}
          c="white"
          bg="brand.5"
          fw={700}
          fz="xl"
          style={{ borderRadius: 12, display: 'grid', placeItems: 'center', fontFamily: 'var(--fm-font-title)', flexShrink: 0 }}
        >
          F
        </Box>
        {collapsed ? null : (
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
        )}
      </Group>

      <Box px="sm" pt="sm" style={{ flexShrink: 0 }}>
        <Tooltip label={`Rechercher (${SHORTCUT})`} position="right" disabled={!collapsed}>
          <UnstyledButton
            className={`admin-nav-search${collapsed ? ' collapsed' : ''}`}
            onClick={spotlight.open}
            aria-label="Rechercher"
          >
            <IconSearch size={16} />
            {collapsed ? null : (
              <>
                <Text span size="sm" style={{ flex: 1 }}>
                  Rechercher…
                </Text>
                <Kbd size="xs">{SHORTCUT}</Kbd>
              </>
            )}
          </UnstyledButton>
        </Tooltip>
      </Box>

      <Stack
        component="nav"
        gap="md"
        p="sm"
        aria-label="Navigation principale"
        style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}
      >
        {sections.map((section, index) => (
          <Box key={section.key}>
            {collapsed ? (
              index > 0 ? <Divider mb="xs" /> : null
            ) : (
              <Text px="xs" mb={4} size="xs" fw={600} tt="uppercase" c="var(--fm-text-caption)">
                {section.label}
              </Text>
            )}
            <Stack gap={2}>
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = activePath === item.href || activePath.startsWith(`${item.href}/`);
                const hint = item.superadminOnly ? `${item.label} (Superadmin)` : item.label;

                return (
                  <Tooltip key={item.key} label={hint} position="right" disabled={!collapsed}>
                    <RouterNavLink
                      to={item.href}
                      title={collapsed ? undefined : item.description}
                      aria-label={collapsed ? hint : undefined}
                      className={`admin-nav-link${active ? ' active' : ''}${collapsed ? ' collapsed' : ''}`}
                    >
                      <Icon size={18} />
                      {collapsed ? null : (
                        <Text span inherit truncate style={{ flex: 1 }}>
                          {item.label}
                        </Text>
                      )}
                      {item.key === 'incidents' ? <OpenIncidentsCount collapsed={collapsed} /> : null}
                      {item.superadminOnly && !collapsed ? <SaChip /> : null}
                    </RouterNavLink>
                  </Tooltip>
                );
              })}
            </Stack>
          </Box>
        ))}
      </Stack>

      <Group
        justify={collapsed ? 'center' : 'space-between'}
        wrap="nowrap"
        gap="xs"
        p="sm"
        bg="var(--fm-surface-subtle)"
        style={{ flexShrink: 0, borderTop: '1px solid var(--fm-border)', flexDirection: collapsed ? 'column' : 'row' }}
      >
        <Menu position={collapsed ? 'right-end' : 'top-start'} width={220} shadow="md">
          <Menu.Target>
            <UnstyledButton
              className="admin-account-trigger"
              aria-label={`Compte de ${operator?.name ?? 'Ops'}`}
              title="Menu du compte"
              style={{ minWidth: 0 }}
            >
              {collapsed ? (
                <IconUserCircle size={22} />
              ) : (
                <Group gap={6} wrap="nowrap">
                  <Box style={{ minWidth: 0 }}>
                    <Text size="sm" fw={600} c="var(--mantine-color-text)" truncate>
                      {operator?.name ?? 'Ops'}
                    </Text>
                    <Text size="xs" c="var(--fm-text-caption)" truncate>
                      {operator?.email || operator?.role}
                    </Text>
                  </Box>
                  {operator?.role === 'superadmin' ? <SaChip /> : null}
                </Group>
              )}
            </UnstyledButton>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item component={Link} to="/my-account" leftSection={<IconUserCircle size={16} />}>
              Profil
            </Menu.Item>
            <Menu.Divider />
            <Menu.Item color="red" leftSection={<IconLogout size={16} />} onClick={() => void logout()}>
              Se déconnecter
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
        <Group gap={2} wrap="nowrap" style={{ flexDirection: collapsed ? 'column' : 'row' }}>
          <Tooltip label={isDark ? 'Mode clair' : 'Mode sombre'} position={collapsed ? 'right' : 'top'}>
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Changer le thème"
              onClick={() => setColorScheme(isDark ? 'light' : 'dark')}
            >
              {isDark ? <IconSun size={17} /> : <IconMoon size={17} />}
            </ActionIcon>
          </Tooltip>
          <Tooltip label={collapsed ? 'Déplier le menu' : 'Replier le menu'} position={collapsed ? 'right' : 'top'}>
            <ActionIcon
              variant="subtle"
              color="gray"
              visibleFrom="md"
              aria-label={collapsed ? 'Déplier le menu' : 'Replier le menu'}
              onClick={onToggleCollapsed}
            >
              {collapsed ? <IconLayoutSidebarLeftExpand size={17} /> : <IconLayoutSidebarLeftCollapse size={17} />}
            </ActionIcon>
          </Tooltip>
        </Group>
      </Group>
    </Stack>
  );
}
