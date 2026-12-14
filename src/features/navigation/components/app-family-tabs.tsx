import { Group, Tabs } from '@mantine/core';
import { useLocation, useNavigate } from 'react-router-dom';

import { useAuthStore } from '@/features/auth/auth-store';
import { SaChip } from '@/shared/ui/badges';

const TABS = [
  { value: '/announcements', label: 'Annonces d’accueil', superadminOnly: false },
  { value: '/campaigns', label: 'Défis et campagnes', superadminOnly: true },
  { value: '/ab-test', label: 'A/B test bienvenue', superadminOnly: true },
  { value: '/app-versions', label: 'Versions app', superadminOnly: true },
];

/** Sous-navigation commune aux écrans de l'app chauffeur. */
export function AppFamilyTabs() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isSuperadmin = useAuthStore((state) => state.operator?.role === 'superadmin');
  const visible = TABS.filter((tab) => !tab.superadminOnly || isSuperadmin);

  return (
    <Tabs value={pathname} onChange={(value) => value && navigate(value)}>
      <Tabs.List>
        {visible.map((tab) => (
          <Tabs.Tab key={tab.value} value={tab.value}>
            <Group gap={6} wrap="nowrap">
              {tab.label}
              {tab.superadminOnly ? <SaChip /> : null}
            </Group>
          </Tabs.Tab>
        ))}
      </Tabs.List>
    </Tabs>
  );
}
