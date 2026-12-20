import { useEffect, useMemo } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ActionIcon, AppShell, Burger, Group } from '@mantine/core';
import { useDisclosure, useLocalStorage, useMediaQuery } from '@mantine/hooks';
import { spotlight } from '@mantine/spotlight';
import { IconSearch } from '@tabler/icons-react';

import { useUiStore } from '@/app/store/ui-store';
import { INTERNAL_NAV_ITEMS } from '@/config/navigation';
import { useAuthStore } from '@/features/auth/auth-store';
import { TeTreasuryBanner } from '@/features/mobility-config/components/te-treasury-banner';
import { GlobalSearch } from '@/features/navigation/components/global-search';
import { Sidebar } from '@/features/navigation/components/sidebar';
import { PAGE_HEADER_SLOT } from '@/shared/ui/page-header';

const getRouteKeyFromPathname = (pathname: string) => {
  const match = [...INTERNAL_NAV_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  return match?.key ?? 'cockpit';
};

export function AppShellLayout() {
  const location = useLocation();
  const [mobileOpened, { toggle: toggleMobile, close: closeMobile }] = useDisclosure();
  const setActiveRoute = useUiStore((state) => state.setActiveRoute);
  const operator = useAuthStore((state) => state.operator);
  // Lus dès le premier rendu : sinon la barre apparaît dépliée puis se replie.
  const [savedCollapsed, setSavedCollapsed] = useLocalStorage({
    key: 'fuel-ops-sidebar-collapsed',
    defaultValue: false,
    getInitialValueInEffect: false,
  });
  const desktop = useMediaQuery('(min-width: 62em)', undefined, { getInitialValueInEffect: false });
  // Sur mobile, le tiroir reste toujours complet.
  const collapsed = savedCollapsed && Boolean(desktop);
  const visibleNavItems = useMemo(
    () =>
      INTERNAL_NAV_ITEMS.filter(
        (item) => !item.superadminOnly || operator?.role === 'superadmin'
      ),
    [operator?.role]
  );

  useEffect(() => {
    setActiveRoute(getRouteKeyFromPathname(location.pathname));
    closeMobile();
  }, [closeMobile, location.pathname, setActiveRoute]);

  return (
    <AppShell
      header={{ height: 64 }}
      navbar={{
        width: collapsed ? 72 : 256,
        breakpoint: 'md',
        collapsed: { mobile: !mobileOpened },
      }}
      padding="lg"
      // La barre latérale occupe toute la hauteur ; l'en-tête démarre à sa droite.
      layout="alt"
    >
      <AppShell.Header className="admin-header">
        <Group h="100%" px="lg" gap="sm" wrap="nowrap">
          <Burger opened={mobileOpened} onClick={toggleMobile} hiddenFrom="md" size="sm" />
          {/* Chaque page y place son titre et ses actions (PageHeader). */}
          <div id={PAGE_HEADER_SLOT} style={{ flex: 1, minWidth: 0, height: '100%', overflowX: 'auto' }} />
          <ActionIcon variant="subtle" color="gray" hiddenFrom="md" aria-label="Rechercher" onClick={spotlight.open}>
            <IconSearch size={18} />
          </ActionIcon>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar className="admin-navbar">
        {mobileOpened ? (
          <Group justify="flex-end" p="xs" hiddenFrom="md">
            <Burger opened onClick={toggleMobile} size="sm" aria-label="Fermer le menu" />
          </Group>
        ) : null}
        <Sidebar
          items={visibleNavItems}
          activePath={location.pathname}
          collapsed={collapsed}
          onToggleCollapsed={() => setSavedCollapsed(!savedCollapsed)}
        />
      </AppShell.Navbar>

      <GlobalSearch items={visibleNavItems} isSuperadmin={operator?.role === 'superadmin'} />

      <AppShell.Main className="admin-main">
        {/* Fonds TotalEnergies bas ou illisible : visible sur toutes les pages. */}
        <TeTreasuryBanner showSettingsLink={operator?.role === 'superadmin'} />
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
