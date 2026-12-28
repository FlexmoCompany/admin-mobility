import { Badge, Card, Group, SimpleGrid, Text, UnstyledButton } from '@mantine/core';

import type { ReminderSettings } from '../api';
import { fuelSummary } from '../reminder-form';

export type ReminderTab = 'fuel' | 'daily';

/** Ce qui est actif, en une phrase par envoi. Montre la saisie en cours. */
export function SummaryCards({
  draft,
  saved,
  onOpen,
}: {
  draft: ReminderSettings;
  saved: ReminderSettings;
  onOpen: (tab: ReminderTab) => void;
}) {
  const { opening, closing } = draft.daily;
  const changed = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
  const cards = [
    { label: 'Rappel carburant', tab: 'fuel' as const, enabled: draft.fuel.enabled, text: fuelSummary(draft.fuel), unsaved: changed(draft.fuel, saved.fuel) },
    { label: 'Ouverture', tab: 'daily' as const, enabled: opening.enabled, text: `Chaque jour à ${opening.sendAt}.`, unsaved: changed(opening, saved.daily.opening) },
    { label: 'Fermeture', tab: 'daily' as const, enabled: closing.enabled, text: `Chaque jour à ${closing.sendAt}.`, unsaved: changed(closing, saved.daily.closing) },
  ];

  return (
    <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
      {cards.map((card) => (
        <UnstyledButton key={card.label} onClick={() => onOpen(card.tab)}>
          <Card padding="md" h="100%">
            <Group justify="space-between" wrap="nowrap" mb={4}>
              <Text fw={600}>{card.label}</Text>
              <Badge color={card.enabled ? 'green' : 'gray'}>{card.enabled ? 'Actif' : 'Éteint'}</Badge>
            </Group>
            <Text size="sm" c="dimmed">
              {card.text}
            </Text>
            {card.unsaved ? (
              <Text size="xs" fw={600} c="orange" mt={4}>
                Non enregistré
              </Text>
            ) : null}
          </Card>
        </UnstyledButton>
      ))}
    </SimpleGrid>
  );
}
