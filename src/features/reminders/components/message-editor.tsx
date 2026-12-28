import { useRef } from 'react';
import { Button, Group, SimpleGrid, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { Bell } from 'lucide-react';

import type { ReminderLimits, ReminderText } from '../api';
import { fillName, insertName } from '../reminder-form';

function NotificationPreview({ title, body }: ReminderText) {
  return (
    <div>
      <Text size="sm" fw={500} mb={4}>
        Ce que le chauffeur reçoit
      </Text>
      <div className="fm-well" aria-live="polite">
        <Group gap="sm" align="flex-start" wrap="nowrap">
          <Bell size={18} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            <Text size="xs" c="dimmed">
              Flexmo · maintenant
            </Text>
            <Text size="sm" fw={700}>
              {fillName(title) || 'Titre manquant'}
            </Text>
            <Text size="sm">{fillName(body) || 'Texte manquant'}</Text>
          </div>
        </Group>
      </div>
      <Text size="xs" c="dimmed" mt={4}>
        « Awa » est un prénom d’exemple.
      </Text>
    </div>
  );
}

/** Saisie d'un message, avec son aperçu à côté. */
export function MessageEditor({
  value,
  limits,
  onChange,
}: {
  value: ReminderText;
  limits: ReminderLimits;
  onChange: (patch: Partial<ReminderText>) => void;
}) {
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const addName = () => {
    const field = bodyRef.current;
    const end = value.body.length;
    onChange({
      body: insertName(value.body, field?.selectionStart ?? end, field?.selectionEnd ?? end, limits.body),
    });
    field?.focus();
  };

  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
      <Stack gap="xs">
        <TextInput
          label="Titre"
          value={value.title}
          maxLength={limits.title}
          onChange={(e) => onChange({ title: e.currentTarget.value })}
        />
        <Textarea
          ref={bodyRef}
          label="Texte"
          autosize
          minRows={3}
          value={value.body}
          maxLength={limits.body}
          description={`${value.body.length}/${limits.body}`}
          onChange={(e) => onChange({ body: e.currentTarget.value })}
        />
        <Group>
          <Button size="xs" variant="default" onClick={addName}>
            Insérer le prénom
          </Button>
        </Group>
      </Stack>
      <NotificationPreview title={value.title} body={value.body} />
    </SimpleGrid>
  );
}
