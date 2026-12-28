import { Select, Stack, Switch } from '@mantine/core';

import { SectionCard } from '@/shared/ui/section-card';

import type { DailyMessage, DailyMessageKey, ReminderLimits, ReminderSettings } from '../api';
import { sendTimes } from '../reminder-form';
import { MessageEditor } from './message-editor';

const DAILY: { key: DailyMessageKey; label: string }[] = [
  { key: 'opening', label: 'Message d’ouverture' },
  { key: 'closing', label: 'Message de fermeture' },
];

export function DailyTab({
  daily,
  limits,
  onChange,
}: {
  daily: ReminderSettings['daily'];
  limits: ReminderLimits;
  onChange: (key: DailyMessageKey, patch: Partial<DailyMessage>) => void;
}) {
  const times = sendTimes(limits.sendAt);

  return (
    <Stack gap="lg">
      {DAILY.map(({ key, label }) => (
        <SectionCard
          key={key}
          title={label}
          description="Envoyé chaque jour à tous les chauffeurs actifs."
          action={
            <Switch
              label={daily[key].enabled ? 'Actif' : 'Éteint'}
              aria-label={`Activer : ${label}`}
              checked={daily[key].enabled}
              onChange={(e) => onChange(key, { enabled: e.currentTarget.checked })}
            />
          }
        >
          <Stack gap="md">
            <Select
              label="Heure d’envoi"
              description="Heure d’Abidjan."
              maw={360}
              data={times}
              value={daily[key].sendAt}
              allowDeselect={false}
              onChange={(value) => value && onChange(key, { sendAt: value })}
            />
            <MessageEditor value={daily[key]} limits={limits} onChange={(patch) => onChange(key, patch)} />
          </Stack>
        </SectionCard>
      ))}
    </Stack>
  );
}
