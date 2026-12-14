import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Group, Loader, Text } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { Spotlight } from '@mantine/spotlight';
import { IconBuilding, IconCar, IconSearch, IconUser } from '@tabler/icons-react';

import type { NavItem } from '@/config/navigation';
import { listDrivers } from '@/features/drivers/api/drivers-api';
import { listPartners } from '@/features/partners/api/partners-api';
import { listVehicles } from '@/features/vehicles/api/vehicles-api';

/** Écrans atteignables depuis la recherche mais absents du menu. */
const EXTRA_PAGES = [
  { label: 'Territoire', href: '/settings/territory', description: 'Villes, communes, zones et stands' },
  { label: 'Villes', href: '/settings/territory/villes', description: 'Territoire' },
  { label: 'Communes', href: '/settings/territory/communes', description: 'Territoire' },
  { label: 'Zones', href: '/settings/territory/zones', description: 'Territoire' },
  { label: 'Stands', href: '/settings/territory/stands', description: 'Territoire' },
  { label: 'Config Mobility', href: '/settings/mobility', description: 'Cashback, parrainage, bienvenue, agents', superadminOnly: true },
  { label: 'Mon compte', href: '/my-account', description: 'Profil et mot de passe' },
];

/** En dessous, la recherche de fiches renverrait presque toute la base. */
const MIN_TERM = 2;
const LIMIT = 5;

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const join = (...parts: Array<string | null | undefined>) => parts.filter(Boolean).join(' · ');

interface GlobalSearchProps {
  /** Entrées du menu, déjà filtrées selon le rôle. */
  items: NavItem[];
  isSuperadmin: boolean;
}

/** Recherche ouverte par Ctrl+K ou Cmd+K : pages de la console et fiches. */
export function GlobalSearch({ items, isSuperadmin }: GlobalSearchProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [debounced] = useDebouncedValue(query.trim(), 250);
  const enabled = debounced.length >= MIN_TERM && query.trim().length >= MIN_TERM;

  const drivers = useQuery({
    queryKey: ['global-search', 'drivers', debounced],
    queryFn: () => listDrivers({ searchTerm: debounced, limit: LIMIT }),
    enabled,
  });
  const partners = useQuery({
    queryKey: ['global-search', 'partners', debounced],
    queryFn: () => listPartners({ searchTerm: debounced, limit: LIMIT }),
    enabled,
  });
  const vehicles = useQuery({
    queryKey: ['global-search', 'vehicles', debounced],
    queryFn: () => listVehicles({ searchTerm: debounced, limit: LIMIT }),
    enabled,
  });

  const words = normalize(query).split(/\s+/).filter(Boolean);
  const pages = [...items, ...EXTRA_PAGES.filter((page) => !page.superadminOnly || isSuperadmin)].filter((page) => {
    const haystack = normalize(`${page.label} ${page.description}`);
    return words.every((word) => haystack.includes(word));
  });

  const records = [
    {
      label: 'Conducteurs',
      icon: IconUser,
      rows: (enabled ? drivers.data?.data?.drivers ?? [] : []).map((driver) => ({
        id: driver._id,
        href: `/drivers/${driver._id}`,
        label: [driver.firstName, driver.lastName].filter(Boolean).join(' ') || 'Conducteur',
        description: join(driver.phoneNumber, driver.reference),
      })),
    },
    {
      label: 'Partenaires',
      icon: IconBuilding,
      rows: (enabled ? partners.data?.companies ?? [] : []).map((partner) => ({
        id: partner._id,
        href: `/partners/${partner._id}`,
        label: partner.companyInfos?.name || 'Partenaire sans nom',
        description: join(partner.reference, partner.companyInfos?.email),
      })),
    },
    {
      label: 'Véhicules',
      icon: IconCar,
      rows: (enabled ? vehicles.data?.data?.vehicles ?? [] : []).map((vehicle) => ({
        id: vehicle._id,
        href: `/vehicles/${vehicle._id}`,
        label: [vehicle.make, vehicle.model].filter(Boolean).join(' ') || 'Véhicule',
        description: join(vehicle.licensePlate, vehicle.reference),
      })),
    },
  ].filter((group) => group.rows.length > 0);

  // La saisie n'est pas encore envoyée tant que le délai n'est pas écoulé.
  const searching =
    query.trim().length >= MIN_TERM &&
    (debounced !== query.trim() || drivers.isFetching || partners.isFetching || vehicles.isFetching);
  const failed = enabled && (drivers.isError || partners.isError || vehicles.isError);

  return (
    <Spotlight.Root
      query={query}
      onQueryChange={setQuery}
      shortcut="mod + K"
      // Le raccourci doit répondre aussi quand un champ de saisie a le focus.
      tagsToIgnore={[]}
      triggerOnContentEditable
      scrollable
      maxHeight="60vh"
    >
      <Spotlight.Search
        placeholder="Page, conducteur, partenaire, véhicule…"
        aria-label="Rechercher"
        leftSection={<IconSearch size={18} />}
      />
      <Spotlight.ActionsList>
        {pages.length > 0 ? (
          <Spotlight.ActionsGroup label="Pages">
            {pages.map((page) => (
              <Spotlight.Action
                key={page.href}
                label={page.label}
                description={page.description}
                leftSection={'icon' in page ? <page.icon size={18} /> : undefined}
                onClick={() => navigate(page.href)}
              />
            ))}
          </Spotlight.ActionsGroup>
        ) : null}

        {records.map((group) => (
          <Spotlight.ActionsGroup key={group.label} label={group.label}>
            {group.rows.map((row) => (
              <Spotlight.Action
                key={row.id}
                label={row.label}
                description={row.description}
                leftSection={<group.icon size={18} />}
                onClick={() => navigate(row.href)}
              />
            ))}
          </Spotlight.ActionsGroup>
        ))}

        {searching ? (
          <Group justify="center" gap="xs" p="sm">
            <Loader size="xs" />
            <Text size="sm" c="dimmed">
              Recherche…
            </Text>
          </Group>
        ) : null}
        {failed ? (
          <Text size="sm" c="var(--fm-error-text)" ta="center" p="sm">
            La recherche de fiches a échoué en partie. Les résultats peuvent être incomplets.
          </Text>
        ) : null}
        {!searching && !failed && pages.length === 0 && records.length === 0 ? (
          <Spotlight.Empty>Aucun résultat.</Spotlight.Empty>
        ) : null}
      </Spotlight.ActionsList>
    </Spotlight.Root>
  );
}
