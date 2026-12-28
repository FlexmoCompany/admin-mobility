import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Group, Loader, Stack, Tabs, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';

import { ApiError } from '@/shared/api/http';
import { formatDateTime, formatNumber } from '@/shared/lib/format';
import { ConfirmModal } from '@/shared/ui/confirm-modal';
import { PageHeader } from '@/shared/ui/page-header';

import {
  getReminderSettings,
  putReminderSettings,
  resetReminderSettings,
  type DailyMessage,
  type DailyMessageKey,
  type ReminderSettings,
  type ReminderSettingsResponse,
} from '../api';
import { draftError, sendDuration, toDraft } from '../reminder-form';
import { DailyTab } from './daily-tab';
import { FuelTab } from './fuel-tab';
import { PaceCard, PREVIEW_KEY, useFuelPreview } from './pace-card';
import { SaveBar } from './save-bar';
import { SummaryCards, type ReminderTab } from './summary-cards';

const SETTINGS_KEY = ['reminder-settings'];

export function RemindersPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: SETTINGS_KEY, queryFn: getReminderSettings, retry: false });
  const preview = useFuelPreview().data?.preview;
  const saved = query.data?.settings;
  const limits = query.data?.limits;

  const [draft, setDraft] = useState<ReminderSettings | null>(null);
  const [confirm, setConfirm] = useState<'enable' | 'reset' | null>(null);
  // `?tab=daily`, comme la configuration Mobility.
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: ReminderTab = searchParams.get('tab') === 'daily' ? 'daily' : 'fuel';
  const changeTab = (value: string | null) => {
    if (value) setSearchParams(value === 'daily' ? { tab: value } : {}, { replace: true });
  };

  // Un enregistrement (ou une remise à zéro) recharge la saisie.
  useEffect(() => {
    if (saved) setDraft(toDraft(saved));
  }, [saved]);

  const onSaved = (message: string) => (data: ReminderSettingsResponse) => {
    queryClient.setQueryData(SETTINGS_KEY, data);
    void queryClient.invalidateQueries({ queryKey: PREVIEW_KEY });
    setConfirm(null);
    notifications.show({ message, color: 'green' });
  };
  const onError = (error: Error) => {
    setConfirm(null);
    notifications.show({ message: error.message || 'Erreur', color: 'red' });
  };

  const save = useMutation({
    mutationFn: putReminderSettings,
    onSuccess: onSaved('Réglages enregistrés'),
    onError,
  });
  const reset = useMutation({
    mutationFn: resetReminderSettings,
    onSuccess: onSaved('Valeurs de départ remises'),
    onError,
  });

  if (!draft || !limits || !saved) {
    return (
      <Stack gap="lg">
        <PageHeader title="Rappels chauffeurs" superadmin back={{ to: '/settings', label: 'Paramètres' }} />
        {query.isError ? (
          <Alert color="red" title="Réglages indisponibles">
            {query.error instanceof ApiError && query.error.status === 404
              ? 'Les rappels ne sont pas encore disponibles sur ce serveur.'
              : query.error.message}
          </Alert>
        ) : (
          <Loader />
        )}
      </Stack>
    );
  }

  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(saved));
  const error = draftError(draft);
  const setFuel = (patch: Partial<ReminderSettings['fuel']>) =>
    setDraft({ ...draft, fuel: { ...draft.fuel, ...patch } });
  const setDaily = (key: DailyMessageKey, patch: Partial<DailyMessage>) =>
    setDraft({ ...draft, daily: { ...draft.daily, [key]: { ...draft.daily[key], ...patch } } });

  const submit = () => {
    if (draft.fuel.enabled && !saved.fuel.enabled) setConfirm('enable');
    else save.mutate(draft);
  };

  return (
    <Stack gap="lg">
      <PageHeader
        title="Rappels chauffeurs"
        superadmin
        back={{ to: '/settings', label: 'Paramètres' }}
      />

      <Text c="dimmed" size="sm">
        {saved.updatedAt
          ? `Dernier changement le ${formatDateTime(saved.updatedAt)}${saved.updatedBy ? `, par ${saved.updatedBy}` : ''}. `
          : 'Valeurs de départ. '}
        Un changement s’applique en 15 minutes au plus.
      </Text>

      <SummaryCards draft={draft} saved={toDraft(saved)} onOpen={changeTab} />

      <Tabs value={tab} onChange={changeTab} keepMounted={false}>
        <Tabs.List>
          <Tabs.Tab value="fuel">Rappel carburant</Tabs.Tab>
          <Tabs.Tab value="daily">Messages quotidiens</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="fuel" pt="lg">
          <FuelTab fuel={draft.fuel} limits={limits} dirty={dirty} onChange={setFuel} />
        </Tabs.Panel>
        <Tabs.Panel value="daily" pt="lg">
          <DailyTab daily={draft.daily} limits={limits} onChange={setDaily} />
        </Tabs.Panel>
      </Tabs>

      <PaceCard
        perMinute={draft.pace.perMinute}
        limits={limits.perMinute}
        onChange={(perMinute) => setDraft({ ...draft, pace: { perMinute } })}
      />

      <Group justify="flex-end">
        <Button variant="subtle" color="gray" loading={reset.isPending} onClick={() => setConfirm('reset')}>
          Remettre les valeurs de départ
        </Button>
      </Group>

      <SaveBar
        dirty={dirty}
        error={error}
        loading={save.isPending}
        onCancel={() => setDraft(toDraft(saved))}
        onSave={submit}
      />

      <ConfirmModal
        opened={confirm === 'enable'}
        title="Allumer le rappel carburant"
        body="Les chauffeurs concernés recevront une notification à l’heure choisie. Une notification envoyée ne peut pas être reprise."
        details={[
          { label: 'Jours', value: draft.fuel.steps.join(', ') },
          { label: 'Heure d’envoi', value: draft.fuel.sendAt },
          // L'aperçu suit les réglages enregistrés : il ne vaut plus si les jours ont changé.
          ...(preview && !preview.suspended && String(draft.fuel.steps) === String(saved.fuel.steps)
            ? [
                { label: 'Chauffeurs concernés aujourd’hui', value: formatNumber(preview.total) },
                { label: 'Durée de l’envoi', value: sendDuration(preview.total, draft.pace.perMinute) },
              ]
            : []),
        ]}
        confirmLabel="Allumer"
        loading={save.isPending}
        onConfirm={() => save.mutate(draft)}
        onClose={() => setConfirm(null)}
      />
      <ConfirmModal
        opened={confirm === 'reset'}
        title="Remettre les valeurs de départ"
        body="Les jours, les heures, les montants et les textes modifiés seront perdus. Les messages actifs restent actifs, les messages éteints restent éteints."
        confirmLabel="Remettre"
        danger
        loading={reset.isPending}
        onConfirm={() => reset.mutate()}
        onClose={() => setConfirm(null)}
      />
    </Stack>
  );
}
