import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Group, Loader, Select, Text } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';

import { searchAvailableFleetCards } from '../api/drivers-api';

interface FleetCardPickerProps {
  label: string;
  /** Référence choisie (`FlexMo-XXXX-YYYY`), ou `null`. */
  value: string | null;
  onChange: (holderName: string | null) => void;
}

/** Recherche d'une carte Fleet libre par sa référence. Le serveur filtre, 20 résultats au plus. */
export function FleetCardPicker({ label, value, onChange }: FleetCardPickerProps) {
  const [search, setSearch] = useState('');
  const [q] = useDebouncedValue(search.trim(), 300);

  const cardsQuery = useQuery({
    // Hors de la clé `drivers` : associer une carte ne doit pas relancer cette recherche.
    queryKey: ['fleet-cards', 'available', q],
    queryFn: () => searchAvailableFleetCards(q),
    placeholderData: keepPreviousData,
    // Une carte peut être prise à tout moment par un agent.
    staleTime: 0,
    retry: false,
  });

  const cards = cardsQuery.data?.cards ?? [];
  const lastDigits = new Map(cards.map((card) => [card.holderName, card.lastDigits]));
  // La carte choisie reste dans la liste même quand la recherche change.
  const references = [...new Set([...cards.map((card) => card.holderName), ...(value ? [value] : [])])];
  const searching = cardsQuery.isFetching || q !== search.trim();

  return (
    <Select
      label={label}
      description="Tapez les lettres ou les chiffres imprimés sur la carte."
      placeholder="Ex. KOFD ou 2408"
      data={references}
      value={value}
      onChange={onChange}
      searchable
      clearable
      searchValue={search}
      onSearchChange={setSearch}
      filter={({ options }) => options}
      maxDropdownHeight={240}
      rightSection={searching ? <Loader size="xs" /> : undefined}
      nothingFoundMessage={
        searching ? 'Recherche...' : cardsQuery.isError ? 'Recherche impossible.' : 'Aucune carte libre ne correspond.'
      }
      error={
        cardsQuery.isError
          ? cardsQuery.error instanceof Error
            ? cardsQuery.error.message
            : 'Recherche des cartes impossible.'
          : undefined
      }
      renderOption={({ option }) => (
        <Group justify="space-between" wrap="nowrap" flex={1}>
          <Text size="sm">{option.value}</Text>
          {lastDigits.get(option.value) ? (
            <Text size="xs" c="dimmed">
              N° …{lastDigits.get(option.value)}
            </Text>
          ) : null}
        </Group>
      )}
    />
  );
}
